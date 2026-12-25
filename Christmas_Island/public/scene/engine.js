window.ChristmasEngine = class {
 constructor(quality,onEvent) {
  this.quality=quality;this.onEvent=onEvent;this.mode='landing';this.card={photos:[]};this.keys=new Set();this.touchMove={x:0,y:0};this.yaw=0;this.pitch=0;this.floor=0;this.time=0;this.openedAt=null;this.nextSanta=300;this.santaUntil=0;this.modalOpen=false;this.reducedMotion=localStorage.getItem('christmas-motion')==='reduced';
  const restoreGeometry=window.configureGeometryQuality(THREE,quality);
  this.world=window.createChristmasHouse(document.getElementById('canvas-container'),quality);
  const {scene,camera,renderer,warmEnvMap}=this.world;
  this.camera=camera;this.renderer=renderer;this.scene=scene;
  this.tree=window.createDecoratedTree({THREE,scene,renderer,quality,metallicEnvMap:warmEnvMap,position:{x:0,y:0,z:24}});
  this.santa=window.createSantaEvent({THREE,scene,renderer,center:{x:0,z:38}});
  this.landscape=window.createWinterLandscape(this.world,quality,this.santa);
  restoreGeometry();
  this.world.setCard({photos:[]});
  this.batched=window.batchStaticScene(this.world.manorRoot,[...this.world.animated]);
  this.batched+=window.batchStaticScene(this.landscape.monument);
  this.batched+=window.batchStaticSubgroups(this.landscape.root,[this.landscape.arrowGroup,...this.landscape.lamps.flatMap(l=>[l.glass,l.pool,l.halo])]);
  const movable=[];this.santa.root.traverse(o=>{for(const value of Object.values(o.userData))if(value?.isObject3D)movable.push(value);});
  this.batched+=window.batchStaticSubgroups(this.santa.root,movable);
  this.world.renderer.toneMappingExposure=1.19;
  window.batchStaticSubgroups(this.landscape.gate);
  this.stableLights=WinterStableLights(THREE,scene);this.frameBudget=new WinterFrameBudget(renderer);this.clock=new THREE.Clock();this.lookPointer=null;this.initControls();
  this.camera.position.set(34,20,70);this.camera.lookAt(0,5.5,20);

  this.running=true;this.loop=this.loop.bind(this);requestAnimationFrame(this.loop);
  window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.running=false;this.onEvent('fatal','Trình duyệt đã tạm ngừng đồ họa 3D. Hãy tải lại trang và chọn mức đồ họa nhẹ.');});
 }
 begin(card) {this.card=card;this.world.setCard(card);this.mode='arrival';this.openedAt=null;this.nextSanta=300;this.santaUntil=0;this.exploredZ=68;this.movementHintDismissed=false;document.getElementById('controls-hint').hidden=false;this.landscape.setRevealed(false);this.onEvent('mode',this.mode);}
 gateFraming(){
  this.landscape.gate.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(this.landscape.gate),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),probe=this.camera.clone();
  const vfov=THREE.MathUtils.degToRad(probe.fov),hfov=2*Math.atan(Math.tan(vfov/2)*probe.aspect);let distance=Math.max(size.y/2/Math.tan(vfov/2),size.x/2/Math.tan(hfov/2))*1.3;
  const corners=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners.push(new THREE.Vector3(x,y,z));
  for(let i=0;i<24;i++){probe.position.set(center.x,1.72,box.max.z+distance);probe.lookAt(center);probe.updateMatrixWorld(true);if(corners.every(p=>{const q=p.clone().project(probe);return Math.abs(q.x)<.84&&Math.abs(q.y)<.84;}))break;distance*=1.08;}
  return{position:probe.position.clone(),target:center,aspect:this.camera.aspect};
 }
 start() {this.mode='approach';this.modeTime=0;this.gateView=this.gateFraming();this.camera.position.copy(this.gateView.position).add(new THREE.Vector3(0,0,3));this.yaw=0;this.pitch=.05;this.onEvent('mode',this.mode);}
 home() {this.mode='landing';this.keys.clear();this.onEvent('mode',this.mode);}
 initControls(){
  const canvas=this.renderer.domElement;
  const active=()=>this.mode==='explore'&&!this.modalOpen;
  addEventListener('keydown',e=>{
   if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||this.modalOpen)return;
   if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft'].includes(e.code)){e.preventDefault();this.keys.add(e.code);if(active()&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))this.dismissMovementHint();}
   if(e.code==='KeyE'&&!e.repeat)this.interact();
   if(e.code==='KeyF'&&active())canvas.requestPointerLock?.()?.catch?.(()=>{});
  });
  addEventListener('keyup',e=>this.keys.delete(e.code));
  addEventListener('blur',()=>{this.keys.clear();this.touchMove={x:0,y:0};this.lookPointer=null;});
  document.addEventListener('visibilitychange',()=>{this.keys.clear();this.clock.getDelta();});
  const look=e=>{if(!active())return;if(document.pointerLockElement===canvas){this.yaw-=e.movementX*.0025;this.pitch-=e.movementY*.0023;}else if(this.lookPointer?.id===e.pointerId){this.yaw-=(e.clientX-this.lookPointer.x)*.003;this.pitch-=(e.clientY-this.lookPointer.y)*.003;this.lookPointer.x=e.clientX;this.lookPointer.y=e.clientY;}this.pitch=THREE.MathUtils.clamp(this.pitch,-1.3,1.3);};
  for(const el of [canvas,document.getElementById('look-zone')]){
   el.addEventListener('pointerdown',e=>{if(!active())return;this.lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};el.setPointerCapture(e.pointerId);});
   el.addEventListener('pointermove',look);
   const stop=()=>this.lookPointer=null;el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);
  }
  const joy=document.getElementById('joystick'),thumb=joy.firstElementChild;let joyId=null;
  const move=e=>{if(e.pointerId!==joyId)return;const r=joy.getBoundingClientRect();let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;const length=Math.hypot(x,y);if(length>35){x=x/length*35;y=y/length*35;}this.touchMove={x:x/35,y:y/35};thumb.style.transform=`translate(${x}px,${y}px)`;if(active()&&Math.hypot(x,y)>3)this.dismissMovementHint();};
  joy.addEventListener('pointerdown',e=>{joyId=e.pointerId;joy.setPointerCapture(joyId);move(e);});joy.addEventListener('pointermove',move);
  const stopJoy=()=>{joyId=null;this.touchMove={x:0,y:0};thumb.style.transform='';};joy.addEventListener('pointerup',stopJoy);joy.addEventListener('pointercancel',stopJoy);
  document.getElementById('interact').onclick=()=>this.interact();
 }
 dismissMovementHint(){if(this.movementHintDismissed)return;this.movementHintDismissed=true;document.getElementById('controls-hint').hidden=true;}
 setModal(open){this.modalOpen=open;this.keys.clear();this.touchMove={x:0,y:0};if(open&&document.pointerLockElement)document.exitPointerLock();}
 nearestInteraction(){
  if(this.mode==='gateway')return {kind:'gate',label:'Mở cánh cửa mùa đông'};
  if(this.mode!=='explore'||this.modalOpen)return null;
  const position=this.camera.position,candidates=[];
  const add=(kind,object,label,radius)=>{if(!object.visible)return;const target=object.getWorldPosition(new THREE.Vector3());if(kind==='door')target.y+=1.2;let dist=position.distanceTo(target);const look=this.camera.getWorldDirection(new THREE.Vector3()),dir=target.clone().sub(position).normalize();if(dist<radius && look.dot(dir)>.65)candidates.push({kind,object,label,dist});};
  add('door',this.world.doorWayGroup,this.world.doorOpen?'Khép cửa nhà':'Mở cửa nhà',2.5);
  if(this.isInside()){
   add('letter',this.world.envelopeGroup,'Đọc lá thư',2.1);
   add('record',this.world.gramophoneGroup,'Mở máy đĩa than',2.6);
   this.world.photos.forEach(g=>add('photo',g,'Mở hộp quà '+(g.userData.photoIndex+1),1.9));
  }
  return candidates.sort((a,b)=>a.dist-b.dist)[0]||null;
 }
 interact(){const item=this.nearestInteraction();if(!item)return;
  if(item.kind==='gate'){this.mode='enter';this.modeTime=0;this.openedAt=this.time;this.nextSanta=300;this.landscape.openGate();this.onEvent('gate');this.onEvent('mode',this.mode);}
  else if(item.kind==='door'){this.world.toggleDoor();this.onEvent('door');}
  else if(item.kind==='photo'){item.object.userData.isOpen=true;this.onEvent('photo',item.object.userData);}
  else this.onEvent(item.kind,this.card);
 }
 isInside(){const p=this.camera.position,b=this.world.bounds||{halfWidth:12,front:10,back:-10};return Math.abs(p.x)<b.halfWidth-.15&&p.z<b.front&&p.z>b.back;}
 resolve(x,z){
  const old=this.camera.position,b=this.world.bounds||{halfWidth:12.4,front:10.45,back:-10.4,doorHalfWidth:.78};
  if(Math.sqrt((x/40)**2+((z-20)/58)**2)>1)return{x:old.x,z:old.z};
  const within=(x,z)=>Math.abs(x)<b.halfWidth+.05&&z<b.front+.15&&z>b.back-.15;
  const insideOld=within(old.x,old.z),insideNew=within(x,z);
  if(insideOld!==insideNew){const throughFront=old.z>b.front-.6&&z>b.front-.6&&Math.abs(x)<b.doorHalfWidth-.15&&this.world.doorOpen;if(!throughFront)return{x:old.x,z:old.z};}
  if(insideNew){x=THREE.MathUtils.clamp(x,-b.halfWidth+.4,b.halfWidth-.4);z=Math.max(z,b.back+.4);}
  for(const o of this.world.obstacles||[]){const blocked=(px,pz)=>Math.abs(px-o.x)<o.w/2+.22&&Math.abs(pz-o.z)<o.d/2+.22;if(blocked(x,z)){if(!blocked(old.x,z))x=old.x;else if(!blocked(x,old.z))z=old.z;else{x=old.x;z=old.z;}}}
  for(const c of [{x:0,z:24,r:5.6}]){const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz);if(d<c.r){x=c.x+dx/(d||1)*c.r;z=c.z+dz/(d||1)*c.r;}}
  return{x,z};
 }
 updateCamera(dt){
  const c=this.camera,T=THREE;
  if(this.reviewLocked&&this.mode!=='gateway')return;
  if(this.mode==='landing'){const t=this.time*.025;c.position.set(31+Math.sin(t)*4,18+Math.cos(t)*1.2,69);c.lookAt(0,5,21);return;}
  if(this.mode==='arrival')return;
  if(this.mode==='approach'){this.modeTime+=dt;const u=Math.min(1,this.modeTime/3),ease=u*u*(3-2*u);c.position.copy(this.gateView.position).add(new T.Vector3(0,0,3*(1-ease)));c.lookAt(this.gateView.target);if(u===1){this.mode='gateway';this.onEvent('mode',this.mode);}return;}
  if(this.mode==='gateway'){if(this.gateView?.aspect!==c.aspect)this.gateView=this.gateFraming();c.position.copy(this.gateView.position);c.lookAt(this.gateView.target);return;}
  if(this.mode==='enter'){this.modeTime+=dt;const u=Math.min(1,Math.max(0,(this.modeTime-.6)/3.6)),ease=u*u*(3-2*u),start=this.gateView?.position.z||72;c.position.set(0,1.72,start+(62-start)*ease);c.lookAt(0,1.8,54);document.getElementById('flash').style.opacity=this.reducedMotion?0:Math.max(0,1-Math.abs(c.position.z-66)/.6)*.8;if(u===1){this.mode='explore';this.pitch=0;this.yaw=0;this.onEvent('mode',this.mode);}return;}
  if(this.mode==='explore'&&!this.modalOpen){
   let forward=(this.keys.has('KeyW')||this.keys.has('ArrowUp')?1:0)-(this.keys.has('KeyS')||this.keys.has('ArrowDown')?1:0)-this.touchMove.y;
   let side=(this.keys.has('KeyD')||this.keys.has('ArrowRight')?1:0)-(this.keys.has('KeyA')||this.keys.has('ArrowLeft')?1:0)+this.touchMove.x;
   let len=Math.hypot(forward,side);if(len>.05)this.dismissMovementHint();if(len>1){forward/=len;side/=len;}
   const speed=(this.keys.has('ShiftLeft')?5.2:3.1)*dt;
   const nx=c.position.x+(-Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side)*speed,nz=c.position.z+(-Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side)*speed;
   const p=this.resolve(nx,nz);c.position.x=p.x;c.position.z=p.z;
   this.floor=T.MathUtils.lerp(this.floor,this.world.floorAt(p.x,p.z,this.floor),Math.min(1,dt*10));
   c.position.y=this.floor+1.72+(len>0&&!this.reducedMotion?Math.sin(this.time*9)*.022:0);c.rotation.set(this.pitch,this.yaw,0,'YXZ');
  }
 }
 loop(){if(!this.running)return;requestAnimationFrame(this.loop);const realDelta=this.clock.getDelta(),dt=Math.min(realDelta,.25);if(document.hidden)return;this.time+=realDelta;if(this.mode==='landing')return;this.stableLights.restore();this.frameBudget.update(realDelta);for(let remaining=dt;remaining>0;){const step=Math.min(remaining,1/60);this.updateCamera(step);remaining-=step;}
  const after=this.mode==='explore'||this.mode==='enter',landing=this.mode==='landing';
  if(after)this.exploredZ=Math.min(this.exploredZ??68,this.camera.position.z);
  this.world.manorRoot.visible=landing||(after&&this.exploredZ<43);
  this.tree.root.visible=landing||(after&&this.exploredZ<54);
  const indoors=this.isInside();
  const skyTint=after?0x3a577a:0x142438;
  this.world.ambientHemi.intensity=after?(indoors?.37:.64):.18;
  this.world.moonDirLight.intensity=after?(indoors?.33:.94):.27;
  this.scene.fog.density=after?.017:.058;
  this.scene.fog.color?.setHex(skyTint);
  this.scene.background.setHex(skyTint);
  this.landscape.update(dt,this.time,this.mode,this.camera);
  this.world.update(dt,this.time,!!this.playing);
  // All cabin windows face the entrance. The opaque rear wall/roof fully occludes the forest.
  // Keep the outdoor scene when looking toward those windows or the open front door.
  const interiorOccluded=this.isInside()&&this.camera.position.z<9.2&&this.camera.getWorldDirection(new THREE.Vector3()).z<-.25;
  if(interiorOccluded){this.landscape.root.visible=false;this.tree.root.visible=false;this.world.snowSystem.visible=false;}else this.world.snowSystem.visible=true;
  if(this.tree.pineShaderUniforms?.uTime)this.tree.pineShaderUniforms.uTime.value=this.time;
  if(this.tree.ledUniforms?.uTime)this.tree.ledUniforms.uTime.value=this.reducedMotion?0:this.time;
  const elapsed=this.openedAt===null?0:this.time-this.openedAt;
  if(after&&this.openedAt!==null&&elapsed>=this.nextSanta){this.santaUntil=this.time+32;this.nextSanta+=300;this.santa.startFlyover?.(this.camera);this.onEvent('santa');}
  this.santa.setVisible(after&&this.time<this.santaUntil);
  if(after&&this.time<this.santaUntil)this.santa.update(Math.min(realDelta,.5)*3,this.time);
  this.onEvent('audio-zone',{inside:this.isInside()&&after,santa:this.time<this.santaUntil});
  const inter=this.nearestInteraction(),button=document.getElementById('interact');button.hidden=!inter;if(inter)button.lastElementChild.textContent=inter.label;
  this.stableLights.update();this.renderer.render(this.scene,this.camera);
  if(this.qaOutput&&Math.floor(this.time)!==this.lastDiag){this.lastDiag=Math.floor(this.time);this.qaOutput.textContent=JSON.stringify({fps:Math.round(1/this.frameBudget.average),dpr:this.renderer.getPixelRatio(),mode:this.mode,x:+this.camera.position.x.toFixed(1),z:+this.camera.position.z.toFixed(1),inside:this.isInside(),calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,santa:after&&this.time<this.santaUntil,elapsed:Math.round(elapsed),nextSanta:this.nextSanta,photos:this.card.photos.length,errors:window.sceneErrors||[]});}
 }
};
