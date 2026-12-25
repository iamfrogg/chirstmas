/* Asset-driven surface detail; compatible with Three.js r128. */
window.WinterDetail=(()=>{
 const T=THREE,textures={};let loading;
 function loadAssets(){
  if(loading)return loading;
  loading=Promise.all([['fir','/images/fir-bough.png'],['wood','/images/oak-color.png']].map(([key,url])=>new Promise((resolve,reject)=>{
   new T.TextureLoader().load(url,texture=>{texture.encoding=T.sRGBEncoding;texture.anisotropy=4;if(key==='wood'){texture.wrapS=texture.wrapT=T.RepeatWrapping;}textures[key]=texture;resolve(texture);},undefined,()=>reject(new Error('Thiếu texture '+url)));
  })));
  return loading;
 }
 function snowCoat(source,coverage=.65,bothSides=false){
  const mat=source.clone(),previous=source.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
   previous.call(mat,shader);
   shader.vertexShader='varying vec3 vSnowSurface; varying float vSnowSlope;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <defaultnormal_vertex>',[
    '#include <defaultnormal_vertex>',
    'vec3 snowUp = normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz);',
    'vSnowSlope = dot(normalize(transformedNormal), snowUp);'
   ].join('\n'));
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSnowSurface=position;');
   shader.fragmentShader='varying vec3 vSnowSurface; varying float vSnowSlope;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',[
    '#include <color_fragment>',
    'vec3 grain = vSnowSurface * 19.0;',
    'float drift = sin(grain.x+grain.z*1.6)*sin(grain.y*.81-grain.z)*.15;',
    'float fleck = sin(grain.x*4.1+grain.y*3.9)*sin(grain.z*3.3-grain.y*2.2);',
    'float slope = '+(bothSides?'abs(vSnowSlope)':'vSnowSlope')+';',
    'float snow = smoothstep('+(1-coverage).toFixed(2)+','+(1.21-coverage).toFixed(2)+',slope+drift+fleck*.028);',
    'diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.84,.92,1.0)*(.92+.045*fleck),snow*.97);'
   ].join('\n'));
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - snow * .91;');
  };
  mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'snow-coat-'+coverage+'-'+bothSides;
  return mat;
 }
 function foliageMaterial(coverage=0){
  const mat=new T.MeshStandardMaterial({color:0xffffff,map:textures.fir||null,alphaTest:.48,roughness:.92,side:T.DoubleSide});
  if(!coverage)return mat;
  const snowy=snowCoat(mat,coverage,true);
  mat.dispose();
  return snowy;
 }
 function branchGeometry(length=1,width=.4,nx=3){const p=[],uv=[],idx=[],ny=1;for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){const u=i/nx,w=(j/ny-.5)*width;p.push(u*length,Math.sin(u*Math.PI)*.035+Math.abs(w)*.12-u*u*.045,w);uv.push(u,1-j/ny);if(i<nx&&j<ny){const a=i*(ny+1)+j;idx.push(a,a+1,a+ny+1,a+1,a+ny+2,a+ny+1);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
 function mergeGeometry(list){const p=[],n=[],uv=[];for(const [source,matrix]of list){const g=source.index?source.toNonIndexed():source.clone();g.applyMatrix4(matrix);for(const x of g.attributes.position.array)p.push(x);for(const x of g.attributes.normal.array)n.push(x);for(const x of g.attributes.uv.array)uv.push(x);g.dispose();}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();return g;}
 function firGeometry(branchSegments=3){const cards=[],card=branchGeometry(1,.47,branchSegments),dummy=new T.Object3D();for(let layer=0;layer<15;layer++){const y=.1+layer*.057,r=(1-y)*.3;for(let j=0;j<9;j++)for(let cross=0;cross<2;cross++){dummy.position.set(0,y,0);dummy.rotation.set(cross?Math.PI*.42:0,j/9*Math.PI*2+layer*2.39,Math.sin(j*4+layer)*.08,'YXZ');dummy.scale.setScalar(r*(.85+Math.sin(j*14+layer)*.1));dummy.updateMatrix();cards.push([card,dummy.matrix.clone()]);}}const geometry=mergeGeometry(cards);card.dispose();return geometry;}
 // Continuous snow mantle: a swept cross-section, never a chain of balls.
 function snowBand(points,width,depth){const curve=new T.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(120,false),p=[],uv=[],idx=[],radial=12;for(let i=0;i<=120;i++){const u=i/120,c=curve.getPointAt(u);for(let j=0;j<=radial;j++){const a=j/radial*Math.PI*2,noise=1+.08*Math.sin(i*.7+j*1.8)+.04*Math.cos(i*.19-j);const q=c.clone().addScaledVector(frames.normals[i],Math.cos(a)*width*noise).addScaledVector(frames.binormals[i],Math.sin(a)*depth*noise);p.push(q.x,q.y,q.z);uv.push(u*8,j/radial);if(i<120&&j<radial){const k=i*(radial+1)+j;idx.push(k,k+1,k+radial+1,k+1,k+radial+2,k+radial+1);}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
 function snowmanGeometry(lean=0){const profile=[new T.Vector2(.08,0),new T.Vector2(.48,.09),new T.Vector2(.65,.4),new T.Vector2(.6,.7),new T.Vector2(.38,.91),new T.Vector2(.46,1.18),new T.Vector2(.38,1.48),new T.Vector2(.23,1.62),new T.Vector2(.33,1.8),new T.Vector2(.3,2.03),new T.Vector2(.16,2.17),new T.Vector2(0,2.2)];const curve=new T.SplineCurve(profile),g=new T.LatheGeometry(curve.getPoints(80),48),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const ripple=1+.012*Math.sin(x*24+y*17+z*12)+.008*Math.cos(y*27-z*19);p.setXYZ(i,x*ripple+lean*y*.65,y,z*ripple);}g.computeVertexNormals();return g;}
 function cushionGeometry(w,h,d){const p=[],uv=[],idx=[],nu=48,nv=24,sp=(x,p)=>Math.sign(x)*Math.abs(x)**p;for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){const a=-Math.PI/2+i/nv*Math.PI,b=j/nu*Math.PI*2,x=sp(Math.cos(a),.42)*sp(Math.cos(b),.35),z=sp(Math.cos(a),.42)*sp(Math.sin(b),.35),y=sp(Math.sin(a),.42);const dent=1-.025*Math.cos(b*4)*Math.cos(a)**4;p.push(x*w/2*dent,y*h/2,z*d/2*dent);uv.push(j/nu*2,i/nv);if(i<nv&&j<nu){const k=i*(nu+1)+j;idx.push(k,k+nu+1,k+1,k+1,k+nu+1,k+nu+2);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
 let sculptureMaterial;
 function lightMaterial(){if(sculptureMaterial)return sculptureMaterial;const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,128,128);ctx.strokeStyle='#fff';ctx.lineWidth=2.3;for(let i=-128;i<256;i+=18){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+128,128);ctx.stroke();ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i-128,128);ctx.stroke();}const alpha=new T.CanvasTexture(c);alpha.wrapS=alpha.wrapT=T.RepeatWrapping;alpha.repeat.set(2,3);sculptureMaterial=new T.MeshStandardMaterial({color:0xffefd0,emissive:0xffc578,emissiveIntensity:.95,roughness:.44,metalness:.22,alphaMap:alpha,alphaTest:.32,side:T.DoubleSide});return sculptureMaterial;}
 function dressLightSculpture(object,C){const mat=lightMaterial(),points=[],worldInverse=new T.Matrix4();object.updateMatrixWorld(true);worldInverse.copy(object.matrixWorld).invert();object.traverse(o=>{if(o.isLight)o.visible=false;if(o.isSprite&&!o.parent?.name.includes('Rudolph'))o.visible=false;if(!o.isMesh||o.name==='Rudolph red nose')return;o.material=mat;o.castShadow=false;const g=o.geometry,p=g.attributes.position,ind=g.index;if(!p)return;const local=new T.Matrix4().multiplyMatrices(worldInverse,o.matrixWorld),count=Math.floor((ind?ind.count:p.count)/3),step=Math.max(4,Math.floor(count/22));for(let j=0;j<count;j+=step){const at=k=>new T.Vector3().fromBufferAttribute(p,ind?ind.getX(j*3+k):j*3+k);const a=at(0),b=at(1),c=at(2);points.push(a.add(b).add(c).multiplyScalar(1/3).applyMatrix4(local));}});const positions=[],stride=Math.max(1,Math.ceil(points.length/2400));for(let i=0;i<points.length;i+=stride)positions.push(points[i].x,points[i].y,points[i].z);const lightsGeo=new T.BufferGeometry();lightsGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));object.add(new T.Points(lightsGeo,new T.PointsMaterial({color:0xffe2a4,map:C.glowMap,size:.045,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})));object.userData.lightSculpture=true;return object;}
 function groundObject(object,y=0){object.updateMatrixWorld(true);const box=new T.Box3().setFromObject(object);object.position.y+=y-box.min.y;object.updateMatrixWorld(true);return box;}
 function flameMaterial(){return new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`varying vec2 vUv;uniform float time;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=vUv;float n=noise(vec2(p.x*7.,p.y*5.-time*2.3))*.6+noise(vec2(p.x*17.,p.y*11.-time*4.))* .25;float x=(p.x-.5)+sin(p.y*8.-time*3.)*.04*p.y;float envelope=(1.-p.y)*.43-abs(x);float shape=envelope-(n-.35)*.2;float a=smoothstep(-.05,.07,shape)*smoothstep(0.,.13,p.y)*(1.-smoothstep(.66,1.,p.y+n*.18));vec3 color=mix(vec3(1.,.13,.015),vec3(1.,.72,.16),clamp(shape*5.+(1.-p.y)*.3,0.,1.));color=mix(color,vec3(1.,.94,.69),smoothstep(.16,.32,shape)*(1.-p.y));gl_FragColor=vec4(color,a*.9);}`,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});}
 return{textures,loadAssets,foliageMaterial,snowCoat,branchGeometry,firGeometry,mergeGeometry,snowBand,snowmanGeometry,cushionGeometry,lightMaterial,dressLightSculpture,groundObject,flameMaterial};
})();
