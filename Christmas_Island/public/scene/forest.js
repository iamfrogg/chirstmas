/* Candy-cane walk, illuminated sculpture garden and a dense snowy conifer forest. */
window.createWinterLandscape=function(world,quality,santa){
 const T=THREE,C=world.craft||WinterCraft(T,quality),{v,group,mesh,box,sphere,tube,beam,lathe,material,mats,halo,bulbs,bow,garland,wreath,gift,random}=C,low=C.low,scene=world.scene;
 const root=group(scene,'Forest island');
 const snow=mats.snow,iron=mats.iron,gold=mats.gold;
 const groundGeo=new T.PlaneGeometry(96,138,48,68);groundGeo.rotateX(-Math.PI/2);const p=groundGeo.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i)+20,edge=Math.sqrt((x/45)**2+((z-20)/64)**2);p.setXYZ(i,x,-.22+(Math.abs(x)>12?Math.sin(x*.2)*Math.cos(z*.3)*.15:0)-Math.max(0,edge-.88)**2*80,z);}groundGeo.computeVertexNormals();const ground=mesh(root,groundGeo,snow.clone());
 const water=mesh(root,new T.PlaneGeometry(900,900),material(0x030b15,.6,{metalness:.35}),v(0,-4,0));water.rotation.x=-Math.PI/2;
 const starPos=[];for(let i=0;i<(low?700:1400);i++){const a=random()*Math.PI*2,b=.2+random()*1.25;starPos.push(Math.cos(a)*Math.cos(b)*170,Math.sin(b)*170,Math.sin(a)*Math.cos(b)*170);}const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(starPos,3));const stars=new T.Points(sg,new T.PointsMaterial({color:0xe6f3ff,size:.22,fog:false,toneMapped:false}));scene.add(stars);
 const moon=sphere(scene,1.6,new T.MeshBasicMaterial({color:0xe9f4ff,fog:false,toneMapped:false}),v(-60,85,-110));
 // One crafted half is reflected exactly, including leaves, berries and lights.
 const {gate,leaves,gateLight}=WinterGate(C,scene);
 // Curved route terminates at the actual front door and skirts the tree's clearance.
 const route=new T.CatmullRomCurve3([v(0,-.16,63),v(0,-.16,48),v(0,-.16,34)]);
 const branchPaths=[-1,1].map(side=>new T.CatmullRomCurve3([v(0,-.16,34),v(side*5.8,-.16,30.5),v(side*8.2,-.16,25),v(side*8,-.16,20),v(side*5.3,-.16,15),v(0,-.16,11.9)]));
 function pathGeometry(curve){const geo=new T.BufferGeometry(),pos=[],uv=[],idx=[],across=8;
  for(let i=0;i<=160;i++){const t=i/160,c=curve.getPointAt(t),dir=curve.getTangentAt(t),n=v(dir.z,0,-dir.x);for(let j=0;j<=across;j++){const q=c.clone().addScaledVector(n,(j/across*2-1)*1.45);pos.push(q.x,q.y,q.z);uv.push(j/across,t*20);if(i<160&&j<across){const a=i*(across+1)+j;idx.push(a,a+across+1,a+1,a+1,a+across+1,a+across+2);}}}
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return geo;}
 const pathCanvas=document.createElement('canvas');pathCanvas.width=pathCanvas.height=256;const pc=pathCanvas.getContext('2d');pc.fillStyle='#3d3330';pc.fillRect(0,0,256,256);for(let y=0;y<256;y+=32)for(let x=-32;x<256;x+=64){pc.fillStyle=['#786c61','#837467','#6a6058'][(x/64+y/32+12|0)%3];pc.fillRect(x+(y%64?32:0)+2,y+2,60,28);}const pathTex=new T.CanvasTexture(pathCanvas);pathTex.wrapS=pathTex.wrapT=T.RepeatWrapping;pathTex.encoding=T.sRGBEncoding;const pathMat=material(0xaaa095,.9,{map:pathTex,bumpMap:pathTex,bumpScale:.035,side:T.DoubleSide});const paths=[route,...branchPaths].map(curve=>mesh(root,pathGeometry(curve),pathMat));
 // Red-white spiral texture follows the tube's length; each arch has wrapped warm bulbs.
 const candyCanvas=document.createElement('canvas');candyCanvas.width=128;candyCanvas.height=512;const cc=candyCanvas.getContext('2d');cc.fillStyle='#fff4df';cc.fillRect(0,0,128,512);cc.fillStyle='#ab172a';for(let y=-128;y<640;y+=128){cc.beginPath();cc.moveTo(0,y);cc.lineTo(128,y+64);cc.lineTo(128,y+126);cc.lineTo(0,y+62);cc.closePath();cc.fill();}const candyMap=new T.CanvasTexture(candyCanvas);candyMap.wrapS=candyMap.wrapT=T.RepeatWrapping;candyMap.repeat.set(8,1);candyMap.encoding=T.sRGBEncoding;const candy=material(0xffffff,.4,{map:candyMap});
 const archPoints=[v(-2.1,0,0),v(-2.1,1.5,0),v(-2.1,3,0)];for(let k=0;k<=30;k++){const a=Math.PI-k/30*Math.PI;archPoints.push(v(Math.cos(a)*2.1,3+Math.sin(a)*2.1,0));}archPoints.push(v(2.1,1.5,0),v(2.1,0,0));const archCurve=new T.CatmullRomCurve3(archPoints),frames=archCurve.computeFrenetFrames(160,false);
 const arches=[],lamps=[];const archCount=10;
 for(let i=0;i<archCount;i++){const u=i/(archCount-1),p=route.getPointAt(u),t=route.getTangentAt(u);const g=group(root,'Illuminated candy arch '+(i+1),p.clone().setY(-.15));g.rotation.y=Math.atan2(t.x,t.z);tube(g,archPoints,.14,candy,100);
  for(const side of [-1,1]){lathe(g,[[.26,0],[.26,.16],[.18,.22],[.17,.35]],mats.cream,v(side*2.1,0,0));sphere(g,.22,snow,v(side*2.1,.17,0),v(1,.4,1));}
  const lightPts=[];for(let k=0;k<=160;k++){const p=archCurve.getPointAt(k/160),a=k/160*Math.PI*2*24;p.addScaledVector(frames.normals[k],Math.cos(a)*.16).addScaledVector(frames.binormals[k],Math.sin(a)*.16);lightPts.push(p);}tube(g,lightPts,.009,gold,160);
  const strand=C.lightString(g,lightPts,.27,0xffe3af),bm=strand.material;const glows=[];for(let k=17;k<160;k+=32)glows.push(halo(g,lightPts[k],.51));
  const pool=mesh(g,new T.PlaneGeometry(5,5),new T.MeshBasicMaterial({map:C.glowMap,color:0xffc879,transparent:true,opacity:.79,depthWrite:false,blending:T.AdditiveBlending}),v(0,.016,0));pool.rotation.x=-Math.PI/2;
  const glass={material:{emissiveIntensity:0}};const entry={root:g,glass,pool,halo:glows[0],lit:false,x:p.x,z:p.z,glows,bm,strand};lamps.push(entry);arches.push(g);
 }
 // Matched lanterns illuminate both branches without continuing the overhead arches.
 for(const curve of branchPaths)for(const t of [1/12,1/6,2/6,3/6,4/6,5/6,11/12]){const p=curve.getPointAt(t),side=p.x<0?-1:1;p.x+=side*1.75;const g=group(root,'Symmetric path lantern',v(p.x,-.15,p.z));
  lathe(g,[[.17,0],[.19,.07],[.1,.14],[.055,.7],[.1,.76]],iron,v());const glowMaterial=new T.MeshBasicMaterial({color:0xffdea0,toneMapped:false});const glass=mesh(g,new T.CylinderGeometry(.105,.085,.28,8),glowMaterial,v(0,.9,0));lathe(g,[[.16,0],[.16,.035],[.03,.16],[0,.19]],iron,v(0,1.05,0));for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])beam(g,v(Math.cos(a)*.1,.75,Math.sin(a)*.1),v(Math.cos(a)*.1,1.05,Math.sin(a)*.1),.012,iron);const lightHalo=halo(g,v(0,.9,0),1.14);const pool=mesh(g,new T.PlaneGeometry(5.8,5.8),new T.MeshBasicMaterial({map:C.glowMap,color:0xffcc86,transparent:true,opacity:.80,depthWrite:false,blending:T.AdditiveBlending}),v(0,.016,0));pool.rotation.x=-Math.PI/2;lamps.push({root:g,glass,pool,halo:lightHalo,lit:false,x:p.x,z:p.z,glows:[lightHalo],bm:glowMaterial});
 }
 // Static illumination is accumulated on surface vertices only when a lamp is discovered.
 // It costs no additional real-time point lights and stays unchanged when looking away.
 const lampLights=[],bakedLighting=WinterBakedLighting(T,[ground,...paths],lamps);

 // Exactly five snow people on the left: top hat, wool cap, waving, earmuffs, tilted scarf.
 const people=[];
 for(let i=0;i<5;i++){const g=group(root,'Snow person '+(i+1),v(-4.25-(i%2)*.35,0,58-i*5.6));g.rotation.y=.3;people.push(g);const lean=[0,.12,-.13,.08,-.18][i],scale=[1.05,.91,1.17,.97,1.08][i];g.scale.setScalar(scale);
  mesh(g,WinterDetail.snowmanGeometry(lean),snow);for(const side of [-1,1])sphere(g,.028,iron,v(lean*1.4+side*.12,1.93,.31));const nose=mesh(g,new T.ConeGeometry(.058,.3,10),material(0xc77b32),v(lean*1.4,1.84,.43));nose.rotation.x=Math.PI/2;
  for(let j=0;j<5;j++)sphere(g,.017,iron,v(lean*1.4+(j-2)*.045,1.76+Math.abs(j-2)*.016,.29));for(let j=0;j<3;j++)sphere(g,.043,iron,v(lean,1.02+j*.18,.44));
  const scarf=i%2?material(0x2b6855,.92):mats.red;const collar=mesh(g,new T.TorusGeometry(.31,.067,7,28),scarf,v(lean,1.61,0));collar.rotation.x=Math.PI/2;tube(g,[v(lean+.17,1.58,.26),v(lean+.27,1.32,.4),v(lean+.23,1.04,.42)],.072,scarf,12);
  for(const side of [-1,1]){const end=v(side*1.05,1.52+(i===2&&side<0?.65:i===4?.2:0),.1);tube(g,[v(side*.35,1.32,0),v(side*.76,1.51,.05),end],.035,mats.bark,12);tube(g,[end.clone().lerp(v(side*.76,1.51,.05),.35),end.clone().add(v(side*.1,.23,0))],.017,mats.bark,6);}
  if(i===0||i===2){lathe(g,[[.43,0],[.43,.055],[.25,.06],[.25,.44],[.22,.46],[0,.46]],iron,v(lean*1.4,2.1,0));lathe(g,[[.255,0],[.255,.1]],mats.red,v(lean*1.4,2.18,0));sphere(g,.25,snow,v(lean*1.4,2.58,0),v(1,.17,1));}
  else if(i===3){const band=mesh(g,new T.TorusGeometry(.34,.025,6,24,Math.PI),scarf,v(lean*1.4,1.94,0));for(const s of [-1,1])sphere(g,.12,scarf,v(lean*1.4+s*.33,1.96,0));}
  else{sphere(g,.34,scarf,v(lean*1.4,2.07,0),v(1,.7,1));sphere(g,.11,mats.cream,v(lean*1.4+.1,2.34,0));}
  // Tiny warm lights dotted over each snowy body, matching the luminous garden concept.
  const pts=[];for(let j=0;j<45;j++){const a=j*2.4,y=.25+j/45*1.2,r=y<.8?.58:.41;pts.push(v(Math.cos(a)*r,y,Math.sin(a)*r));}bulbs(g,pts,.018);
 }
 people.forEach(g=>g.traverse(o=>bakedLighting.add(o)));
 // Right side: golden woven illuminated deer, red velvet Santa and red sleigh edged in warm LEDs.
 const monument=group(root,'Santa and illuminated reindeer garden',v(6.3,0,48));monument.rotation.y=-Math.PI/2;
 const deerModels=[];
 for(let i=0;i<9;i++){const deer=santa.makeDeer(i===8,i),row=Math.floor(i/2);deer.name=i===8?'Rudolph':'Illuminated reindeer '+(i+1);deer.scale.setScalar(.88);deer.position.set(i===8?12.4:2.1+row*2.45,0,i===8?0:(i%2?1.05:-1.05));deer.userData.fairyTrim=true;WinterDetail.groundObject(deer,-.18);monument.add(deer);deerModels.push(deer);bow(deer,v(.64,.17,.26),.31).scale.setScalar(.47);}
 const displaySleigh=santa.sleigh.clone(true);displaySleigh.position.set(-1.7,0,0);displaySleigh.rotation.set(0,0,0);displaySleigh.scale.setScalar(.58);WinterDetail.addFairyTrim(displaySleigh,C,'sleigh');WinterDetail.groundObject(displaySleigh,-.18);monument.add(displaySleigh);
 const gardenLight=new T.PointLight(0xffd7a2,1.7,15,2);gardenLight.position.set(6.3,2.5,51);root.add(gardenLight);monument.userData.deerCount=9;
 // Layered tapered branch fans, with irregular snowy upper surfaces. Shared instanced geometry.
 const trees=[];let attempts=0;while(trees.length<(low?170:280)&&attempts++<5000){const x=(random()-.5)*79,z=-27+random()*111;const edge=(x/42)**2+((z-20)/60)**2;if(edge>.94||Math.abs(x)<9&&z<15&&z>-9||Math.abs(x)<7&&z>30&&z<72||Math.hypot(x,z-24)<11||x>2&&x<15&&z>33&&z<65)continue;trees.push({x,z,h:6+random()*8,ry:random()*6.28});}
 const forest=group(root,'Dense natural fir forest'),needleGeo=WinterDetail.firGeometry(),distantNeedleGeo=WinterDetail.firGeometry(1),canopyMat=WinterDetail.foliageMaterial(.43),trunkGeo=new T.CylinderGeometry(.008,.022,1,12,5),d=new T.Object3D(),cells=new Map(),forestChunks=[];
 for(const t of trees){const key=Math.floor(t.x/14)+','+Math.floor(t.z/14);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(t);}
 for(const [key,list]of cells){const cell=group(forest,'Forest cell '+key),needles=new T.InstancedMesh(needleGeo,canopyMat,list.length),trunks=new T.InstancedMesh(trunkGeo,mats.bark,list.length),bounds=new T.Box3();
  for(let i=0;i<list.length;i++){const t=list[i];d.position.set(t.x,0,t.z);d.rotation.set(0,t.ry,0);d.scale.setScalar(t.h);d.updateMatrix();needles.setMatrixAt(i,d.matrix);d.position.y=t.h*.5;d.updateMatrix();trunks.setMatrixAt(i,d.matrix);bounds.expandByPoint(v(t.x-t.h*.34,0,t.z-t.h*.34));bounds.expandByPoint(v(t.x+t.h*.34,t.h,t.z+t.h*.34));}
  needles.castShadow=!low;needles.receiveShadow=true;needles.frustumCulled=trunks.frustumCulled=false;cell.add(needles,trunks);forestChunks.push({root:cell,needles,bounds:bounds.getBoundingSphere(new T.Sphere())});
 }
 forest.userData.treeCount=trees.length;
 // No bare stick trees: decorate a restrained row of snowy firs instead.
 const bareTrees=[],litFirs=[];
 for(const [x,z,h]of[[-8,61,5.2],[-8,48,5.8],[-10,35,6],[15,60,6],[15,47,5.5],[15,34,6],[-10,12,5],[10,12,5]]){
  const g=group(root,'Snowy fir with fairy lights',v(x,0,z));litFirs.push(g);const canopy=mesh(g,needleGeo,canopyMat);canopy.scale.setScalar(h);const trunk=mesh(g,trunkGeo,mats.bark,v(0,h/2,0));trunk.scale.setScalar(h);
  const pts=[];for(let j=0;j<96;j++){const u=j/95,y=.7+u*h*.77,r=(1-y/h)*h*.28,a=u*Math.PI*2*5;pts.push(v(Math.cos(a)*r,y,Math.sin(a)*r));}tube(g,pts,.008,mats.iron,128);C.lightString(g,pts,.23,0xffde9d);
 }
 const frustum=new T.Frustum(),projection=new T.Matrix4();
 const arrowGroup=group(root,'Subtle route markers');for(let i=0;i<16;i++){const p=route.getPointAt(i/16),t=route.getTangentAt(i/16),g=group(arrowGroup,'Path marker',p.clone().setY(-.12));g.rotation.y=Math.atan2(t.x,t.z);tube(g,[v(-.14,0,-.1),v(0,0,.08),v(.14,0,-.1)],.016,new T.MeshBasicMaterial({color:0xecc88c,transparent:true,opacity:.4,depthWrite:false}),2);}
 const burstN=low?200:400,bp=new Float32Array(burstN*3),vel=[];for(let i=0;i<burstN;i++){const a=random()*6.28,b=random()*Math.PI;vel.push(v(Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)).multiplyScalar(4+random()*4));}const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(bp,3));const burst=new T.Points(bg,new T.PointsMaterial({color:0xffd592,map:C.glowMap,transparent:true,size:.2,depthWrite:false,blending:T.AdditiveBlending}));scene.add(burst);let burstTime=99,gateOpen=false,frontier=68;
 return {root,gate,arrowGroup,lamps,stars,monument,people,forest,arches,route,branchPaths,deerModels,displaySleigh,bareTrees,litFirs,forestChunks,lampLights,bakedLighting,
  openGate(){gateOpen=true;burstTime=0;bp.fill(0);},setRevealed(value){frontier=value?0:68;if(!value){bakedLighting.reset();lamps.forEach(l=>l.lit=false);gateOpen=false;leaves.forEach(l=>l.group.rotation.y=0);}},
  update(dt,t,mode,camera){const after=mode==='explore'||mode==='enter';root.visible=after;stars.visible=moon.visible=after;gate.visible=['approach','gateway','enter','explore'].includes(mode);gateLight.intensity=gate.visible&&camera.position.z>58?3.65:0;if(after)frontier=Math.min(frontier,camera.position.z);
   leaves.forEach(l=>l.group.rotation.y=T.MathUtils.lerp(l.group.rotation.y,gateOpen?l.side*1.8:0,dt*2.6));
   camera.updateMatrixWorld(true);projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(projection);
   lamps.forEach(l=>{if(after&&l.z>frontier-12&&!l.lit){l.lit=true;bakedLighting.reveal(l);}l.bm.color.setHex(l.lit?0xffefd1:0x25231d);l.pool.visible=l.lit;if(l.strand)l.strand.visible=l.lit;l.glows.forEach(g=>g.visible=l.lit);});

   for(const cell of forestChunks){
    const distance=cell.bounds.center.distanceTo(camera.position)-cell.bounds.radius;
    cell.root.visible=distance<85&&frustum.intersectsSphere(cell.bounds);
    if(!cell.root.visible)continue;
    // Distant cells keep all the cards and their texture. Only the card subdivisions change.
    if(distance>34&&cell.needles.geometry!==distantNeedleGeo)cell.needles.geometry=distantNeedleGeo;
    else if(distance<28&&cell.needles.geometry!==needleGeo)cell.needles.geometry=needleGeo;
   }
   people.forEach(g=>g.visible=after&&g.position.z>frontier-13);monument.visible=after&&frontier<61;gardenLight.intensity=monument.visible?2.15:0;litFirs.forEach(g=>g.visible=after&&g.position.z>frontier-24);arrowGroup.visible=after;arrowGroup.children.forEach(a=>a.visible=a.position.z<camera.position.z+3&&a.position.z>camera.position.z-12);
   if(burstTime<4){burstTime+=dt;burst.visible=true;for(let i=0;i<burstN;i++){bp[i*3]=vel[i].x*burstTime;bp[i*3+1]=13+vel[i].y*burstTime-.8*burstTime**2;bp[i*3+2]=52+vel[i].z*burstTime;}bg.attributes.position.needsUpdate=true;burst.material.opacity=Math.max(0,1-burstTime/4);}else burst.visible=false;
  }
 };
};
