// Bake static meshes by shared material. Interactables and animated parts stay separate.
window.batchStaticScene = function (root, excluded=[]) {
 const T=THREE,buckets=new Map(),skip=new Set(excluded),meshes=[];
 root.updateMatrixWorld(true);
 const rootInverse=new T.Matrix4().copy(root.matrixWorld).invert();
 root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.material.isShaderMaterial||o.geometry.attributes.winterLamp||o.material.vertexColors||o.material.transparent||!o.geometry.attributes.normal||!o.geometry.attributes.uv)return;let p=o;while(p&&p!==root){if(skip.has(p)||p.userData.interactType||p.userData.isGift)return;p=p.parent;}meshes.push(o);});
 for(const o of meshes){const key=o.material.uuid;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);}
 let removed=0;
 for(const list of buckets.values()){
  if(list.length<4)continue;const positions=[],normals=[],uvs=[];
  for(const o of list){const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());const transform=new T.Matrix4().multiplyMatrices(rootInverse,o.matrixWorld);g.applyMatrix4(transform);
   // Mirrored parts need reversed winding when their transform is baked into geometry.
   if(transform.determinant()<0){for(const attr of Object.values(g.attributes))for(let i=0;i<attr.count;i+=3)for(let k=0;k<attr.itemSize;k++){const a=i*attr.itemSize+k,b=(i+2)*attr.itemSize+k,value=attr.array[a];attr.array[a]=attr.array[b];attr.array[b]=value;}}
   for(const a of g.attributes.position.array)positions.push(a);for(const a of g.attributes.normal.array)normals.push(a);for(const a of g.attributes.uv.array)uvs.push(a);g.dispose();}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeBoundingSphere();
  const m=new T.Mesh(g,list[0].material);m.name='Batched architecture';m.castShadow=list.some(o=>o.castShadow);m.receiveShadow=list.some(o=>o.receiveShadow);root.add(m);list.forEach(o=>o.parent.remove(o));removed+=list.length-1;
 }
 return removed;
};

window.batchStaticSubgroups = function(root, excluded=[]) {
 const groups=[];root.traverse(o=>{if(o.isGroup)groups.push(o);});let total=0;
 for(const group of groups.reverse())total+=window.batchStaticScene(group,[...excluded,...group.children.filter(o=>o.isGroup)]);
 return total;
};
