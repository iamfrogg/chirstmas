/* Static warm path lighting, updated on discovery rather than evaluated as 20 lights per pixel. */
window.WinterBakedLighting=function(T,objects,lamps){
 const surfaces=[],materials=new Map(),discovered=new Set(),warm=new T.Color(0xffc475);
 function add(object){
  if(!object.isMesh||object.isInstancedMesh||Array.isArray(object.material)||!object.material.isMeshStandardMaterial)return;
  const source=object.material;
  if(!materials.has(source)){
   const mat=source.clone();mat.name=source.name+' / persistent warm light';
   const previous=source.onBeforeCompile;
   mat.onBeforeCompile=shader=>{
    previous.call(mat,shader);
    shader.vertexShader='attribute vec3 winterLamp; varying vec3 vWinterLamp;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWinterLamp=winterLamp;');
    shader.fragmentShader='varying vec3 vWinterLamp;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vWinterLamp;');
   };
   mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'winter-static-lamp-v1';materials.set(source,mat);
  }
  object.material=materials.get(source);object.geometry=object.geometry.clone();
  const geo=object.geometry,attr=new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);geo.setAttribute('winterLamp',attr);
  object.updateWorldMatrix(true,false);const positions=[],normals=[],p=new T.Vector3(),n=new T.Vector3(),normalMatrix=new T.Matrix3().getNormalMatrix(object.matrixWorld);
  for(let i=0;i<attr.count;i++){positions.push(p.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(object.matrixWorld).clone());normals.push(n.fromBufferAttribute(geo.attributes.normal,i).applyMatrix3(normalMatrix).normalize().clone());}
  const bounds=new T.Box3().setFromPoints(positions);
  surfaces.push({object,attr,positions,normals,bounds});
 }
 objects.forEach(add);
 return {surfaces,discovered,add,
  reset(){discovered.clear();surfaces.forEach(s=>{s.attr.array.fill(0);s.attr.needsUpdate=true;});},
  reveal(lamp){
   if(discovered.has(lamp))return;discovered.add(lamp);
   const source=new T.Vector3(lamp.x,lamp.root.name.includes('arch')?2.7:1.1,lamp.z),dir=new T.Vector3();
   const gain=lamp.root.name.includes('arch')?9.1:4.65;
   for(const s of surfaces){
    if(s.bounds.distanceToPoint(source)>12)continue;
    let changed=false;
    for(let i=0;i<s.attr.count;i++){
    dir.copy(source).sub(s.positions[i]);const d2=dir.lengthSq();if(d2>144)continue;
    const facing=Math.max(.08,s.normals[i].dot(dir.normalize())),fade=(1-d2/144)**2;
    const energy=gain*fade*facing/(1+.48*d2);
    changed=true;
    s.attr.setXYZ(i,s.attr.getX(i)+warm.r*energy,s.attr.getY(i)+warm.g*energy,s.attr.getZ(i)+warm.b*energy);
   }if(changed)s.attr.needsUpdate=true;}
  }
 };
};

// Adjust only raster resolution after sustained slow frames. Do not remove scenery or lights.
window.WinterFrameBudget=class{
 constructor(renderer){this.renderer=renderer;this.frames=0;this.seconds=0;this.warmup=20;this.changes=0;this.average=1/60;}
 update(seconds){
  if(seconds>0&&seconds<1)this.average=this.average*.94+seconds*.06;
  if(this.warmup>0){this.warmup--;return;}
  if(seconds<=0||seconds>1)return;
  this.frames++;this.seconds+=seconds;if(this.seconds<.85||this.frames<10)return;
  const average=this.seconds/this.frames;this.frames=0;this.seconds=0;
  const ratio=this.renderer.getPixelRatio();if(average>1/43&&ratio>.65){
   const scale=average>1/29?.82:.91;
   this.renderer.setPixelRatio(Math.max(.65,Math.round(ratio*scale*100)/100));
   this.changes++;
  }
 }
};

// Keep a fixed number of shader light slots across reveal/culling/indoor transitions.
// Turning whole light-bearing groups on/off otherwise recompiles every PBR material in r128.
window.WinterStableLights=function(T,scene){
 const points=[];scene.traverse(o=>{if(o.isPointLight)points.push(o);});
 const records=points.map(light=>{
  const anchor=new T.Object3D();anchor.name='Light attachment';anchor.position.copy(light.position);anchor.quaternion.copy(light.quaternion);anchor.scale.copy(light.scale);light.parent.add(anchor);
  const intensity=light.intensity;scene.add(light);light.visible=true;return {light,anchor,intensity,wasVisible:false};
 });
 return {records,
  restore(){records.forEach(r=>r.light.intensity=r.intensity);},
  update(){for(const r of records){let visible=true;for(let o=r.anchor;o;o=o.parent)if(!o.visible){visible=false;break;}
   r.intensity=r.light.intensity;r.anchor.getWorldPosition(r.light.position);r.light.intensity=visible?r.intensity:0;
   if(visible&&!r.wasVisible&&r.light.castShadow)r.light.shadow.needsUpdate=true;r.wasVisible=visible;
  }}
 };
};
