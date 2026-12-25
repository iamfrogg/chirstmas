// Geometry smoke check, not a substitute for GPU/visual testing.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
let canvasCount=0;
const noOp=()=>{};
function canvas(){const c={width:1,height:1,style:{},addEventListener:noOp,toDataURL:()=>''};c.getContext=()=>new Proxy({canvas:c,createLinearGradient:()=>({addColorStop:noOp}),createRadialGradient:()=>({addColorStop:noOp}),createPattern:()=>({setTransform:noOp}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:()=>({width:30})},{get:(o,k)=>k in o?o[k]:noOp,set:(o,k,v)=>(o[k]=v,true)});canvasCount++;return c;}
const stubElement={style:{},classList:{add:noOp,remove:noOp},addEventListener:noOp,appendChild:noOp};
const sandbox={console,Math,TextDecoder,TextEncoder,URL,Blob,Float32Array,Uint16Array,Uint32Array,Uint8Array,Uint8ClampedArray,ArrayBuffer,Map,Set,performance,document:{createElement:canvas,createElementNS:canvas,getElementById:()=>stubElement},innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:noOp,fetch:()=>Promise.reject(new Error('Offline geometry test')),requestAnimationFrame:noOp};sandbox.window=sandbox;sandbox.self=sandbox;
vm.createContext(sandbox);
for(const file of ['three.min.js','GLTFLoader.js'])vm.runInContext(fs.readFileSync(path.join(root,'public/scene',file),'utf8'),sandbox,{filename:file});
const T=sandbox.THREE;
T.WebGLRenderer=class{constructor(){this.domElement=canvas();this.shadowMap={};this.info={render:{}};this.capabilities={getMaxAnisotropy:()=>4};}setSize(){}setPixelRatio(){}render(){}getPixelRatio(){return 1;}};
T.PMREMGenerator=class{compileEquirectangularShader(){}fromScene(){return {texture:new T.Texture()};}dispose(){}};
for(const file of ['models.js','detail.js','quality.js','craft.js','interior.js','chalet.js','tree.js','santa.js','batch.js','lighting.js','gate.js','forest.js'])vm.runInContext(fs.readFileSync(path.join(root,'public/scene',file),'utf8'),sandbox,{filename:file});
(async()=>{
T.TextureLoader.prototype.load=function(url,ok){const tex=new T.Texture();queueMicrotask(()=>ok(tex));return tex;};
T.FileLoader.prototype.load=function(url,ok){const b=fs.readFileSync(path.resolve(this.path||'',url));queueMicrotask(()=>ok(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));};
for(const id of ['sofa_02','gothic_coffee_table','side_table_01','carrot_cake','sleigh']){
 const filename=path.join(root,'public/models',id,id==='sleigh'?'model.glb':'model.gltf'),b=fs.readFileSync(filename);
 const data=id==='sleigh'?b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength):b.toString();
 const gltf=await new Promise((ok,fail)=>new T.GLTFLoader().parse(data,path.dirname(filename)+path.sep,ok,fail));
 sandbox.WinterModels.assets.set(id,gltf.scene);
 let actualTriangles=0;gltf.scene.traverse(o=>{if(o.isMesh)actualTriangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
 assert.ok(actualTriangles>2000,'Hero asset must contain the downloaded mesh');
}
console.time('scene');
const quality=process.env.SCENE_QUALITY||'low';
// Exercise the shipped texture path, not the legacy procedural fallback.
sandbox.WinterDetail.textures.fir=new T.Texture();sandbox.WinterDetail.textures.wood=new T.Texture();
const restore=sandbox.configureGeometryQuality(T,quality);
const world=sandbox.createChristmasHouse(stubElement,quality);
const tree=sandbox.createDecoratedTree({THREE:T,scene:world.scene,renderer:world.renderer,quality,metallicEnvMap:world.warmEnvMap,position:{x:0,y:0,z:24}});
const santa=sandbox.createSantaEvent({THREE:T,scene:world.scene,renderer:world.renderer,center:{x:0,z:38}});
const landscape=sandbox.createWinterLandscape(world,quality,santa);
restore();
assert.ok(tree.root);assert.ok(santa.statue);assert.equal(world.photos.length,3);
assert.equal(landscape.people.length,5);assert.ok(landscape.people.every(p=>p.position.x<0));assert.ok(landscape.monument.position.x>0);assert.equal(landscape.arches.length,10);assert.ok(landscape.forest.userData.treeCount>=170);
assert.equal(world.bounds.halfWidth,4.5);assert.equal(world.bounds.front,10);
assert.equal(landscape.deerModels.length,9);assert.equal(landscape.deerModels.filter(d=>d.name==='Rudolph').length,1);
for(const deer of landscape.deerModels){deer.updateMatrixWorld(true);const b=new T.Box3().setFromObject(deer);assert.ok(Math.abs(b.min.y+.18)<.03,'Hooves must meet the snow surface');assert.ok(b.max.y-b.min.y>1.2,'Reindeer must retain full leg height');assert.equal(deer.userData.fairyTrim,true);}
assert.equal(landscape.displaySleigh.userData.fairyTrim,true);
assert.ok(landscape.deerModels.every(d=>d.userData.internalWarmLED),'All nine deer use internal golden sculpture lighting');
const leftSurround=landscape.gate.getObjectByName('Left decorated surround'),rightSurround=landscape.gate.getObjectByName('Right decorated surround (exact mirror)');
assert.ok(leftSurround&&rightSurround);landscape.gate.updateMatrixWorld(true);
const leftParts=[],rightParts=[];leftSurround.traverse(o=>{if(o.isMesh)leftParts.push(o);});rightSurround.traverse(o=>{if(o.isMesh)rightParts.push(o);});assert.equal(leftParts.length,rightParts.length);
for(let i=0;i<leftParts.length;i++){const a=leftParts[i],b=rightParts[i];assert.equal(a.geometry,b.geometry);assert.equal(a.material,b.material);const p=new T.Vector3(.03,.05,.02).applyMatrix4(a.matrixWorld),q=new T.Vector3(.03,.05,.02).applyMatrix4(b.matrixWorld);assert.ok(Math.abs(p.x+q.x)<1e-5&&Math.abs(p.y-q.y)<1e-5&&Math.abs(p.z-q.z)<1e-5,'Garland, berry and lamp placement must mirror exactly');}
assert.equal(landscape.bareTrees.length,0);
assert.equal(landscape.litFirs.length,8);
assert.ok(tree.giantTreeBoughsInst.count>5000,'Keep the dense existing tree canopy');
assert.equal(tree.giantTreeBoughsInst.material.map.rotation,0);
assert.equal(tree.giantTreeBoughsInst.material.emissiveIntensity,.42);
assert.equal(tree.giantTreeBoughsInst.material.map,sandbox.WinterDetail.textures.fir);
const branchUV=tree.giantTreeBoughsInst.geometry.attributes.uv.array;assert.equal(Math.min(...branchUV),0);assert.equal(Math.max(...branchUV),1);
assert.ok(world.snowSystem.geometry.attributes.position.count>=2000);
for(const deer of landscape.deerModels){const colors=new Set();deer.traverse(o=>{if(o.isMesh&&o.material.color)colors.add(o.material.color.getHex());});assert.ok(colors.size>4,'Fur, hoof, harness and antler colours must remain distinct');}
assert.ok(landscape.arches.every(a=>a.position.z>=33.9),'Arches must stop before the tree');
for(let i=0;i<=100;i++){const a=landscape.branchPaths[0].getPointAt(i/100),b=landscape.branchPaths[1].getPointAt(i/100);assert.ok(Math.abs(a.x+b.x)<.00001&&Math.abs(a.z-b.z)<.00001,'House approaches must mirror each other');assert.ok(Math.hypot(a.x,a.z-24)>5.6);}
vm.runInContext(fs.readFileSync(path.join(root,'public/scene/engine.js'),'utf8'),sandbox);
const framingEngine=Object.create(sandbox.ChristmasEngine.prototype);framingEngine.camera=world.camera;framingEngine.landscape=landscape;
for(const aspect of [16/9,9/16]){world.camera.aspect=aspect;world.camera.updateProjectionMatrix();const view=framingEngine.gateFraming();world.camera.position.copy(view.position);world.camera.lookAt(view.target);world.camera.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(landscape.gate);for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=new T.Vector3(x,y,z).project(world.camera);assert.ok(Math.abs(p.x)<.85&&Math.abs(p.y)<.85,'Gate must fit inside frame with margin');}}
for(let i=0;i<=100;i++){const p=landscape.route.getPointAt(i/100);assert.ok(Math.hypot(p.x,p.z-24)>5.6,'Path enters the giant tree');}
santa.startFlyover({position:new T.Vector3(2,0,45)});santa.update(48,100);assert.ok(Math.abs(santa.root.position.x-2)<.02);assert.ok(Math.abs(santa.root.position.z-45)<.02);assert.ok(santa.root.position.y>15);
for(let count=0;count<=3;count++){world.setCard({photos:Array.from({length:count},(_,i)=>'photo'+i)});assert.equal(world.photos.filter(g=>g.visible).length,count);}
world.toggleDoor();assert.equal(world.doorOpen,true);world.toggleDoor();assert.equal(world.doorOpen,false);
world.update(.016,1,false);santa.update(.016,1);landscape.openGate();landscape.update(.016,1,'explore',world.camera);
world.camera.aspect=16/9;world.camera.updateProjectionMatrix();world.camera.position.set(0,1.72,43);world.camera.lookAt(0,2,10);landscape.update(.016,2,'explore',world.camera);
assert.equal(landscape.lampLights.length,0,'Path must not allocate a separate real-time point light per lamp');
const savedLamps=landscape.lamps.filter(l=>l.lit);assert.ok(savedLamps.length>3);
const savedBake=landscape.bakedLighting.surfaces.map(s=>Array.from(s.attr.array));assert.ok(savedBake.some(a=>a.some(x=>x>0)),'Visible lamps must really illuminate surface vertices');
world.camera.position.set(0,1.72,15);world.camera.lookAt(0,2,60);landscape.update(.016,3,'explore',world.camera);
for(const light of savedLamps)assert.ok(light.lit,'Previously visited lamps cannot turn off');
landscape.bakedLighting.surfaces.forEach((s,j)=>{for(let i=0;i<s.attr.array.length;i++)assert.ok(s.attr.array[i]>=savedBake[j][i],'Previously visited surface lighting cannot dim');});
const stableBake=landscape.bakedLighting.surfaces.map(s=>Array.from(s.attr.array));
world.camera.position.set(0,1.72,62);world.camera.lookAt(0,1.72,80);landscape.update(.016,3.2,'explore',world.camera);
landscape.bakedLighting.surfaces.forEach((s,j)=>assert.deepEqual(Array.from(s.attr.array),stableBake[j],'Looking away or walking back must leave illumination unchanged'));
world.camera.position.set(0,1.72,15);world.camera.lookAt(0,2,60);landscape.update(.016,3.3,'explore',world.camera);
assert.ok(landscape.forestChunks.some(c=>c.root.visible));assert.ok(landscape.forestChunks.some(c=>!c.root.visible),'Out-of-view forest cells should be culled');
world.camera.position.set(0,1.84,5);world.update(.016,4,false);const flakes=world.snowSystem.geometry.attributes.position;for(let i=0;i<flakes.count;i++){assert.ok(!(Math.abs(flakes.getX(i))<5.3&&flakes.getZ(i)>-.7&&flakes.getZ(i)<11.6&&flakes.getY(i)<8.5),'Snow cannot fall through the house');}
const teaObstacle=world.obstacles.find(o=>Math.abs(o.z-3.2875)<.001);assert.ok(teaObstacle,'Coffee table needs collision');
// Validate a connected walking route around the real furniture to each interaction.
const minX=-4.0,maxX=4.0,minZ=.75,maxZ=9.75,step=.25,queue=[[0,9.5]],visited=new Set(),reachable=[];
const free=(x,z)=>!world.obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.22&&Math.abs(z-o.z)<o.d/2+.22);
while(queue.length){const [x,z]=queue.shift(),key=x+','+z;if(visited.has(key)||x<minX||x>maxX||z<minZ||z>maxZ||!free(x,z))continue;visited.add(key);reachable.push(new T.Vector3(x,1.84,z));for(const [dx,dz]of [[step,0],[-step,0],[0,step],[0,-step]])queue.push([x+dx,z+dz]);}
world.scene.updateMatrixWorld(true);
for(const [object,radius]of [[world.envelopeGroup,2.1],[world.gramophoneGroup,2.6],...world.photos.map(p=>[p,1.9])]){const target=object.getWorldPosition(new T.Vector3());assert.ok(reachable.some(p=>p.distanceTo(target)<radius-.12),'Furniture must leave a walking route to '+object.name);}
let meshCount=0,triangles=0,lights=0,invalid=0;const heavy=[];
world.scene.traverse(o=>{if(o.isLight)lights++;if(o.isMesh){meshCount++;const p=o.geometry.attributes.position;if(p){for(const n of p.array)if(!Number.isFinite(n))invalid++;const n=(o.geometry.index?o.geometry.index.count:p.count)/3*(o.isInstancedMesh?o.count:1);triangles+=n;heavy.push({name:o.name,geometry:o.geometry.type,n,instances:o.count||1});}}});
assert.equal(invalid,0,'Geometry contains non-finite vertices');
const batched=sandbox.batchStaticScene(world.manorRoot,world.animated);assert.ok(batched>0);
assert.ok(world.manorRoot.children.some(o=>o.name==='Batched architecture'&&o.castShadow),'Batching must keep architectural shadows');
const landscapeBatched=sandbox.batchStaticSubgroups(landscape.root,[landscape.arrowGroup,...landscape.lamps.flatMap(l=>[l.glass,l.pool,l.halo])]);
const movable=[];santa.root.traverse(o=>{for(const value of Object.values(o.userData))if(value?.isObject3D)movable.push(value);});
const santaBatched=sandbox.batchStaticSubgroups(santa.root,movable);
landscape.update(.016,2,'explore',world.camera);santa.update(.016,2);
console.log(JSON.stringify({landscapeBatched,santaBatched}));
console.timeEnd('scene');console.log(JSON.stringify({meshCount,triangles,lights,invalid,canvases:canvasCount,batched}));
console.log(JSON.stringify(heavy.sort((a,b)=>b.n-a.n).slice(0,12)));

})().catch(error=>{console.error(error);process.exitCode=1;});
