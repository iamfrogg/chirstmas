/* Mirrored wrought-iron botanical panels: tapered forged bands, embossed leaves and folded ribbon. */
window.WinterGate=function(C,scene){
 const T=THREE,{v,group,mesh,box,beam,tube,lathe,garland,mats}=C;
 const gate=group(scene,'European botanical iron gate',v(0,0,66)),leaves=[];
 // Small irregular dents catch reflected light on the forged metal.
 const canvas=document.createElement('canvas'),size=128;
 canvas.width=canvas.height=size;
 const context=canvas.getContext('2d'),grains=context.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size*Math.PI*2,t=y/size*Math.PI*2;
  const dents=Math.sin(12*u+Math.sin(7*t))*Math.cos(11*t+Math.sin(5*u));
  const fine=Math.sin(39*u+37*t)*Math.cos(47*t-19*u);
  const i=(y*size+x)*4,value=157+64*dents+14*fine;
  grains.data[i]=grains.data[i+1]=grains.data[i+2]=value;grains.data[i+3]=255;
 }
 context.putImageData(grains,0,0);
 const hammered=new T.CanvasTexture(canvas);
 hammered.wrapS=hammered.wrapT=T.RepeatWrapping;
 hammered.repeat.set(1.35,1.35);
 const iron=mats.iron.clone(),gold=mats.gold.clone(),edge=mats.iron.clone();
 iron.color.setHex(0x20282e);iron.roughness=.59;iron.metalness=.68;iron.envMapIntensity=.28;
 iron.bumpMap=hammered;iron.bumpScale=.0042;
 edge.color.setHex(0x424944);edge.roughness=.48;edge.metalness=.71;edge.envMapIntensity=.34;
 edge.bumpMap=hammered;edge.bumpScale=.0032;
 gold.color.setHex(0xa06a31);gold.roughness=.52;gold.metalness=.62;gold.envMapIntensity=.28;
 gold.bumpMap=hammered;gold.bumpScale=.0048;
 const curve=points=>new T.CatmullRomCurve3(points.map(p=>v(...p)),false,'centripetal');
 // Flat forged stock with bevelled edges and taper, not circular-wire spirals.
 function band(parent,points,width=.035,mat=iron,{taper=true,depth=.042,z=.036}={}){
  const line=curve(points),path=new T.Shape(),a=[],b=[],steps=Math.max(12,Math.ceil(line.getLength()*24));
  for(let i=0;i<=steps;i++){const t=i/steps,p=line.getPoint(t),d=line.getTangent(t),w=width*(taper?.44+.56*Math.sin(Math.PI*t):1);a.push([p.x-d.y*w,p.y+d.x*w]);b.push([p.x+d.y*w,p.y-d.x*w]);}
  [...a,...b.reverse()].forEach((p,i)=>i?path.lineTo(...p):path.moveTo(...p));path.closePath();
  const m=mesh(parent,new T.ExtrudeGeometry(path,{depth,bevelEnabled:true,bevelSize:Math.min(.011,width*.22),bevelThickness:.008,bevelSegments:2,steps:1}),mat,v(0,0,z));m.name='Tapered forged botanical band';return m;
 }
 function leaf(parent,x,y,angle,size=.19){
  const g=group(parent,'Embossed acanthus leaf',v(x,y,.066));g.rotation.z=angle;
  const pos=[],uv=[],idx=[],rows=16,cols=8;
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const u=i/rows,t=j/cols*2-1,w=Math.pow(Math.sin(u*Math.PI),.8)*size*.43*(1+.24*Math.sin(u*6*Math.PI));pos.push(t*w,u*size,.055*Math.sin(u*Math.PI)*(1-t*t)+.013*Math.sin(u*6*Math.PI)*t*t);uv.push(j/cols,u);if(i<rows&&j<cols){const a=i*(cols+1)+j;idx.push(a,a+1,a+cols+1,a+1,a+cols+2,a+cols+1);}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();gold.side=T.DoubleSide;mesh(g,geo,gold);
  tube(g,[v(0,.01,.002),v(0,size*.48,.048),v(0,size,.002)],.004,iron,12);return g;
 }
 const surround=group(gate,'Left decorated surround');
 lathe(surround,[[.2,0],[.24,.1],[.22,.16],[.14,.25],[.115,4.36],[.16,4.46]],iron,v(-2.5,0,0));
 const halfArch=[];for(let i=0;i<=32;i++){const a=Math.PI-i/32*Math.PI/2;halfArch.push(v(Math.cos(a)*2.5,4.3+Math.sin(a)*1.65,0));}
 tube(surround,halfArch,.085,iron,64);tube(surround,halfArch.map(p=>p.clone().add(v(0,.1,.005))),.018,gold,64);
 // The vertical includes its own intermediate control points; no long Catmull overshoot on the right.
 garland(surround,[v(-2.57,.12,.16),v(-2.57,1.5,.16),v(-2.57,3,.16),v(-2.55,4.22,.16),...halfArch.slice(1).map(p=>p.clone().add(v(0,.10,.18)))],.15);
 garland(surround,[v(-2.32,4.64,.2),v(-1.95,4.4,.2),v(-1.3,4.24,.2),v(-.65,4.4,.2),v(0,4.62,.2)],.12);
 const rightSurround=surround.clone(true);rightSurround.name='Right decorated surround (exact mirror)';rightSurround.scale.x=-1;gate.add(rightSurround);
 const left=group(gate,'Left botanical gate leaf',v(-2.34,0,0));
 const profile={taper:false,depth:.085,z:-.045};
 for(const x of [.035,2.30]){
  band(left,[[x,.19,0],[x,2.14,0],[x,4.12,0]],.062,iron,profile);
  band(left,[[x+.022,.28,0],[x+.022,2.11,0],[x+.022,4.09,0]],.012,edge,{depth:.017,z:.052,taper:false});
 }
 // Rising top rail and a broad kick rail give the leaf a continuous frame.
 band(left,[[.035,3.91,0],[.48,3.79,0],[1.07,3.83,0],[1.72,4.04,0],[2.30,4.16,0]],.057,iron,profile);
 band(left,[[.055,3.91,0],[.48,3.79,0],[1.07,3.83,0],[1.72,4.04,0],[2.30,4.16,0]],.014,gold,{depth:.02,z:.057,taper:false});
 for(const y of [.20,.39,1.02]){
  band(left,[[.037,y,0],[1.16,y,0],[2.30,y,0]],y===1.02?.066:.052,iron,profile);
 }
 for(const [index,x] of [.25,.59,.94,1.29,1.65,2.01].entries()){
  const top=[3.99,3.93,4.01,4.12,4.23,4.34][index];
  const lean=index%2===0?-.072:.072;
  band(left,[[x,.40,0],[x+lean*.6,1.25,0],[x-lean,2.05,0],[x+lean,2.83,0],[x,top,0]],.025,iron,{depth:.053,z:-.037});
  const tip=new T.Shape();
  tip.moveTo(x-.042,top-.045);tip.quadraticCurveTo(x-.075,top+.035,x,top+.23);
  tip.quadraticCurveTo(x+.075,top+.035,x+.042,top-.045);tip.closePath();
  mesh(left,new T.ExtrudeGeometry(tip,{depth:.052,bevelEnabled:true,bevelSize:.009,bevelThickness:.007,bevelSegments:2,steps:1}),index%2===0?gold:edge,v(0,0,-.026));
 }
 function rivet(x,y,z=.064){
  const head=mesh(left,new T.SphereGeometry(.031,8,6),gold,v(x,y,z));
  head.scale.z=.41;
 }
 for(const x of [.09,2.25])for(const y of [.20,.42,1.02,3.98])rivet(x,y);
 // A single stem branches into curved leaves, leaving open space around the foliage.
 band(left,[[1.19,1.04,0],[1.26,1.60,0],[1.10,2.19,0],[1.26,2.85,0],[1.21,3.49,0],[1.37,3.94,0]],.050,iron,{depth:.050,z:.053});
 band(left,[[1.215,1.24,0],[1.25,1.66,0],[1.12,2.18,0],[1.25,2.81,0],[1.21,3.37,0]],.014,gold,{depth:.02,z:.106});
 const branches=[
  {points:[[1.22,1.46,0],[.99,1.65,0],[.57,1.66,0],[.31,1.89,0],[.36,2.28,0],[.56,2.38,0]],leaves:[[.34,1.90,1.02,.31],[.51,2.32,-.64,.36],[.81,1.66,2.14,.24]]},
  {points:[[1.18,1.98,0],[1.45,1.85,0],[1.84,1.92,0],[2.03,2.29,0],[1.90,2.59,0],[1.66,2.65,0]],leaves:[[1.91,2.09,-.92,.32],[1.76,2.61,.63,.32],[1.53,1.86,-1.80,.26]]},
  {points:[[1.17,2.47,0],[.93,2.72,0],[.55,2.86,0],[.47,3.15,0],[.65,3.45,0],[.91,3.48,0]],leaves:[[.47,3.06,1.05,.29],[.78,3.47,-.61,.30]]},
  {points:[[1.23,2.93,0],[1.53,3.06,0],[1.85,3.29,0],[1.90,3.64,0],[1.69,3.80,0]],leaves:[[1.83,3.35,-.82,.34],[1.78,3.73,.40,.31]]}
 ];
 for(const {points,leaves:details} of branches){
  band(left,points,.042,iron,{depth:.050,z:.045});
  for(const [x,y,angle,size] of details)leaf(left,x,y,angle,size);
 }
 leaf(left,1.33,3.78,-.36,.30);
 for(const side of [-1,1]){
  const x=t=>1.17+side*t;
  band(left,[[x(1.00),.44,0],[x(.64),.65,0],[x(.34),.66,0],[1.17,1.01,0]],.037,edge,{depth:.045,z:.047});
  band(left,[[x(.72),1.00,0],[x(.56),.81,0],[x(.23),.58,0],[1.17,.45,0]],.025,iron,{depth:.042,z:.058});
  leaf(left,x(.51),.67,-side*1.03,.21);
 }
 rivet(1.17,.72,.105);rivet(1.19,1.09,.103);
 const handle=group(left,'Hand-forged pull',v(2.16,2.00,.125));
 for(const y of [.005,.35]){
  const plate=mesh(handle,new T.SphereGeometry(.066,10,8),iron,v(0,y,.015));
  plate.scale.set(.73,1.12,.23);
 }
 band(handle,[[0,0,0],[-.087,.08,0],[-.092,.24,0],[0,.35,0]],.025,gold,{depth:.032,z:.043,taper:false});
 const right=left.clone(true);right.name='Right botanical gate leaf (exact mirror)';right.position.x=2.34;right.scale.x=-1;gate.add(right);leaves.push({group:left,side:-1},{group:right,side:1});
 // Crimson ribbon is a curved, folded sheet with a broad face and fishtail ends.
 const ribbonMat=mats.red.clone();ribbonMat.side=T.DoubleSide;ribbonMat.roughness=.7;
 const bow=group(gate,'Folded velvet crest ribbon',v(0,5.85,.35));
 function ribbon(points,width,tail=false){
  const c=curve(points),pos=[],uv=[],idx=[],nx=8,ny=48;
  for(let i=0;i<=ny;i++){const t=i/ny,p=c.getPoint(t),d=c.getTangent(t),normal=v(-d.y,d.x,0).normalize();for(let j=0;j<=nx;j++){const u=j/nx*2-1,q=p.clone().addScaledVector(normal,u*width*(.8+.2*Math.sin(t*Math.PI)));q.z+=Math.cos(u*Math.PI*.5)*.04*Math.sin(t*Math.PI*3);if(tail&&i===ny)q.y+=.12*(1-Math.abs(u));pos.push(q.x,q.y,q.z);uv.push(j/nx,t*2);if(i<ny&&j<nx){const a=i*(nx+1)+j;idx.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);}}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();mesh(bow,geo,ribbonMat);
 }
 for(const side of [-1,1]){ribbon([[0,0,.03],[side*.3,.2,.1],[side*.64,.24,0],[side*.61,-.04,-.06],[side*.26,-.06,.12],[0,0,.03]],.13);ribbon([[side*.04,-.06,0],[side*.14,-.29,.06],[side*.26,-.52,.02],[side*.39,-.79,.12]],.13,true);}
 ribbon([[-.09,-.13,.14],[-.04,0,.2],[.09,.13,.13]],.1);
 gate.scale.setScalar(.68);
 const gateLight=new T.PointLight(0xffd69b,2.5,13,2);gateLight.position.set(0,2.4,68.5);scene.add(gateLight);
 return {gate,leaves,gateLight};
};
