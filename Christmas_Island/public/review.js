/* Explicit visual review fixtures, available only with ?review=gate (never in the normal UI). */
window.attachChristmasReview=function(engine){
 const key=new URLSearchParams(location.search).get('review');if(!key)return;
 const views={gate:{label:'Cổng'},walk:{label:'Lối vào',position:[0,1.72,48],target:[0,3.6,27]},garden:{label:'9 tuần lộc',position:[-3,2.8,56],target:[6.3,1.5,53]},deer:{label:'Cận tuần lộc',position:[3.2,1.5,53],target:[6.3,1.1,53.5]},sleigh:{label:'Xe & Noel',position:[3.9,1.6,48.7],target:[6.3,1.05,46.5]},paths:{label:'Hai nhánh đường',position:[0,13,40],target:[0,0,22]},house:{label:'Mặt tiền',position:[-7.1,2.03,16.8],target:[-.28,3.36,7.2]},inside:{label:'Nội thất',position:[.31,1.78,8.58],target:[-1.56,1.36,2.24]},breakfast:{label:'Góc ăn',position:[-.38,1.73,7.18],target:[-3.23,1.35,8.32]},bedroom:{label:'Phòng ngủ',position:[1.98,1.67,4.69],target:[3.04,1.15,1.77]},hearth:{label:'Lò sưởi',position:[-.11,1.69,5.68],target:[-1.48,1.37,1.73]},seating:{label:'Ghế & thư',position:[-1.54,1.71,4.65],target:[-3.10,.93,3.22]}};
 function show(name){const view=views[name];if(!view)return;engine.reviewLocked=true;engine.keys.clear();engine.openedAt=null;engine.exploredZ=0;engine.landscape.setRevealed(true);document.getElementById('arrival').hidden=true;document.getElementById('landing').hidden=true;document.getElementById('landing-backdrop').hidden=true;document.getElementById('hud').hidden=true;document.getElementById('masthead').hidden=true;
  if(name==='gate'){engine.mode='gateway';engine.gateView=engine.gateFraming();engine.camera.position.copy(engine.gateView.position);engine.camera.lookAt(engine.gateView.target);}else{engine.mode='explore';engine.camera.position.set(...view.position);
   const aspect=innerWidth/innerHeight;
   if(name==='house'&&aspect<1){
    const setback=Math.min(.92,Math.max(0,.86/aspect-1));
    engine.camera.position.lerp(new THREE.Vector3(...view.target),-setback);
   }
   engine.camera.lookAt(...view.target);}
  engine.camera.updateMatrixWorld(true);engine.landscape.update(.016,0,engine.mode,engine.camera);document.body.dataset.review=name;
 }
 const nav=document.createElement('nav');nav.setAttribute('aria-label','Góc xem kiểm chứng');nav.style='position:fixed;bottom:10px;left:50%;transform:translateX(-50%);max-width:96vw;overflow-x:auto;display:flex;gap:5px;z-index:80;padding:7px;background:#07111de6;border:1px solid #ffffff44;border-radius:6px;';
 const play=document.createElement('button');play.textContent='Chơi từ đây';play.style='white-space:nowrap;padding:8px;background:#8a292c;border:0;border-radius:3px;';play.onclick=()=>{engine.reviewLocked=false;engine.pitch=engine.camera.rotation.x;engine.yaw=engine.camera.rotation.y;engine.setModal(false);document.getElementById('hud').hidden=false;engine.openedAt=engine.time;engine.onEvent('mode',engine.mode);nav.remove();diagnostics.remove();engine.qaOutput=null;history.replaceState(null,'',location.pathname);};nav.append(play);
 const diagnostics=document.createElement('output');diagnostics.style='position:fixed;top:8px;left:8px;z-index:90;padding:6px;background:#000b;color:#ddd;font:11px monospace;max-width:90vw;';diagnostics.setAttribute('aria-label','Thông số kiểm chứng');document.body.append(diagnostics);engine.qaOutput=diagnostics;
 for(const [name,view]of Object.entries(views)){const b=document.createElement('button');b.textContent=view.label;b.style='font:11px system-ui;padding:8px;background:#192c3a;border:1px solid #ffffff33;border-radius:3px;white-space:nowrap';b.onclick=()=>show(name);nav.append(b);}document.body.append(nav);show(views[key]?key:'gate');
};
