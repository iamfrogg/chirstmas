/* Alpine joinery, upholstery and Christmas vignettes. Units are cabin-local. */
WinterDetail.addFairyTrim=function(object,C,kind){
 const {v,tube,bulbs,mats}=C,sets=[];
 if(kind==='deer'){
  // Lights follow the harness, leaving fur, face and legs readable.
  for(const side of [-1,1]){const pts=[];for(let i=0;i<22;i++){const u=i/21;pts.push(v(-.58+u*1.23,.12+Math.sin(u*Math.PI)*.15,side*(.23+Math.sin(u*Math.PI)*.02)));}sets.push(pts);}
 }else if(kind==='sleigh'){
  for(const side of [-1,1])sets.push([v(-1.75,2.2,side*.83),v(-1.5,1.65,side*.83),v(-.45,.88,side*.83),v(.5,.85,side*.83),v(1.5,1.35,side*.83)]);
 }else{sets.push([v(-.2,.36,-.18),v(.2,.36,-.18),v(.2,.36,.18),v(-.2,.36,.18),v(-.2,.36,-.18)]);}
 for(const pts of sets){const curve=new THREE.CatmullRomCurve3(pts),line=curve.getPoints(kind==='deer'?36:48);tube(object,line,.006,mats.iron,48);bulbs(object,line.filter((_,i)=>i%3===0),.018,new THREE.MeshBasicMaterial({color:0xffd894,toneMapped:false}));}
 object.userData.fairyTrim=true;return object;
};

