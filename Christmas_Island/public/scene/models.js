/* Licensed hero props. Files are shipped locally: no external runtime requests. */
window.WinterModels=(()=>{
 const assets=new Map();let pending;
 const ids=['sofa_02','gothic_coffee_table','side_table_01','carrot_cake','sleigh'];
 function load(){
  if(pending)return pending;
  const loader=new THREE.GLTFLoader();
  pending=Promise.all(ids.map(id=>new Promise((resolve,reject)=>{
   loader.load('/models/'+id+(id==='sleigh'?'/model.glb':'/model.gltf'),gltf=>{
    gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials){for(const key of ['map','normalMap','aoMap','roughnessMap','metalnessMap'])if(m[key])m[key].anisotropy=4;}}});
    assets.set(id,gltf.scene);resolve();
   },undefined,e=>reject(new Error('Không tải được mô hình '+id+': '+(e.message||'lỗi tệp'))));
  })));
  return pending;
 }
 function place(id,parent,{width,height,depth,position=[0,0,0],rotation=0}={}){
  const source=assets.get(id);if(!source)throw new Error('Mô hình chưa sẵn sàng: '+id);
  const root=new THREE.Group();root.name='Licensed model: '+id;root.userData.asset=id;
  const model=source.clone(true);root.add(model);model.rotation.y=rotation;
  model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const scale=width?width/size.x:height?height/size.y:depth?depth/size.z:1;
  model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  root.position.set(...position);root.userData.dimensions=size.multiplyScalar(scale).toArray();parent.add(root);return root;
 }
 function setEnvironment(texture){for(const model of assets.values())model.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){m.envMap=texture;m.envMapIntensity=.32;m.needsUpdate=true;}});}
 return {load,place,assets,setEnvironment};
})();
