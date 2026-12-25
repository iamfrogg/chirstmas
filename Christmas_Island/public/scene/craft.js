/* Shared handcrafted geometry and materials for the forest chalet. */
window.WinterCraft = function(T,quality='high') {
 const low=quality==='low';let seed=1142026;
 const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
 const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 function group(parent,name,pos){const g=new T.Group();g.name=name;if(pos)g.position.copy(pos);parent.add(g);return g;}
 function mesh(parent,geometry,material,pos){const m=new T.Mesh(geometry,material);if(pos)m.position.copy(pos);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 function box(parent,w,h,d,material,pos,bevel=.035){
  if(!bevel)return mesh(parent,new T.BoxGeometry(w,h,d),material,pos);
  const r=Math.min(bevel,w/3,h/3,d/3),s=new T.Shape();s.moveTo(-w/2+r,-h/2+r);s.lineTo(w/2-r,-h/2+r);s.lineTo(w/2-r,h/2-r);s.lineTo(-w/2+r,h/2-r);s.closePath();
  const geo=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSegments:low?1:2,steps:1,bevelSize:r,bevelThickness:r});geo.translate(0,0,-d/2+r);
  if(material===mats.wood||material===mats.darkWood){const p=geo.attributes.position,uv=geo.attributes.uv,axis=w>=h&&w>=d?0:h>=d?1:2,other=axis===0?(h>=d?1:2):axis===1?(w>=d?0:2):(w>=h?0:1),dims=[w,h,d];for(let i=0;i<p.count;i++){const xyz=[p.getX(i),p.getY(i),p.getZ(i)];uv.setXY(i,xyz[other]/Math.max(.15,dims[other])*.65,xyz[axis]/2.8);}uv.needsUpdate=true;}
  return mesh(parent,geo,material,pos);
 }
 function sphere(parent,r,material,pos,scale){const m=mesh(parent,new T.SphereGeometry(r,low?12:20,low?8:14),material,pos);if(scale)m.scale.copy(scale);return m;}
 function tube(parent,points,r,material,segments=20){return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,low?8:12,false),material);}
 function beam(parent,a,b,r,material,r2=r){const delta=b.clone().sub(a),m=mesh(parent,new T.CylinderGeometry(r2,r,delta.length(),low?8:12),material,a.clone().add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize());return m;}
 function lathe(parent,profile,material,pos){return mesh(parent,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),low?16:28),material,pos);}
 function surface(kind){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
  ctx.fillStyle=kind==='wood'?'#80502c':kind==='cloth'?'#c1a280':'#dce6ee';ctx.fillRect(0,0,512,512);
  if(kind==='wood'){for(let i=0;i<1600;i++){const x=random()*512,y=random()*512;ctx.strokeStyle=i%3?'rgba(29,12,5,.17)':'rgba(222,175,97,.15)';ctx.lineWidth=.3+random()*1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+random()*6,y+40,x-3,y+80,x+random()*5,y+170);ctx.stroke();}for(let i=0;i<10;i++){const x=random()*512,y=random()*512;for(let r=3;r<22;r+=3){ctx.strokeStyle='rgba(34,13,5,.18)';ctx.beginPath();ctx.ellipse(x,y,r*.3,r,0,0,Math.PI*2);ctx.stroke();}}}
  else for(let i=0;i<8500;i++){ctx.fillStyle=i%2?'rgba(30,40,55,.07)':'rgba(255,255,255,.18)';const size=kind==='cloth'?1:2;ctx.fillRect(random()*512,random()*512,size,kind==='cloth'?8:size);}
  const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.encoding=T.sRGBEncoding;return tex;
 }
 const woodTex=window.WinterDetail?.textures.wood||surface('wood'),clothTex=surface('cloth'),snowTex=surface('snow');
 const material=(color,roughness=.8,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
 const mats={wood:material(0xffffff,.78,{map:woodTex,bumpMap:woodTex,bumpScale:.035}),darkWood:material(0x86705e,.83,{map:woodTex,bumpMap:woodTex,bumpScale:.04}),snow:material(0xe9f2ff,.95,{map:snowTex,bumpMap:snowTex,bumpScale:.025}),stone:material(0x666467,.98,{bumpMap:snowTex,bumpScale:.1}),iron:material(0x151d22,.34,{metalness:.84}),gold:material(0xbfa36a,.27,{metalness:.8}),red:material(0x8c202a,.8,{map:clothTex}),cream:material(0xf0e1c6,.94,{map:clothTex}),pine:material(0x153b2d,.93,{side:T.DoubleSide}),bark:material(0x332822,.95,{map:woodTex})};
 const glow=new T.MeshBasicMaterial({color:0xffe1a5});
 const c=document.createElement('canvas');c.width=c.height=64;const cx=c.getContext('2d'),grad=cx.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(255,242,208,1)');grad.addColorStop(.12,'rgba(255,221,153,.7)');grad.addColorStop(1,'rgba(255,190,94,0)');cx.fillStyle=grad;cx.fillRect(0,0,64,64);const glowMap=new T.CanvasTexture(c);
 const haloMaterial=new T.SpriteMaterial({map:glowMap,color:0xffd299,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 function halo(parent,pos,size=.5){const s=new T.Sprite(haloMaterial);s.position.copy(pos);s.scale.setScalar(size);parent.add(s);return s;}
 function bulbs(parent,points,r=.035,mat=glow){const m=new T.InstancedMesh(new T.SphereGeometry(r,5,4),mat,points.length),d=new T.Object3D();points.forEach((p,i)=>{d.position.copy(p);d.updateMatrix();m.setMatrixAt(i,d.matrix);});parent.add(m);return m;}
 function lightString(parent,points,size=.11,color=0xffd18a){
  const coords=new Float32Array(points.length*3);
  points.forEach((p,i)=>p.toArray(coords,i*3));
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(coords,3));
  const mat=new T.PointsMaterial({color,map:glowMap,size,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const strand=new T.Points(geometry,mat);
  strand.name='Warm strand lights';
  parent.add(strand);
  return strand;
 }
 function bow(parent,pos,size=.4){const g=group(parent,'Red velvet bow',pos);for(const side of [-1,1]){const s=new T.Shape();s.moveTo(0,0);s.bezierCurveTo(side*size*.8,size*.7,side*size*1.2,size*.55,side*size,size*.05);s.bezierCurveTo(side*size*.8,-size*.45,side*size*.3,-size*.1,0,0);const loop=mesh(g,new T.ExtrudeGeometry(s,{depth:.045,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1,steps:1}),mats.red);tube(g,[v(side*.06,-.04,.04),v(side*.22,-size*.65,.05),v(side*.34,-size*1.2,.12)],size*.14,mats.red,12);}sphere(g,size*.2,mats.red,v(0,0,.07));return g;}
 function garland(parent,points,r=.14){
  const path=new T.CatmullRomCurve3(points),g=group(parent,'Layered fir garland');tube(g,points,.012,mats.bark,Math.max(80,points.length*3));
  const n=Math.ceil(path.getLength()*15),geo=WinterDetail.branchGeometry(.46,.22),foliage=WinterDetail.foliageMaterial(),needles=new T.InstancedMesh(geo,foliage,n*2),d=new T.Object3D();
  for(let i=0;i<n;i++){const p=path.getPointAt(i/n),tangent=path.getTangentAt(i/n);for(let side=0;side<2;side++){d.position.copy(p);d.rotation.set(Math.PI/2+(random()-.5)*.35,0,Math.atan2(tangent.y,tangent.x)+(side?1:-1)*.7);d.scale.setScalar(.7+random()*.4);d.updateMatrix();needles.setMatrixAt(i*2+side,d.matrix);}if(i%19===0){const berry=sphere(g,.042,mats.red,p.clone().add(v(0,0,r+.06)));}}
  g.add(needles);
  const bulbPositions=path.getSpacedPoints(Math.max(1,Math.ceil(path.getLength()*10)));
  lightString(g,bulbPositions.map(p=>p.add(v(0,0,r+.05))),.13);
  return g;
 }
 function wreath(parent,pos,r=.65){const g=group(parent,'Fir wreath',pos),pts=[];for(let i=0;i<=48;i++){let a=i/48*Math.PI*2;pts.push(v(Math.cos(a)*r,Math.sin(a)*r,0));}garland(g,pts,.12);bow(g,v(0,-r,.14),r*.45);return g;}
 function gift(parent,pos,size=.6,color=0x8d2932){const g=group(parent,'Wrapped present',pos),mat=material(color,.6),h=size*.72;box(g,size,h,size*.8,mat,v(0,h/2,0),.025);const lid=group(g,'Gift lid',v(0,h,0));box(lid,size+.04,.09,size*.8+.04,mat,v(),.02);box(g,size*.1,h+.02,size*.81,mats.gold,v(0,h/2,0),0);box(g,size*1.01,h+.02,size*.09,mats.gold,v(0,h/2,0),0);const ribbon=bow(lid,v(0,.08,0),size*.24);ribbon.rotation.x=-Math.PI/2;g.userData.lidGroup=lid;g.userData.baseH=h;return g;}
 return {low,random,v,group,mesh,box,sphere,tube,beam,lathe,material,mats,glow,glowMap,halo,bulbs,lightString,bow,garland,wreath,gift};
};