window.WinterInterior=(()=>{
 const T=THREE;
 function stocking(parent,pos,C){const {v,group,mesh,tube,mats}=C,g=group(parent,'Tailored wool stocking',pos),s=new T.Shape();
  s.moveTo(-.14,.04);s.lineTo(.14,.04);s.bezierCurveTo(.12,-.13,.11,-.24,.13,-.34);s.bezierCurveTo(.2,-.38,.34,-.35,.37,-.45);s.bezierCurveTo(.39,-.55,.27,-.6,.12,-.58);s.bezierCurveTo(-.13,-.57,-.15,-.5,-.14,-.35);s.closePath();
  const body=mesh(g,new T.ExtrudeGeometry(s,{depth:.11,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:3,curveSegments:24,steps:1}),mats.red);body.rotation.z=pos.x<0?-.06:.06;
  const seam=s.getPoints(60).map(p=>v(p.x,p.y,.145));tube(g,seam,.004,mats.cream,80);tube(g,[v(-.14,0,.145),v(0,-.025,.158),v(.14,0,.145)],.025,mats.cream,20);tube(g,[v(-.11,.04,.02),v(-.14,.13,.03),v(-.05,.16,.01)],.012,mats.red,12);return g;
 }
 function candle(parent,pos,C){const {v,group,lathe,tube,mesh,mats,halo}=C,g=group(parent,'Brass candleholder',pos);lathe(g,[[0,0],[.12,0],[.13,.025],[.06,.06],[.04,.19],[.1,.22],[0,.22]],mats.gold,v());lathe(g,[[0,0],[.06,0],[.062,.29],[.054,.31],[.015,.285]],mats.cream,v(0,.22,0));tube(g,[v(0,.5,0),v(.006,.54,0)],.004,mats.iron,2);const flame=mesh(g,new T.PlaneGeometry(.07,.16),WinterDetail.flameMaterial(),v(0,.59,0));halo(g,v(0,.57,0),.34);return g;}
 function lantern(parent,pos,C){
  const {v,group,mesh,lathe,tube,material,mats,halo}=C;
  const g=group(parent,'Glazed iron and brass lantern',pos);
  const bronze=material(0x514033,.61,{metalness:.68,envMap:mats.gold.envMap});
  const glass=material(0xb99c77,.21,{opacity:.21,transparent:true,side:T.DoubleSide,depthWrite:false});
  const bodyRadius=.155;
  lathe(g,[[0,.012],[.13,.012],[.185,.044],[.188,.064],[.168,.082],[.151,.108],[0,.108]],bronze,v());
  lathe(g,[[.176,.46],[.191,.478],[.184,.502],[.161,.523],[.109,.565],[.073,.606],[.055,.632],[.046,.649],[0,.653]],bronze,v());
  lathe(g,[[0,.112],[.05,.112],[.057,.133],[.05,.148],[.039,.166],[.039,.287],[.034,.298],[.008,.285],[0,.287]],mats.cream,v());
  const flame=mesh(g,new T.PlaneGeometry(.057,.091),WinterDetail.flameMaterial(),v(0,.337,0));
  flame.castShadow=false;
  const cross=flame.clone();cross.rotation.y=Math.PI/2;g.add(cross);
  halo(g,v(0,.34,0),.68);
  for(let i=0;i<6;i++){
   const angle=i*Math.PI/3,point=(y)=>v(Math.cos(angle)*bodyRadius,y,Math.sin(angle)*bodyRadius);
   tube(g,[point(.10),point(.29),point(.49)],.012,bronze,3);
   const mid=angle+Math.PI/6;
   const glassPanel=mesh(g,new T.PlaneGeometry(bodyRadius,.365),glass,v(Math.cos(mid)*bodyRadius*.865,.29,Math.sin(mid)*bodyRadius*.865));
   glassPanel.rotation.y=Math.PI/2-mid;glassPanel.castShadow=false;
  }
  const ring=mesh(g,new T.TorusGeometry(.081,.012,8,26),bronze,v(0,.705,0));
  ring.rotation.y=.27;
  return g;
 }
 function firWreath(parent,pos,radius,C){
  const {v,group,mesh,material,bulbs,mats,tube}=C;
  const g=group(parent,'Layered fir wreath and velvet ribbon',pos);
  const twig=WinterDetail.branchGeometry(1,.59),branches=[],frame=new T.Object3D();
  const count=C.low?38:54;
  for(let i=0;i<count;i++){
   const a=i/count*Math.PI*2;
   for(let layer=0;layer<2;layer++){
    const spread=(layer?.11:-.12)*radius,length=radius*(.7+.18*Math.sin(i*12.2+layer));
    frame.position.set((radius+spread)*Math.cos(a),(radius+spread)*Math.sin(a),layer*.052);
    frame.rotation.set(0,.11*Math.sin(i*2.3),a+(layer?.91:1.90),'ZYX');
    frame.rotateX(Math.PI/2+Math.sin(i*3.2)*.32);
    frame.scale.setScalar(length);frame.updateMatrix();
    branches.push([twig,frame.matrix.clone()]);
   }
  }
  const foliage=WinterDetail.foliageMaterial();
  foliage.color.setHex(0x9aaa79);
  mesh(g,WinterDetail.mergeGeometry(branches),foliage);twig.dispose();
  const berries=[];
  for(let i=0;i<18;i++){
   const a=i*2.39996;
   berries.push(v(Math.cos(a)*radius*(.94+.07*Math.sin(i*4)),Math.sin(a)*radius,.105+.035*Math.sin(i)));
  }
  bulbs(g,berries,radius*.043,material(0x9e2724,.38));
  const ribbon=group(g,'Velvet bow',v(0,radius*.83,.16));
  const velvet=material(0x82332e,.87,{map:mats.red.map,side:T.DoubleSide});
  for(const side of [-1,1]){
   const loop=clothGeometry(radius,1,(u,t)=>{
    const phase=t*Math.PI*2,width=(u-.5)*.25*radius;
    return [side*.62*Math.sin(phase/2),radius*(.17*Math.sin(phase)+.13*Math.sin(phase/2))+width,.115*Math.sin(phase/2)+width*Math.cos(phase)];
   });
   mesh(ribbon,loop,velvet);
   const tail=clothGeometry(radius,radius,(u,t)=>[side*(.16+.23*t)+(u-.5)*.26,.07-.98*t+(1-2*Math.abs(u-.5))*.105*t**7,.10*Math.sin(t*6+u*2)]);
   mesh(ribbon,tail,velvet);
  }
  mesh(ribbon,WinterDetail.cushionGeometry(.21*radius,.25*radius,.13),velvet);
  const vine=Array.from({length:37},(_,i)=>{const a=i/36*Math.PI*2;return v(Math.cos(a)*radius*.88,Math.sin(a)*radius*.88,-.012);});
  tube(g,vine,radius*.055,mats.bark,40);
  return g;
 }
 function logBasket(parent,pos,C){
  const {v,group,mesh,tube,material,mats}=C,g=group(parent,'Woven log basket with split firewood',pos);
  const wicker=[0x685039,0xa1794c,0x806241].map(color=>material(color,.9));
  const rings=12,stakes=24;
  function radius(y){return .32+.16*Math.sin(y*1.8);}
  for(let row=0;row<rings;row++){
   const y=.055+row*.031,points=[];
   for(let i=0;i<=stakes*2;i++){
    const a=i/(stakes*2)*Math.PI*2,r=radius(y)+.011*Math.cos(i*Math.PI/2+row*Math.PI);
    points.push(v(r*Math.cos(a),y,r*Math.sin(a)));
   }
   tube(g,points,.019,wicker[row%3],stakes*2);
  }
  for(let i=0;i<stakes;i++){
   const a=i/stakes*Math.PI*2;
   tube(g,[.045,.20,.39].map(y=>v(radius(y)*Math.cos(a),y,radius(y)*Math.sin(a))),.011,wicker[0],4);
  }
  const rim=mesh(g,new T.TorusGeometry(radius(.40),.026,7,48),wicker[1],v(0,.417,0));
  rim.rotation.x=Math.PI/2;
  for(const side of [-1,1]){
   tube(g,[v(side*.35,.36,-.14),v(side*.46,.52,-.085),v(side*.47,.53,.09),v(side*.35,.36,.15)],.026,wicker[0],18);
  }
  const endgrain=material(0xaf8150,.91,{map:mats.wood.map});
  for(let i=0;i<6;i++){
   const angle=i*2.39996,length=.48+(i%3)*.09;
   const log=group(g,'Split birch with visible growth rings',v(.195*Math.cos(angle),.22,.195*Math.sin(angle)));
   log.rotation.set(.38*Math.cos(angle),angle,.39*Math.sin(angle));
   const shape=new T.Shape();
   shape.moveTo(-.078,-.056);shape.lineTo(.061,-.071);shape.lineTo(.092,.007);shape.lineTo(.053,.077);shape.lineTo(-.036,.089);shape.lineTo(-.091,.031);shape.closePath();
   const geo=new T.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,steps:1});
   const piece=mesh(log,geo,[endgrain,mats.bark]);piece.rotation.x=-Math.PI/2;
   for(const ringSize of [.023,.041,.061]){
    const ring=mesh(log,new T.TorusGeometry(ringSize,.0027,4,17),wicker[0],v(-.008,length+.002,-.004));
    ring.rotation.x=Math.PI/2;ring.scale.y=.79;
   }
  }
  return g;
 }
 function textile(kind){const can=document.createElement('canvas');can.width=can.height=512;const c=can.getContext('2d');
  c.fillStyle=kind==='plaid'?'#693339':'#823c31';c.fillRect(0,0,512,512);
  if(kind==='quilt'){
   const colors=['#934e43','#bda987','#725e42','#9d8268','#6a6b58','#b9ad94'];
   for(let row=0;row<7;row++)for(let col=0;col<6;col++){
    const x=col*86,y=row*74,index=(row*17+col*11+row*col)%colors.length;
    c.fillStyle=colors[index];c.fillRect(x,y,86,74);
    c.strokeStyle='#dcc6a58a';c.lineWidth=1.5;c.strokeRect(x+3,y+3,79,67);
    c.fillStyle=index%2?'#66453448':'#eadbc152';
    for(let n=0;n<7;n++){c.fillRect(x+n*12,y,3,74);c.fillRect(x,y+n*11,86,2);}
   }
  }else if(kind==='plaid'){for(let i=0;i<512;i+=128){c.fillStyle='#203f36';c.fillRect(i,0,40,512);c.fillRect(0,i,512,40);c.fillStyle='#c2a678';c.fillRect(i+49,0,4,512);c.fillRect(0,i+49,512,4);}}
  else{for(let i=0;i<5;i++){c.strokeStyle=i%2?'#657062':'#824c43';c.lineWidth=i===0?18:6;c.strokeRect(20+i*12,20+i*12,472-i*24,472-i*24);}c.strokeStyle='#d4b487';c.lineWidth=7;for(let y=125;y<420;y+=66)for(let x=120;x<430;x+=65){c.beginPath();c.moveTo(x,y-20);c.lineTo(x+18,y);c.lineTo(x,y+20);c.lineTo(x-18,y);c.closePath();c.stroke();}}
  if(kind==='rug'){
   for(const [cx,cy,size] of [[256,256,100],[137,137,36],[375,137,36],[137,375,36],[375,375,36]]){
    for(const [scale,color] of [[1,'#322921'],[.85,'#bf945f'],[.63,'#9f4432'],[.34,'#d7bb86']]){
     c.fillStyle=color;c.beginPath();
     for(let i=0;i<16;i++){const a=i*Math.PI/8,r=size*scale*(i%2?.7:1);const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;if(i===0)c.moveTo(x,y);else c.lineTo(x,y);}
     c.closePath();c.fill();
    }
   }
  }
  for(let i=0;i<512;i+=3){c.fillStyle=i%2?'#ffffff14':'#00000014';c.fillRect(i,0,1,512);c.fillRect(0,i,512,1);}
  const map=new T.CanvasTexture(can);map.encoding=T.sRGBEncoding;map.wrapS=map.wrapT=T.RepeatWrapping;return map;
 }
 function clothGeometry(w,h,shape){const p=[],uv=[],idx=[],nx=32,ny=32;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny,q=shape(u,v);p.push(q[0]*w,q[1]*h,q[2]);uv.push(u,v);if(i<nx&&j<ny){const a=j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
 function wingChair(parent,pos,C){
  const {v,group,mesh,lathe,tube,material,mats}=C;
  const chair=group(parent,'Tufted linen wing chair',pos);
  chair.rotation.y=2.63;
  const cloth=material(0xc4ae8a,.94,{map:mats.cream.map,bumpMap:mats.cream.map,bumpScale:.016,side:T.DoubleSide});
  function cushion(w,h,d,x,y,z){
   return mesh(chair,WinterDetail.cushionGeometry(w,h,d),cloth,v(x,y,z));
  }
  for(const x of [-.52,.52])for(const z of [-.48,.47]){
   lathe(chair,[[0,0],[.044,.004],[.06,.047],[.047,.142],[.068,.214],[.060,.26]],mats.darkWood,v(x,0,z));
  }
  cushion(1.30,.30,1.24,0,.35,.005);
  cushion(1.10,.185,1.00,0,.579,.143);
  const back=cushion(1.29,1.30,.27,0,1.12,-.444);back.rotation.x=-.125;
  // Pull the upholstery toward each cloth-covered button to form the tufts.
  const buttons=[];
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   const x=(col-1.5)*.24+(row%2?.085:0),y=(row-1.5)*.25;
   if(Math.abs(x)<.50)buttons.push([x,y]);
  }
  const positions=back.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
   const z=positions.getZ(i);
   if(z<=.065)continue;
   const x=positions.getX(i),y=positions.getY(i);
   let pull=0;
   for(const [bx,by] of buttons)pull+=.038*Math.exp(-((x-bx)**2+(y-by)**2)/.004);
   positions.setZ(i,z-pull);
  }
  back.geometry.computeVertexNormals();
  for(const [x,y] of buttons){
   const button=mesh(back,new T.SphereGeometry(.027,10,8),cloth,v(x,y,.109));
   button.scale.z=.54;
  }
  for(const side of [-1,1]){
   const wing=cushion(.25,.74,.43,side*.547,1.26,-.326);
   wing.rotation.z=side*.13;wing.rotation.y=side*.22;
   cushion(.221,.47,.86,side*.593,.68,.079);
   tube(chair,[v(side*.54,.87,-.37),v(side*.59,.90,-.10),v(side*.59,.91,.35),v(side*.59,.82,.54)],.119,cloth,22);
  }
  const plaid=material(0xffffff,.97,{map:textile('plaid'),side:T.DoubleSide});
  const throwShape=(u,t)=>[
   u-.5,.69-.48*Math.max(0,(t-.63)/.37)+.015*Math.sin(u*38+t*11),.10+t*.61+.064*Math.sin(t*Math.PI)
  ];
  mesh(chair,clothGeometry(.55,1,throwShape),plaid,v(-.10,0,0));
  return chair;
 }
 function buildRooms({C,manorRoot,plan,bedroom,walls,plaster,floor,ceiling}){
  const {v,group,mesh,box,sphere,tube,beam,lathe,material,mats,garland,halo,bulbs,gift}=C;
  const linen=material(0xc0af90,.98,{map:mats.cream.map,bumpMap:mats.cream.map,bumpScale:.01,side:T.DoubleSide});
  const pottery=material(0xd6c3a2,.35);
  const rugMap=textile('rug');
  const runner=material(0xe6c8a5,.99,{map:rugMap,bumpMap:rugMap,bumpScale:.005,side:T.DoubleSide});
  function rug(parent,x,z,w,d){
   const mat=mesh(parent,new T.PlaneGeometry(w,d),runner,v(x,floor+.009,z));mat.rotation.x=-Math.PI/2;
   return mat;
  }
  function cabinetLight(parent,x,y,z,scale){
   const fixture=lantern(parent,v(x,y,z),C);fixture.scale.setScalar(scale);return fixture;
  }
  function curtains(wall,opening){
   const {x,half,bottom,top}=opening,height=top-bottom;
   const reveal=group(wall,'Tied linen window dressings',v(x,bottom,-.32));
   beam(reveal,v(-half-.27,height+.22,-.15),v(half+.27,height+.22,-.15),.024,mats.iron);
   for(const side of [-1,1]){
    const change=(u,t)=>{
     const tie=Math.exp(-((t-.66)**2)/.021);
     return [(u-.5)*(1-.54*tie)+side*.11*tie,1.10-t,-.056*Math.sin(u*28+t*.5)-.017*Math.sin(t*11+u*21)];
    };
    mesh(reveal,clothGeometry(.55,height+.40,change),linen,v(side*(half+.05),-.36,-.19));
    tube(reveal,[v(side*(half-.10),.68,-.22),v(side*(half+.09),.64,-.28),v(side*(half+.25),.68,-.22)],.015,mats.gold,12);
   }
  }
  for(const wallSpec of [walls[0],walls[2],walls[3]]){
   const w=group(manorRoot,'Interior window joinery',v(wallSpec.x,0,wallSpec.z));w.rotation.y=wallSpec.angle;
   for(const opening of wallSpec.openings)if(!opening.door)curtains(w,opening);
  }
  // Room one: wing chair facing the fire, with a low round gramophone table.
  const parlor=group(manorRoot,'Fireplace parlor');
  rug(parlor,-1.91,1.08,4.74,4.49);
  wingChair(parlor,v(plan.armchair.x,floor,plan.armchair.z),C);
  for(const x of [-4.49,-.02]){
   box(parlor,.235,ceiling-floor,.19,mats.darkWood,v(x,(floor+ceiling)/2,-2.72),.020);
   const diagonal=box(parlor,1.22,.19,.20,mats.darkWood,v(x+(x< -3?.40:-.40),3.92,-2.64),.023);
   diagonal.rotation.z=x< -3?.72:-.72;
   const lamp=cabinetLight(parlor,x,2.29,-2.49,.62);
   tube(parlor,[v(x,2.76,-2.67),v(x,2.82,-2.49),v(x,2.71,-2.49)],.017,mats.iron,15);
   lamp.rotation.y=.13;
  }
  const letterTable=group(parlor,'Letter and candle by the chair',v(plan.letter.x,floor,plan.letter.z));
  const letterModel=WinterModels.place('side_table_01',letterTable,{width:plan.letter.w,rotation:Math.PI/2});
  const letterTop=letterModel.userData.dimensions[1];
  const envelopeGroup=group(letterTable,'Personal letter',v(.03,letterTop+.008,.06));
  envelopeGroup.userData.interactType='letter';envelopeGroup.rotation.y=-.21;
  const paper=material(0xe8d0a7,.98);
  box(envelopeGroup,.49,.017,.34,paper,v(),.003);
  tube(envelopeGroup,[v(-.233,.012,-.153),v(0,.014,.025),v(.237,.013,-.151)],.004,mats.darkWood,3);
  mesh(envelopeGroup,new T.CylinderGeometry(.038,.043,.012,19),mats.red,v(0,.016,.026));
  candle(letterTable,v(-.22,letterTop,-.12),C).scale.setScalar(.84);

  const recordTable=group(parlor,'Turned pedestal gramophone table',v(plan.record.x,floor,plan.record.z));
  lathe(recordTable,[[0,0],[.25,0],[.35,.037],[.24,.077],[.18,.106],[.109,.18],[.08,.26],[.083,.45],[.134,.59],[.101,.72],[.17,.77],[.18,.807]],mats.darkWood,v());
  for(const heading of [0,Math.PI*2/3,Math.PI*4/3]){
   const foot=group(recordTable,'Cabriole pedestal foot');foot.rotation.y=heading;
   tube(foot,[v(.12,.164,0),v(.28,.154,0),v(.43,.067,0),v(.56,.058,0)],.054,mats.darkWood,14);
  }
  lathe(recordTable,[[0,.773],[.53,.773],[.647,.793],[.666,.825],[.655,.858],[.620,.875],[0,.875]],mats.wood,v());
  const gramophoneGroup=group(recordTable,'Brass gramophone',v(0,.884,-.025));
  gramophoneGroup.scale.setScalar(.80);
  gramophoneGroup.rotation.y=-.28;
  gramophoneGroup.userData.interactType='record';
  box(gramophoneGroup,.99,.168,.65,mats.darkWood,v(0,.086,0),.027);
  box(gramophoneGroup,1.03,.047,.69,mats.wood,v(0,.171,0),.023);
  box(gramophoneGroup,.63,.103,.023,mats.wood,v(0,.083,.332),.014);
  mesh(gramophoneGroup,new T.TorusGeometry(.038,.007,6,18),mats.gold,v(0,.086,.35));
  const platter=group(gramophoneGroup,'Rotating shellac disc',v(-.145,.207,.016));
  mesh(platter,new T.CylinderGeometry(.249,.249,.017,42),mats.iron,v());
  mesh(platter,new T.CylinderGeometry(.068,.068,.019,24),mats.red,v(0,.008,0));
  for(const radius of [.101,.165,.218,.242]){
   const groove=mesh(platter,new T.TorusGeometry(radius,.0013,4,38),mats.darkWood,v(0,.01,0));groove.rotation.x=Math.PI/2;
  }
  const toneArm=group(gramophoneGroup,'Pickup arm',v(.31,.207,-.216));
  tube(toneArm,[v(),v(0,.035,.18),v(-.145,.025,.355)],.014,mats.gold,12);
  box(toneArm,.054,.035,.065,mats.iron,v(-.145,.027,.355),.009);
  gramophoneHorn(gramophoneGroup,C);
  const sleeve=box(recordTable,.23,.013,.23,paper,v(-.375,.884,.232),.004);sleeve.rotation.y=.28;

  // Room two: a timber breakfast bay. The bench belongs under the window.
  const kitchen=group(manorRoot,'Timber breakfast bay');
  const timberPanel=material(0x8d6948,.90,{map:mats.wood.map,bumpMap:mats.wood.map,bumpScale:.020});
  for(let z=3.68;z<9.70;z+=.327){
   const inWindow=z+.17>6.50&&z-.17<8.61;
   box(kitchen,.055,inWindow?1.14:3.95,.321,timberPanel,v(-5.70,inWindow?.74:2.146,z),.011);
  }
  box(kitchen,.11,.14,5.97,mats.darkWood,v(-5.66,1.27,6.72),.013);
  const support=group(kitchen,'Window bench with wool upholstery',v(plan.bench.x,floor,plan.bench.z));
  for(const x of [-1.08,1.08])box(support,.14,.48,.70,mats.darkWood,v(x,.251,0),.022);
  box(support,2.37,.112,.76,mats.wood,v(0,.479,0),.031);
  box(support,2.31,.457,.112,mats.darkWood,v(0,.705,.32),.021);
  const benchCloth=material(0x894c44,.94,{map:mats.red.map,bumpMap:mats.red.map,bumpScale:.013});
  mesh(support,WinterDetail.cushionGeometry(2.22,.143,.63),benchCloth,v(0,.593,-.041));
  const accent=mesh(support,WinterDetail.cushionGeometry(.54,.49,.21),linen,v(-.70,.772,.167));accent.rotation.x=.17;
  const plaid=material(0xffffff,.98,{map:textile('plaid'),side:T.DoubleSide});
  mesh(support,WinterDetail.cushionGeometry(.58,.52,.24),plaid,v(.64,.801,.168)).rotation.set(.21,-.14,.13);
  const table=group(kitchen,'Trestle table set for Christmas',v(plan.table.x,floor,plan.table.z));
  box(table,plan.table.w,.121,plan.table.d,mats.wood,v(0,.894,0),.037);
  for(const x of [-.71,.71]){
   const leg=group(table,'Cut oak trestle',v(x,0,0));leg.rotation.y=Math.PI/2;
   const trestle=new T.Shape();
   trestle.moveTo(-.435,0);trestle.lineTo(.435,0);trestle.lineTo(.41,.085);
   trestle.bezierCurveTo(.31,.12,.28,.33,.165,.46);
   trestle.bezierCurveTo(.091,.62,.18,.73,.32,.838);
   trestle.lineTo(-.32,.838);trestle.bezierCurveTo(-.18,.73,-.09,.62,-.165,.46);
   trestle.bezierCurveTo(-.28,.33,-.31,.12,-.41,.085);trestle.closePath();
   mesh(leg,new T.ExtrudeGeometry(trestle,{depth:.11,bevelEnabled:true,bevelSize:.017,bevelThickness:.017,bevelSegments:2,steps:1,curveSegments:10}),mats.darkWood,v(0,0,-.055));
  }
  box(table,1.64,.12,.16,mats.darkWood,v(0,.35,0),.019);
  box(table,2.06,.012,.37,benchCloth,v(0,.961,0),.004);
  lathe(table,[[0,0],[.29,0],[.35,.022],[.365,.042],[.34,.053]],pottery,v(-.49,.974,0));
  WinterModels.place('carrot_cake',table,{width:.49,position:[-.49,1.027,0]});
  const plate=lathe(table,[[0,0],[.20,0],[.262,.021],[.276,.031],[.25,.047]],pottery,v(.47,.974,.055));
  const cookie=material(0xad7240,.93,{map:mats.cream.map});
  for(let i=0;i<6;i++){
   const a=i*2.4,x=Math.cos(a)*.154,z=Math.sin(a)*.145;
   const s=new T.Shape();
   for(let j=0;j<10;j++){
    const t=j*Math.PI/5,r=j%2?.032:.070;
    if(j===0)s.moveTo(Math.cos(t)*r,Math.sin(t)*r);
    else s.lineTo(Math.cos(t)*r,Math.sin(t)*r);
   }
   s.closePath();
   const biscuit=mesh(plate,new T.ExtrudeGeometry(s,{depth:.019,bevelEnabled:true,bevelSegments:1,bevelThickness:.004,bevelSize:.005,steps:1}),cookie,v(x,.047+(i%2)*.021,z));
   biscuit.rotation.x=-Math.PI/2;biscuit.rotation.z=a;
  }
  for(const [x,z] of [[-.76,.42],[.77,-.38]]){
   lathe(table,[[0,0],[.070,0],[.079,.025],[.079,.112],[.090,.15],[.085,.157],[.072,.146],[.062,.026],[0,.024]],pottery,v(x,.961,z));
   const handle=mesh(table,new T.TorusGeometry(.044,.008,7,18),pottery,v(x+.084,1.057,z));handle.scale.x=.82;
  }
  candle(table,v(.00,.963,-.31),C).scale.setScalar(.68);
  function dresser(){
   const cabinet=group(kitchen,'Oak dresser with pottery and plates',v(plan.cupboard.x,floor,plan.cupboard.z));
   cabinet.rotation.y=Math.PI/2;
   box(cabinet,1.55,2.79,.07,mats.wood,v(0,1.405,-.278),.02);
   for(const x of [-.735,.735])box(cabinet,.125,2.79,.61,mats.darkWood,v(x,1.405,-.005),.022);
   for(const y of [.10,1.02,1.63,2.23,2.83])box(cabinet,1.62,.097,.63,mats.darkWood,v(0,y,0),.025);
   for(const side of [-1,1]){
    const x=side*.395;
    box(cabinet,.733,.855,.080,mats.wood,v(x,.564,.304),.022);
    box(cabinet,.56,.667,.033,mats.darkWood,v(x,.56,.352),.019);
    mesh(cabinet,new T.TorusGeometry(.041,.008,6,17),mats.gold,v(x-side*.218,.62,.392));
   }
   for(const [x,y,r] of [[-.33,1.68,.183],[.29,2.28,.175]]){
    const china=lathe(cabinet,[[0,0],[r*.66,0],[r*.86,.029],[r,.049],[r-.011,.054],[r*.74,.021],[0,.011]],pottery,v(x,y+r,-.093));
    china.rotation.x=Math.PI/2-.13;
   }
   const glaze=material(0x9e7048,.42);
   for(const [x,y,scale] of [[.30,1.08,1],[-.42,2.28,.87],[.38,1.68,.71]]){
    const pot=lathe(cabinet,[[0,0],[.09,0],[.12,.055],[.135,.149],[.124,.203],[.065,.282],[.078,.30],[.068,.321],[.052,.308],[.049,.285]],glaze,v(x,y,.010));
    pot.scale.setScalar(scale);
   }
   for(let i=0;i<6;i++){
    const height=.22+.036*Math.sin(i*2.5)**2;
    const book=box(cabinet,.056,height,.16,[mats.red,mats.cream,mats.wood][i%3],v(-.47+i*.079,1.069+height/2,.024),.011);
    if(i===5)book.rotation.z=-.19;
   }
   return cabinet;
  }
  dresser();
  const tree=group(kitchen,'Christmas fir with brass candle clips',v(plan.fir.x,floor,plan.fir.z));
  const foliage=WinterDetail.foliageMaterial();foliage.color.setHex(0xb3b994);
  lathe(tree,[[.29,0],[.30,.04],[.38,.38],[.39,.42],[.36,.44],[.34,.38]],mats.darkWood,v());
  mesh(tree,WinterDetail.firGeometry(),foliage,v(0,.30,0)).scale.set(3.38,3.32,3.38);
  const treeLights=[],baubles=[];
  for(let level=0;level<6;level++){
   const y=.69+level*.414,rad=.75-level*.125,points=[];
   for(let i=0;i<=26;i++){
    const a=i/26*Math.PI*2,drop=.062*Math.cos(i*Math.PI/6);
    const p=v(Math.cos(a)*rad,y+drop,Math.sin(a)*rad);
    points.push(p);
    if(i<26)treeLights.push(p.clone());
    if(i<26&&i%5===0)baubles.push(p.clone().add(v(0,-.064,0)));
   }
   tube(tree,points,.006,mats.gold,28);
  }
  C.lightString(tree,treeLights,.185,0xffdfa1);
  bulbs(tree,baubles.filter((_,i)=>i%2===0),.053,mats.red);
  bulbs(tree,baubles.filter((_,i)=>i%2===1),.048,mats.gold);
  for(let i=5;i<treeLights.length;i+=26){
   const p=treeLights[i];
   lathe(tree,[[0,0],[.044,.004],[.046,.019],[.022,.032],[.021,.132],[.014,.143]],mats.cream,p.clone());
   const flame=mesh(tree,new T.PlaneGeometry(.032,.076),WinterDetail.flameMaterial(),p.clone().add(v(0,.178,0)));
   flame.castShadow=false;
  }
  const photos=[[.57,.59],[.97,.31],[.95,.99]].map(([x,z],i)=>{
   const parcel=gift(kitchen,v(plan.fir.x+x,floor,plan.fir.z+z),[.55,.64,.59][i],[0x8d2c30,0xa2814c,0x3e5945][i]);
   parcel.rotation.y=[-.19,.15,.39][i];
   parcel.name='Photo present '+(i+1);
   Object.assign(parcel.userData,{isGift:true,photoIndex:i,interactType:'photo'});
   return parcel;
  });
  const frontBay=group(kitchen,'Garland above the breakfast bay');
  garland(frontBay,[v(-4.83,3.63,9.62),v(-4.10,3.51,9.60),v(-3.45,3.60,9.59),v(-2.68,3.50,9.60),v(-2.28,3.65,9.60)],.073);

  // Room three: the window beside the bed belongs to a private room.
  const room=group(manorRoot,'Private bedroom');
  const {left,right,back,front,doorLeft,doorRight,wall,bed,nightstand}=bedroom;
  const doorHeight=2.77;
  function panel(x0,x1,z0,z1,y0,y1){
   box(room,x1-x0,y1-y0,z1-z0,plaster,v((x0+x1)/2,(y1+y0)/2,(z1+z0)/2),0);
  }
  panel(left-wall/2,left+wall/2,back,front,floor,ceiling);
  panel(left,doorLeft,front-wall/2,front+wall/2,floor,ceiling);
  panel(doorRight,right,front-wall/2,front+wall/2,floor,ceiling);
  panel(doorLeft,doorRight,front-wall/2,front+wall/2,doorHeight,ceiling);
  for(const x of [left,doorLeft,doorRight,right])box(room,.164,ceiling-floor,.24,mats.darkWood,v(x,(ceiling+floor)/2,front),.016);
  box(room,doorRight-doorLeft+.19,.19,.25,mats.darkWood,v((doorLeft+doorRight)/2,doorHeight,front),.018);
  box(room,.23,.128,front-back,mats.darkWood,v(left,.238,(front+back)/2),.014);
  box(room,.24,.28,front-back,mats.darkWood,v(left,ceiling-.125,(front+back)/2),.022);
  const openDoor=group(room,'Open braced bedroom door',v(doorRight-.04,floor,front-.146));
  const leafWidth=1.72;
  for(let i=0;i<7;i++){
   box(openDoor,leafWidth/7-.007,2.53,.094,mats.wood,v((i+.5)*leafWidth/7,1.272,0),.010);
  }
  for(const y of [.40,2.12])box(openDoor,1.64,.12,.067,mats.darkWood,v(.86,y,.056),.016);
  const diagonal=box(openDoor,2.19,.132,.066,mats.darkWood,v(.86,1.26,.057),.017);
  diagonal.rotation.z=.84;
  const latch=mesh(openDoor,new T.TorusGeometry(.054,.009,6,19),mats.iron,v(1.50,1.20,.072));latch.rotation.x=.17;
  rug(room,bed.x,bed.z+.57,2.52,2.94);

  const bedFrame=group(room,'Turned oak bed with patchwork quilt',v(bed.x,floor,bed.z));
  box(bedFrame,1.99,.262,2.73,mats.darkWood,v(0,.365,0),.038);
  mesh(bedFrame,WinterDetail.cushionGeometry(1.93,.245,2.61),linen,v(0,.61,0));
  for(const x of [-.96,.96])for(const z of [-1.34,1.34]){
   const top=z<0?1.70:1.04;
   lathe(bedFrame,[[.063,0],[.086,.05],[.070,.16],[.061,top-.185],[.081,top-.122],[.083,top-.067],[.057,top-.017],[0,top]],mats.darkWood,v(x,0,z));
  }
  const headboard=new T.Shape();
  headboard.moveTo(-.9,.62);headboard.lineTo(.9,.62);headboard.lineTo(.9,1.44);
  headboard.bezierCurveTo(.66,1.40,.53,1.46,.37,1.55);
  headboard.bezierCurveTo(.17,1.70,-.17,1.70,-.37,1.55);
  headboard.bezierCurveTo(-.53,1.46,-.66,1.40,-.9,1.44);headboard.closePath();
  mesh(bedFrame,new T.ExtrudeGeometry(headboard,{depth:.10,bevelEnabled:true,bevelSize:.027,bevelThickness:.023,bevelSegments:3,steps:1,curveSegments:18}),mats.wood,v(0,0,-1.37));
  box(bedFrame,1.86,.457,.115,mats.darkWood,v(0,.51,1.34),.043);
  for(const [x,y,z,w,h,d,tilt,cloth] of [
   [-.45,.894,-.91,.87,.26,.56,.37,linen],[.45,.895,-.93,.85,.27,.57,.40,linen],
   [-.35,.84,-.53,.61,.22,.43,.34,plaid],[.28,.83,-.51,.56,.21,.43,.26,benchCloth]
  ]){
   const pillow=mesh(bedFrame,WinterDetail.cushionGeometry(w,h,d),cloth,v(x,y,z));
   pillow.rotation.set(tilt,.09*x,.14*x);
  }
  const quiltMap=textile('quilt');
  const quilt=material(0xffffff,.96,{map:quiltMap,bumpMap:quiltMap,bumpScale:.009,side:T.DoubleSide});
  function drape(u,t){
   const side=Math.max(0,Math.abs(u-.5)-.386),
    foot=Math.max(0,t-.87),gather=(Math.sin(u*46+t*2)+.30*Math.sin(u*71-t*7))*(.010+.19*side+.10*foot);
   return [(u-.5)*(1-.048*Math.sin(t*Math.PI)),.747-side*2.36-foot*1.18+gather,-.47+t*1.74];
  }
  mesh(bedFrame,clothGeometry(2.24,1,drape),quilt);
  for(const x of [left+.13,right-.12]){
   box(room,.194,ceiling-floor,.177,mats.darkWood,v(x,(ceiling+floor)/2,-2.675),.019);
   const brace=box(room,1.18,.164,.18,mats.darkWood,v(x+(x<2?.39:-.39),3.93,-2.65),.017);
   brace.rotation.z=x<2?.64:-.64;
  }
  const rooted=group(room,'Botanical print beside the bed',v(2.91,2.12,-2.68));
  box(rooted,.40,.49,.071,mats.darkWood,v(),.025);
  box(rooted,.322,.408,.029,mats.cream,v(0,0,.040),.009);
  tube(rooted,[v(-.071,-.140,.061),v(-.012,-.04,.061),v(.071,.140,.061)],.006,mats.bark,10);
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const y=-.08+i*.075;
   tube(rooted,[v(y*.45,y,.066),v(y*.45+sign*.085,y+.056,.066)],.006,mats.pine,5);
  }
  firWreath(room,v(bed.x,2.58,-2.70),.438,C);
  const side=group(room,'Bedside lamp and oak table',v(nightstand.x,floor,nightstand.z));
  const model=WinterModels.place('side_table_01',side,{width:nightstand.w});
  const tableTop=model.userData.dimensions[1];
  cabinetLight(side,0,tableTop,0,.79);
  const light=new T.PointLight(0xffd09a,2.25,5.1,2);
  light.position.set(nightstand.x+.08,floor+tableTop+.53,nightstand.z+.05);room.add(light);
  const parcel=group(bedFrame,'Kraft package on quilt',v(.10,.744,.48));parcel.rotation.y=.22;
  const kraft=material(0xb89869,.97,{map:mats.cream.map});
  box(parcel,.36,.168,.263,kraft,v(0,.083,0),.012);
  box(parcel,.038,.17,.266,mats.red,v(0,.084,0),.001);
  box(parcel,.362,.171,.034,mats.red,v(0,.084,0),.001);
  const ribbon=material(0x8b2d31,.59,{side:T.DoubleSide});
  for(const sign of [-1,1]){
   mesh(parcel,clothGeometry(1,1,(u,t)=>[
    sign*.108*Math.sin(t*Math.PI),.170+.047*Math.sin(t*Math.PI),
    (u-.5)*.029+.017*Math.sin(t*Math.PI*2)
   ]),ribbon);
  }
  const roomObstacles=[
   {x:left,z:(back+front)/2,w:wall,d:front-back},
   {x:(left+doorLeft)/2,z:front,w:doorLeft-left,d:wall},
   {x:(doorRight+right)/2,z:front,w:right-doorRight,d:wall},
   {x:doorRight-.04+leafWidth/2,z:front-.146,w:leafWidth,d:.11},
   bed,nightstand
  ];
  return {gramophoneGroup,platter,toneArm,envelopeGroup,photos,roomObstacles};
 }
 function gramophoneHorn(parent,C){
  const {v,mesh,material,mats}=C;
  const path=new T.CatmullRomCurve3([v(.42,.14,-.27),v(.49,.42,-.27),v(.64,.61,-.18),v(.80,.78,.04),v(.89,.92,.26)]);
  const rings=24,segments=40,frames=path.computeFrenetFrames(rings,false);
  const positions=[],uv=[],indices=[];
  for(let i=0;i<=rings;i++){
   const t=i/rings,center=path.getPointAt(t),radius=.032+.29*t**3.1;
   for(let j=0;j<=segments;j++){
    const angle=j/segments*Math.PI*2;
    const flare=radius*(1+.064*t**3*Math.cos(angle*8));
    const p=center.clone().addScaledVector(frames.normals[i],flare*Math.cos(angle)).addScaledVector(frames.binormals[i],flare*Math.sin(angle));
    positions.push(p.x,p.y,p.z);uv.push(j/segments,t);
    if(i<rings&&j<segments){const k=i*(segments+1)+j;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);}
   }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  mesh(parent,geometry,material(0xb18a4c,.39,{metalness:.69,side:T.DoubleSide,envMap:mats.gold.envMap}));
  const lip=[];
  for(let i=rings*(segments+1);i<positions.length/3;i++)lip.push(v(...positions.slice(i*3,i*3+3)));
  C.tube(parent,lip,.014,mats.gold,segments);
 }
 return{buildRooms,stocking,lantern,firWreath,logBasket};
})();
