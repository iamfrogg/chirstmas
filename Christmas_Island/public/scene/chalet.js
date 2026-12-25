/* Rebuilt stone cottage. Dimensions are local until the world transform is applied. */
window.createChristmasHouse = function(container,quality='high') {
 const T=THREE,C=WinterCraft(T,quality),{v,group,mesh,box,sphere,tube,beam,lathe,material,mats,halo,garland,gift,random}=C,low=C.low;
 const scene=new T.Scene();scene.background=new T.Color(0x3a577a);scene.fog=new T.FogExp2(0x3a577a,.017);
 const camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.07,210);camera.position.set(0,1.9,61);camera.rotation.order='YXZ';
 const renderer=new T.WebGLRenderer({antialias:!low,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:1.5));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap;container.appendChild(renderer.domElement);
 const ambientHemi=new T.HemisphereLight(0xe5edff,0x706478,.37);scene.add(ambientHemi);
 const moonDirLight=new T.DirectionalLight(0xd8e7ff,.94);moonDirLight.position.set(-28,42,53);moonDirLight.target.position.set(0,0,20);scene.add(moonDirLight,moonDirLight.target);moonDirLight.castShadow=false;moonDirLight.shadow.mapSize.set(2048,2048);Object.assign(moonDirLight.shadow.camera,{left:-42,right:42,top:55,bottom:-55,near:1,far:160});moonDirLight.shadow.bias=-.00025;
 const envScene=new T.Scene();envScene.background=new T.Color(0x1b1512);sphere(envScene,2,new T.MeshBasicMaterial({color:0xffd7a0}),v(0,5,-4));const pmrem=new T.PMREMGenerator(renderer);const warmEnvMap=pmrem.fromScene(envScene,.03).texture;pmrem.dispose();mats.gold.envMap=warmEnvMap;mats.iron.envMap=warmEnvMap;WinterModels.setEnvironment(warmEnvMap);

 const manorRoot=group(scene,'Stone Christmas cottage');
 const bounds={halfWidth:4.5,front:10,back:.25,doorHalfWidth:.8475,floor:.12};
 const floor=.16, ceiling=4.38, stoneMat=mats.stone,wood=mats.wood,timber=mats.darkWood;
 const stoneColors=[0x625e57,0x776b5c,0x514b42,0x837666,0x676459,0x948675,0x594d40];
 // One tile shared by all stones. Broad mottling and fine grain stay at wall scale.
 const stoneCanvas=document.createElement('canvas');
 const tileSize=256;stoneCanvas.width=stoneCanvas.height=tileSize;
 const ctx=stoneCanvas.getContext('2d'),pixels=ctx.createImageData(tileSize,tileSize);
 function grain(x,y,frequency){
  const px=x*frequency/tileSize,py=y*frequency/tileSize;
  const x0=Math.floor(px),y0=Math.floor(py);
  const ease=t=>t*t*(3-2*t);
  const u=ease(px-x0),w=ease(py-y0);
  function sample(i,j){
   const value=Math.sin((i%frequency)*127.1+(j%frequency)*311.7+frequency)*43758.5453;
   return value-Math.floor(value);
  }
  const a=T.MathUtils.lerp(sample(x0,y0),sample(x0+1,y0),u);
  const b=T.MathUtils.lerp(sample(x0,y0+1),sample(x0+1,y0+1),u);
  return T.MathUtils.lerp(a,b,w);
 }
 for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
  const broad=grain(x,y,5),fleck=grain(x,y,19),fine=grain(x,y,96);
  const value=141+65*broad+27*fleck+21*fine;
  const index=(y*tileSize+x)*4;
  pixels.data[index]=value+5;pixels.data[index+1]=value+2;
  pixels.data[index+2]=value-3;pixels.data[index+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 const stoneTile=new T.CanvasTexture(stoneCanvas);
 stoneTile.wrapS=stoneTile.wrapT=T.RepeatWrapping;
 stoneTile.repeat.set(1.85,1.85);stoneTile.encoding=T.sRGBEncoding;
 const reliefTile=stoneTile.clone();
 reliefTile.encoding=T.LinearEncoding;reliefTile.needsUpdate=true;
 const rubble=stoneColors.map(color=>material(color,.98,{map:stoneTile,bumpMap:reliefTile,bumpScale:.041}));
 const mortar=material(0x675b4a,.99,{bumpMap:stoneMat.bumpMap,bumpScale:.025});
 const plaster=material(0xbdae96,.97,{bumpMap:stoneMat.bumpMap,bumpScale:.018,side:T.DoubleSide});
 const stoneNoise=(x,z)=>.5+.5*Math.sin(x*43.17+z*27.31);
 function masonry(parent,left,right,y,row,depth,z,course=.28){
  const span=right-left;
  if(span<.06)return;
  box(parent,span,course+.013,depth-.045,mortar,v((left+right)/2,y,z),0);
  for(let x=left,i=0;x<right-.01;i++){
   const seed=row*11.2+x*3.8+i*1.21;
   const candidate=.29+.68*stoneNoise(seed,i);
   const remaining=right-x;
   const width=remaining-candidate<.16?remaining:candidate;
   const inset=Math.min(.016,width*.07),w=width-2*inset;
   const h=course*(.78+.22*stoneNoise(seed,4)), tilt=.09*(stoneNoise(seed,5)-.5);
   const outline=[
    [-.5,-.24],[-.35,-.5],[.15,-.49],[.49,-.29],
    [.47,.15],[.24,.47],[-.13,.5],[-.49,.24]
   ].map(([px,py],j)=>new T.Vector2(
    (px+(stoneNoise(seed,j)-.5)*.105)*w,
    py*h+tilt*px+(stoneNoise(seed,j+11)-.5)*.04
   ));
   const shape=new T.Shape(outline);shape.closePath();
   const thickness=depth-.026+.037*stoneNoise(seed,20);
   const geometry=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSize:.018,bevelThickness:.021,bevelSegments:2,steps:1,curveSegments:1});
   const p=geometry.attributes.position;
   for(let k=0;k<p.count;k++){
    const px=p.getX(k),py=p.getY(k),pz=p.getZ(k);
    p.setZ(k,pz-thickness/2+.006*Math.sin(px*12+py*17+seed)+.004*Math.sin(py*28+seed));
    const uv=geometry.attributes.uv;
    uv.setXY(k,uv.getX(k)+x,uv.getY(k)+y);
   }
   mesh(parent,geometry,rubble[Math.floor(stoneNoise(seed,24)*6.999)],v(x+width/2,y,z));
   x+=width;
  }
 }

 const plan={
  hearth:{x:-2.20,z:-2.22,w:3.54,d:1.61},
  armchair:{x:-3.72,z:1.15,w:1.57,d:1.65},
  letter:{x:-5.10,z:1.55,w:.69,d:.70},
  record:{x:.19,z:1.05,w:1.36,d:1.36},
  table:{x:-3.55,z:7.90,w:2.21,d:1.26},
  bench:{x:-3.55,z:9.24,w:2.38,d:.76},
  cupboard:{x:-5.47,z:4.48,w:.65,d:1.67},
  fir:{x:-4.08,z:5.69,w:1.55,d:1.40}
 };
 const bedroom={
  left:1.46,right:5.80,back:-2.87,front:3.64,
  doorLeft:2.02,doorRight:3.95,wall:.17,
  bed:{x:4.15,z:-.89,w:2.04,d:2.88},
  nightstand:{x:2.70,z:-1.94,w:.61,d:.55}
 };
 const frontWindows=[{x:-3.55,half:1.04,bottom:1.37,top:3.37},{x:3.60,half:.82,bottom:1.37,top:3.37}];
 // In each wall frame, the local z axis points outward.
 const walls=[
  {x:0,z:10,angle:0,half:6.06,openings:[
   {x:0,half:1.18,bottom:floor,top:3.13,door:true},...frontWindows
  ]},
  {x:0,z:-3,angle:Math.PI,half:6.06,openings:[]},
  {x:-6,z:3.5,angle:-Math.PI/2,half:6.50,openings:[
   {x:-4.26,half:.72,bottom:1.28,top:3.19},
   {x:4.05,half:1.03,bottom:1.35,top:3.35}
  ]},
  {x:6,z:3.5,angle:Math.PI/2,half:6.50,openings:[
   {x:3.55,half:1.03,bottom:1.40,top:3.32}
  ]}
 ];
 const courseHeight=.274,wallRows=16,wallTop=floor+courseHeight*wallRows;
 function runTimber(parent,a,b,width,depth){
  const beam=box(parent,a.distanceTo(b),width,depth,timber,a.clone().lerp(b,.5),.024);
  beam.rotation.z=Math.atan2(b.y-a.y,b.x-a.x);
  return beam;
 }
 function fitWindow(wall,opening,attic=false){
  const {x,half,bottom,top}=opening;
  const height=top-bottom;
  const window=group(wall,'Recessed leaded oak casement',v(x,bottom,.016));
  const glass=material(0xc39654,.26,{emissive:0xf9a450,emissiveIntensity:attic?.84:.47,opacity:attic?.88:.37,transparent:true,depthWrite:false,side:T.DoubleSide});
  const glazed=mesh(window,new T.PlaneGeometry(half*2,height),glass,v(0,height/2,0));glazed.castShadow=false;
  for(const u of [-half,0,half])box(window,.105,height+.10,.28,timber,v(u,height/2,0),.014);
  for(const y of [0,height])box(window,half*2+.11,.107,.28,timber,v(0,y,0),.013);
  for(const y of [height*.34,height*.67])box(window,half*2,.058,.19,timber,v(0,y,-.084),.008);
  const diagonalZ=.076;
  for(const sign of [-1,1])for(let intercept=-half;intercept<height+half;intercept+=.218){
   const start=Math.max(-half,-intercept),end=Math.min(half,height-intercept);
   if(end-start>.03)runTimber(window,v(sign*start,start+intercept,diagonalZ),v(sign*end,end+intercept,diagonalZ),.014,.015);
  }
  box(window,half*2+.34,.16,.49,rubble[1],v(0,-.069,.08),.034);
  const frost=box(window,half*2+.21,.071,.28,mats.snow,v(0,.012,.184),.033);frost.castShadow=false;
  return window;
 }
 function plasterPanels(wall,openings,half){
  // Lime plaster stops at the reveals, using the same openings as the stone wall.
  const cuts=[-half,...openings.flatMap(o=>[o.x-o.half,o.x+o.half]),half].sort((a,b)=>a-b);
  for(let i=0;i<cuts.length-1;i++){
   const a=cuts[i],b=cuts[i+1],center=(a+b)/2;
   const opening=openings.find(o=>Math.abs(center-o.x)<o.half);
   const spans=opening?[[floor,opening.bottom],[opening.top,ceiling]]:[[floor,ceiling]];
   for(const [bottom,top] of spans){
    if(top-bottom>.007)box(wall,b-a,top-bottom,.075,plaster,v(center,(top+bottom)/2,-.23),0);
   }
   if(!opening||!opening.door)box(wall,b-a,.13,.14,timber,v(center,.238,-.29),.015);
  }
 }
 for(const {x,z,angle,half,openings} of walls){
  const wall=group(manorRoot,'Lime-backed rubble wall',v(x,0,z));wall.rotation.y=angle;
  for(let row=0;row<wallRows;row++){
   const y=floor+(row+.5)*courseHeight;
   const cuts=openings.filter(o=>y>=o.bottom&&y<=o.top).sort((a,b)=>a.x-b.x);
   let start=-half;
   for(const window of cuts){
    masonry(wall,start,window.x-window.half,y,row,.36,.014,courseHeight);
    start=window.x+window.half;
   }
   masonry(wall,start,half,y,row,.36,.014,courseHeight);
  }
  plasterPanels(wall,openings,half);
  for(const opening of openings)if(!opening.door)fitWindow(wall,opening);
 }
 // Staggered oak boards sit on a stone plinth, with floorboards tight at the walls.
 box(manorRoot,12.12,.24,13.21,rubble[0],v(0,-.035,3.5),.055);
 for(let i=0;i<37;i++){
  const x=-5.82+i*.323;
  for(let z=-2.86,j=0;z<9.86;j++){
   const length=Math.min(9.86-z,j===0?1.02+(i%4)*.46:2.47);
   box(manorRoot,.317,.088,Math.max(.012,length-.009),wood,v(x,.116,z+length/2),.004);
   z+=length;
  }
  box(manorRoot,.318,.093,12.72,wood,v(x,ceiling+.045,3.5),.006);
 }
 // Heavy tie beams bear onto the stone walls. Exposed braces frame the fireplace.
 for(const z of [-2.78,-.59,1.56,3.73,5.93,8.13,9.76]){
  box(manorRoot,11.63,.29,.27,timber,v(0,ceiling-.145,z),.023);
 }
 for(const x of [-5.78,5.78])box(manorRoot,.26,.32,12.65,timber,v(x,ceiling-.15,3.5),.022);
 // Broad snowy roof folds over the long front eave, with wood only at the edges.
 const roofCenter=3.45, roofHalf=7.14, roofWidth=6.62, peak=8.77;
 const roofHeight=z=>peak-.607*Math.abs(z-roofCenter);
 function roofSkin(parent,halfX,minZ,maxZ,heightAt,isSnow){
  const positions=[],uv=[],indices=[],cols=40,rows=32;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,t=j/rows,x=(u-.5)*halfX*2,z=minZ+t*(maxZ-minZ);
   const edges=Math.abs(t-.5)*2;
   const drift=.126+.044*Math.sin(x*.67+z*.46)+.031*Math.sin(x*2.1-z*.8)+.066*edges**9;
   const frontLip=isSnow?.034*Math.sin(x*2.32)*edges**6:0;
   positions.push(x,heightAt(x,z)+(isSnow?drift:0),z+frontLip);
   uv.push(u*halfX,t*(maxZ-minZ)*.72);
   if(i<cols&&j<rows){
    const a=j*(cols+1)+i,b=a+cols+1;
    indices.push(a,b,a+1,a+1,b,b+1);
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const woodFace=timber.clone();woodFace.side=T.DoubleSide;
  return mesh(parent,geo,isSnow?mats.snow:woodFace);
 }
 roofSkin(manorRoot,roofWidth,roofCenter-roofHalf,roofCenter+roofHalf,(_,z)=>roofHeight(z),false);
 roofSkin(manorRoot,roofWidth,roofCenter-roofHalf,roofCenter+roofHalf,(_,z)=>roofHeight(z),true);
 for(const z of [roofCenter-roofHalf,roofCenter+roofHalf]){
  const y=roofHeight(z);
  box(manorRoot,roofWidth*2,.16,.15,timber,v(0,y-.022,z),.024);
  const edge=Array.from({length:26},(_,i)=>{
   const x=-roofWidth+i/25*2*roofWidth;
   return v(x,y+.128+.03*Math.sin(i*.9),z);
  });
  mesh(manorRoot,WinterDetail.snowBand(edge,.129,.112),mats.snow);
 }
 for(const side of [-1,1]){
  const edge=Array.from({length:33},(_,i)=>{
   const z=roofCenter-roofHalf+i/32*2*roofHalf;
   return v(side*roofWidth,roofHeight(z)-.035,z);
  });
  tube(manorRoot,edge,.081,timber,64);
  mesh(manorRoot,WinterDetail.snowBand(edge.map(p=>p.clone().add(v(0,.15,0))),.10,.093),mats.snow);
  const gable=group(manorRoot,'Plastered half-timbered side gable',v(side*6,wallTop,roofCenter));
  gable.rotation.y=side*Math.PI/2;
  const half=6.56,height=peak-wallTop,shape=new T.Shape();
  shape.moveTo(-half,0);shape.lineTo(half,0);shape.lineTo(0,height);shape.closePath();
  if(side<0){
   const hole=new T.Path();
   hole.moveTo(-.51,.74);hole.lineTo(-.51,2.12);hole.lineTo(.51,2.12);hole.lineTo(.51,.74);hole.closePath();shape.holes.push(hole);
   fitWindow(gable,{x:0,half:.51,bottom:.74,top:2.12},true);
  }
  mesh(gable,new T.ShapeGeometry(shape),plaster);
  const rail=(ax,ay,bx,by,w)=>runTimber(gable,v(ax,ay,.065),v(bx,by,.065),w,.15);
  rail(-half,.03,half,.03,.21);
  rail(0,2.17,0,height,.17);
  for(const sign of [-1,1]){
   rail(sign*half,0,0,height,.23);
   rail(sign*.63,0,sign*.63,height-.56,.17);
   rail(sign*4.45,0,sign*1.33,height-1.07,.16);
  }
 }
 const stackX=-2.65,stackZ=1.65;
 const stack=group(manorRoot,'Stone chimney and clay pot',v(stackX,0,stackZ));
 for(let i=0;i<10;i++){
  const y=7.39+i*.255;
  box(stack,1.07,.263,.96,mortar,v(0,y,0),.027);
  for(const z of [-.475,.475])masonry(stack,-.61,.61,y,63+i,.18,z,.255);
 }
 box(stack,1.43,.15,1.24,rubble[1],v(0,9.91,0),.038);
 box(stack,1.45,.083,1.26,mats.snow,v(0,10.02,0),.038);
 lathe(stack,[[.165,0],[.157,.32],[.191,.34],[.191,.40],[.133,.40],[.129,.14]],material(0x623d31,.89),v(0,10.05,0));

 // The entrance has one framed opening and a separate projecting gable.
 const doorWayGroup=group(manorRoot,'Oak entrance and iron latch',v(0,floor,10.14));
 doorWayGroup.userData.interactType='door';
 const doorPivot=group(doorWayGroup,'Entry hinge',v(-1.10,0,-.072));
 const doorWidth=2.20,doorHeight=2.94;
 for(let i=0;i<8;i++){
  const x=(i+.5)*doorWidth/8;
  box(doorPivot,doorWidth/8-.009,doorHeight,.126,wood,v(x,doorHeight/2,0),.014);
 }
 for(const y of [.53,2.29]){
  box(doorPivot,2.04,.13,.065,timber,v(1.10,y,-.089),.021);
  box(doorPivot,.80,.084,.039,mats.iron,v(.42,y,.078),.017);
  for(const x of [.16,.39,.66])sphere(doorPivot,.026,mats.iron,v(x,y,.107));
 }
 const diagonal=box(doorPivot,2.62,.118,.074,timber,v(1.1,1.36,-.088),.016);
 diagonal.rotation.z=.71;
 const handle=mesh(doorPivot,new T.TorusGeometry(.069,.015,7,20),mats.iron,v(1.84,1.26,.107));
 handle.rotation.x=.3;
 WinterInterior.firWreath(doorPivot,v(1.10,1.99,.137),.47,C);
 for(const x of [-1.19,1.19])box(doorWayGroup,.26,2.99,.39,timber,v(x,1.5,0),.027);
 box(doorWayGroup,2.62,.245,.40,timber,v(0,2.975,0),.025);
 const porch=group(manorRoot,'Framed entry gable');
 const porchY=x=>5.22-1.10*Math.abs(x);
 const panel=new T.Shape();
 panel.moveTo(-1.49,3.58);panel.lineTo(1.49,3.58);panel.lineTo(0,5.21);panel.closePath();
 mesh(porch,new T.ShapeGeometry(panel),plaster,v(0,0,11.12));
 roofSkin(porch,1.69,9.34,11.23,(x)=>porchY(x),false);
 roofSkin(porch,1.70,9.34,11.24,(x)=>porchY(x),true);
 const brace=(x,y,x2,y2,width)=>runTimber(porch,v(x,y,11.16),v(x2,y2,11.16),width,.168);
 brace(-1.49,3.58,1.49,3.58,.155);brace(0,3.58,0,5.22,.158);
 for(const sign of [-1,1]){
  brace(sign*1.67,3.38,0,5.22,.215);
  brace(sign*1.03,3.60,0,4.68,.15);
  brace(sign*1.28,3.56,sign*1.03,3.19,.15);
  WinterInterior.lantern(manorRoot,v(sign*1.94,.04,11.31),C).scale.setScalar(.74);
  const lamp=WinterInterior.lantern(manorRoot,v(sign*1.70,1.78,10.30),C);
  lamp.scale.setScalar(.74);
  tube(manorRoot,[v(sign*1.70,2.34,10.17),v(sign*1.70,2.42,10.36),v(sign*1.70,2.27,10.36)],.017,mats.iron,12);
 }
 garland(porch,[v(-1.45,3.55,11.17),v(-.77,3.42,11.19),v(0,3.48,11.21),v(.81,3.42,11.19),v(1.45,3.55,11.17)],.105);
 // Warm eave lights share one point cloud.
 const eaveLights=[];
 for(const [left,right] of [[-6.02,-1.86],[1.86,6.02]]){
  const count=Math.ceil((right-left)*8);
  for(let i=0;i<=count;i++)eaveLights.push(v(left+(right-left)*i/count,roofHeight(10.60)-.105,10.45));
 }
 C.lightString(manorRoot,eaveLights,.19,0xffe4a9);
 for(let i=0;i<3;i++){
  const width=2.62+i*.30,z=10.43+i*.34,step=group(manorRoot,'Weathered entrance flagstones',v(0,0,z));
  masonry(step,-width/2,width/2,.075-i*.05,91+i,.67,0,.14);
 }
 const porchLight=new T.PointLight(0xffd6a6,3.6,8.0,2);
 porchLight.position.set(.12,2.14,11.08);manorRoot.add(porchLight);
 // Broken snowbanks meet the walls instead of matching flowerpots at the threshold.
 for(const [x,z,scale] of [[-4.98,10.42,1.66],[-5.69,9.89,1.05],[4.9,10.39,1.71],[5.72,9.94,1.02]]){
  const shrub=group(manorRoot,'Snow-laden cottage shrub',v(x,.02,z));
  const pine=mesh(shrub,WinterDetail.firGeometry(),WinterDetail.foliageMaterial(),v());
  pine.scale.set(scale*1.45,scale*.64,scale*1.28);
  // Overlapping snow drifts have irregular footprints and taper into the ground.
  const positions=[0,.17*scale,.21],uv=[.5,.5],indices=[],units=29,rings=6;
  for(let j=1;j<=rings;j++)for(let i=0;i<units;i++){
   const u=j/rings,angle=i/units*Math.PI*2;
   const irregular=1+.12*Math.sin(3*angle+.33)+.08*Math.cos(5*angle-1.4);
   const px=Math.cos(angle)*u*scale*.60*irregular,pz=Math.sin(angle)*u*scale*.34*irregular;
   const height=.17*scale*(1-u*u)**1.27*(1+.20*Math.sin(px*5.8+pz*9))*Math.max(0,1-u**6);
   positions.push(px,height,pz+.21);uv.push(.5+px,.5+pz);
   const at=1+(j-1)*units+i,next=1+(j-1)*units+(i+1)%units;
   if(j===1)indices.push(0,next,at);
   else indices.push(at-units,next,at,at-units,next-units,next);
  }
  const bed=new T.BufferGeometry();
  bed.setAttribute('position',new T.Float32BufferAttribute(positions,3));bed.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  bed.setIndex(indices);bed.computeVertexNormals();
  mesh(shrub,bed,mats.snow);
 }

 // Hearth breast, firebox and dressed arch are built together around a real recess.
 const hearth=group(manorRoot,'Arched stone fireplace',v(plan.hearth.x,floor,plan.hearth.z));
 const soot=material(0x221914,.98,{bumpMap:reliefTile,bumpScale:.018});
 box(hearth,3.46,.16,1.53,rubble[1],v(0,.035,.139),.055);
 box(hearth,2.50,2.58,.108,soot,v(0,1.29,-.435),.017);
 const spring=1.42,inner=.98,outer=1.36;
 for(let row=0;row<15;row++){
  const y=.24+row*.275;
  let opening=0;
  if(y<spring)opening=inner;
  else if(y<spring+outer)opening=Math.sqrt(Math.max(0,outer**2-(y-spring)**2));
  if(opening){
   for(const sign of [-1,1]){
    const x0=sign<0?-1.64:opening,x1=sign<0?-opening:1.64;
    masonry(hearth,x0,x1,y,row+20,.74,-.06,.275);
   }
  }else masonry(hearth,-1.64,1.64,y,row+20,.74,-.06,.275);
 }
 for(let i=0;i<13;i++){
  const a=i*Math.PI/13+.014,b=(i+1)*Math.PI/13-.014;
  const arch=new T.Shape(),points=[[inner,a],[outer,a],[outer,b],[inner,b]];
  points.forEach(([r,t],j)=>{const x=r*Math.cos(t),y=spring+r*Math.sin(t);if(j)arch.lineTo(x,y);else arch.moveTo(x,y);});
  arch.closePath();
  mesh(hearth,new T.ExtrudeGeometry(arch,{depth:.73,bevelEnabled:true,bevelSize:.021,bevelThickness:.021,bevelSegments:2,steps:1}),rubble[(i*4)%rubble.length],v(0,0,-.36));
 }
 box(hearth,3.47,.213,1.12,timber,v(0,2.89,.15),.039);
 garland(hearth,[v(-1.64,2.40,.60),v(-1.53,2.94,.64),v(0,2.92,.73),v(1.54,2.93,.64),v(1.65,2.46,.61)],.088);
 WinterInterior.firWreath(hearth,v(0,3.69,.371),.42,C);
 for(const x of [-1.15,-.81,.85,1.18])WinterInterior.stocking(hearth,v(x,2.69,.73),C);
 for(const x of [-1.14,1.17])WinterInterior.lantern(hearth,v(x,3.00,.36),C).scale.setScalar(.72);
 const grate=group(hearth,'Forged grate',v(0,.13,.60));
 for(let i=0;i<8;i++){
  const x=-.79+i*.225;
  tube(grate,[v(x,.045,-.01),v(x,.18,.017),v(x,.34,-.041)],.018,mats.iron,9);
 }
 beam(grate,v(-.88,.19,0),v(.88,.19,0),.022,mats.iron);
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.24;
  beam(hearth,v(x-.35,.20+i*.04,.18),v(x+.29,.31+i*.018,.39-i*.057),.085,mats.bark);
 }
 WinterInterior.logBasket(hearth,v(-1.87,.038,.62),C).scale.setScalar(.80);
 const fireGroup=group(hearth,'Fire flames');
 const flameMat=WinterDetail.flameMaterial();
 for(const angle of [0,Math.PI/2]){
  const flame=mesh(fireGroup,new T.PlaneGeometry(1.43,1.53),flameMat,v(0,.85,.28));
  flame.rotation.y=angle;flame.castShadow=false;
 }
 const fireLight=new T.PointLight(0xffa46c,2.35,7.15,2);
 fireLight.position.set(plan.hearth.x,.75,plan.hearth.z+.92);
 fireLight.castShadow=!low;fireLight.shadow.mapSize.set(512,512);
 fireLight.shadow.camera.near=.1;fireLight.shadow.camera.far=10;
 fireLight.shadow.bias=-.001;fireLight.shadow.autoUpdate=false;fireLight.shadow.needsUpdate=true;manorRoot.add(fireLight);
 const roomLight=new T.PointLight(0xffe1bc,1.64,10.5,2);
 roomLight.position.set(-2.50,3.30,5.70);manorRoot.add(roomLight);

 const {gramophoneGroup,platter,toneArm,envelopeGroup,photos,roomObstacles}=WinterInterior.buildRooms({
  C,manorRoot,plan,bedroom,walls,plaster,floor,ceiling
 });
 // Snow stays outside the house. Chimney smoke rises above the roof.
 const previousCount=low?2000:4600,count=low?3100:5700;
 const snowPos=new Float32Array(count*3),flakeSize=new Float32Array(count);
 let extraSeed=2036187;
 function flakeRandom(){
  extraSeed=(extraSeed*16807)%2147483647;
  return (extraSeed-1)/2147483646;
 }
 for(let i=0;i<count;i++){
  const sample=i<previousCount?random:flakeRandom;
  snowPos[i*3]=(sample()-.5)*44;
  snowPos[i*3+1]=sample()*22;
  snowPos[i*3+2]=61+(sample()-.5)*44;
  flakeSize[i]=.047+.068*((i*37%109)/108)**1.64;
  if(i%23===0)flakeSize[i]*=1.32;
 }
 const snowGeo=new T.BufferGeometry();
 snowGeo.setAttribute('position',new T.BufferAttribute(snowPos,3).setUsage(T.DynamicDrawUsage));
 snowGeo.setAttribute('flakeSize',new T.BufferAttribute(flakeSize,1));
 const snowMat=new T.ShaderMaterial({
  uniforms:{pixelScale:{value:360}},
  vertexShader:`
   attribute float flakeSize;
   uniform float pixelScale;
   varying float vOpacity;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.0);
    float dist=max(1.0,-view.z);
    gl_PointSize=clamp(flakeSize*pixelScale/dist,1.15,15.0);
    vOpacity=1.0-smoothstep(18.0,38.0,dist);
    gl_Position=projectionMatrix*view;
   }
  `,
  fragmentShader:`
   varying float vOpacity;
   void main(){
    vec2 p=gl_PointCoord*2.0-1.0;
    float r=length(vec2(p.x*.93,p.y));
    float arms=max(abs(p.x),abs(p.y));
    float contour=r+.075*arms;
    float soft=1.0-smoothstep(.47,1.0,contour);
    float center=1.0-smoothstep(.28,.76,contour);
    vec3 white=mix(vec3(.62,.74,.88),vec3(.97,.99,1.0),center);
    gl_FragColor=vec4(white,soft*vOpacity*.95);
   }
  `,
  transparent:true,depthWrite:false,toneMapped:false
 });
 const snowSystem=new T.Points(snowGeo,snowMat);
 snowSystem.onBeforeRender=activeRenderer=>{
  snowMat.uniforms.pixelScale.value=activeRenderer.domElement.height*1.28;
 };
 scene.add(snowSystem);snowSystem.frustumCulled=false;snowSystem.name='Camera local snowfall';
 const smokeGeo=new T.BufferGeometry(),smokePos=new Float32Array(30*3);smokeGeo.setAttribute('position',new T.BufferAttribute(smokePos,3));const smoke=new T.Points(smokeGeo,new T.PointsMaterial({color:0x8892a0,map:C.glowMap,size:1.3,transparent:true,opacity:.17,depthWrite:false}));manorRoot.add(smoke);
 let openDoor=false;
 const cabinScale=.75;
 manorRoot.scale.setScalar(cabinScale);manorRoot.position.z=2.5;
 const obstacles=[...Object.values(plan),...roomObstacles].map(({x,z,w,d})=>({
  x:x*cabinScale,z:z*cabinScale+2.5,w:w*cabinScale,d:d*cabinScale
 }));
 return {scene,camera,renderer,snowSystem,manorRoot,warmEnvMap,ambientHemi,moonDirLight,bounds,obstacles,craft:C,doorWayGroup,doorPivot,gramophoneGroup,envelopeGroup,photos,animated:[doorWayGroup,gramophoneGroup,envelopeGroup,fireGroup,...photos],
  floorAt(x,z){return Math.abs(x)<bounds.halfWidth&&z>bounds.back&&z<bounds.front+.15?bounds.floor:0;},
  get doorOpen(){return openDoor;},toggleDoor(){openDoor=!openDoor;fireLight.shadow.needsUpdate=true;},
  setCard(card){photos.forEach((g,i)=>{g.visible=i<card.photos.length;g.userData.imageDataUrl=card.photos[i];g.userData.isOpen=false;g.userData.openProgress=0;});},
  update(dt,t,playing){const doorMoving=Math.abs(doorPivot.rotation.y-(openDoor?-Math.PI*.58:0))>.001;if(!doorMoving&&doorPivot.userData.wasMoving)fireLight.shadow.needsUpdate=true;doorPivot.userData.wasMoving=doorMoving;doorPivot.rotation.y=T.MathUtils.lerp(doorPivot.rotation.y,openDoor?-Math.PI*.58:0,Math.min(1,dt*5));if(playing)platter.rotation.y-=dt*3.4;toneArm.rotation.y=T.MathUtils.lerp(toneArm.rotation.y,playing?.35:0,dt*4);fireLight.intensity=2.15+Math.sin(t*8)*.23+Math.sin(t*13)*.12;flameMat.uniforms.time.value=t;photos.forEach(g=>{const p=T.MathUtils.lerp(g.userData.openProgress,g.userData.isOpen?1:0,dt*5);g.userData.openProgress=p;g.userData.lidGroup.position.y=g.userData.baseH+p*.3;g.userData.lidGroup.rotation.z=p*.4;});
   for(let i=0;i<count;i++){const j=i*3;snowPos[j]+=(.20+Math.sin(t*.8+i)*.40)*dt;snowPos[j+1]-=dt*(.72+i%7*.16);snowPos[j]=camera.position.x+((snowPos[j]-camera.position.x+22)%44+44)%44-22;snowPos[j+2]=camera.position.z+((snowPos[j+2]-camera.position.z+22)%44+44)%44-22;
    if(snowPos[j+1]<0||(Math.abs(snowPos[j])<5.3&&snowPos[j+2]>-.7&&snowPos[j+2]<11.6&&snowPos[j+1]<8.5)){snowPos[j+1]=18+flakeRandom()*6;}
   }snowGeo.attributes.position.needsUpdate=true;
   for(let i=0;i<30;i++){const age=(t*.18+i/30)%1;smokePos[i*3]=stackX+Math.sin(age*5)*age*1.3;smokePos[i*3+1]=10.47+age*6;smokePos[i*3+2]=stackZ-age*1.7;}smokeGeo.attributes.position.needsUpdate=true;
  }
 };
};
