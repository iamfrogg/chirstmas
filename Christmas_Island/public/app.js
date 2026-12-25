(() => {
 'use strict';
 const $=id=>document.getElementById(id),photos=[];let engine=null,created=null,card=null,tracks=[],selected=-1,needle=false,photoBusy=0;
 const music=new Audio();music.preload='metadata';music.loop=true;
 const journeyMusic=$('journey-music');
 if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))journeyMusic.src='/audio/arrival-theme.mp3';
 const effects=new Map();let muted=localStorage.getItem('christmas-mute')==='yes',volume=.65,inside=false;
 const demo={sender:'Một người thương bạn',recipient:'Bạn',letter:'Giữa những ngày bận rộn, mong bạn tìm được một nơi để thở thật chậm.\n\nCó ánh lửa ấm, có tuyết rơi ngoài cửa sổ, và có những điều tốt lành đang chờ ở phía trước.\n\nChúc bạn một mùa Giáng sinh bình yên. Mong mọi nẻo đường bạn đi đều dẫn về nơi có người đợi.',photos:[]};
 function toast(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('visible'),4500);}
 function openDialog(id){engine?.setModal(true);$(id).showModal();}
 function closeDialog(dialog){dialog.close();engine?.setModal(false);}
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDialog(b.closest('dialog')));
 document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('close',()=>engine?.setModal(false));d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(d);}});});
 async function api(url,options){const res=await fetch(url,options);let data;try{data=await res.json();}catch{throw new Error('Chưa kết nối được máy chủ. Hãy chạy web bằng lệnh trong README.');}if(!res.ok)throw new Error(data.error||'Không thể kết nối. Vui lòng thử lại.');return data;}
 async function compress(file){
  if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw new Error('Hãy chọn ảnh JPG, PNG, WebP hoặc AVIF.');
  if(file.size>15*1024*1024)throw new Error('Mỗi ảnh cần nhỏ hơn 15 MB.');
  const url=URL.createObjectURL(file);let img;
  try{img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Không đọc được ảnh này.'));i.src=url;});
   if(img.width*img.height>50_000_000)throw new Error('Ảnh quá lớn. Hãy chọn ảnh dưới 50 megapixel.');
   let ratio=Math.min(1,1600/Math.max(img.width,img.height)),result;
   for(let attempt=0;attempt<8;attempt++){const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);result=canvas.toDataURL('image/webp',Math.max(.4,.84-attempt*.06));if(result.length<360000)return result;ratio*=.85;}
   throw new Error('Không thể thu nhỏ ảnh này. Hãy thử ảnh khác.');
  }finally{URL.revokeObjectURL(url);}
 }
 function renderPhotos(){const list=$('photo-list');list.replaceChildren();photos.forEach((p,i)=>{const box=document.createElement('div');box.className='photo-thumb';const img=document.createElement('img');img.src=p;img.alt='Kỷ niệm '+(i+1);const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Xóa ảnh '+(i+1));b.onclick=()=>{photos.splice(i,1);renderPhotos();};box.append(img,b);list.append(box);});}
 async function addPhotos(files){photoBusy++;$('save-button').disabled=true;$('create-error').textContent='';try{for(const file of files){if(photos.length>=3)throw new Error('Mỗi món quà chỉ có tối đa 3 ảnh.');const p=await compress(file);if(photos.length<3)photos.push(p);else throw new Error('Đã đủ 3 ảnh.');renderPhotos();}}catch(e){$('create-error').textContent=e.message;}finally{photoBusy--;$('save-button').disabled=photoBusy>0;$('photo-input').value='';}}
 $('create-button').onclick=()=>openDialog('create-dialog');
 $('photo-input').onchange=e=>addPhotos(e.target.files);
 $('drop-area').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('photo-input').click();}};
 $('drop-area').ondragover=e=>{e.preventDefault();$('drop-area').classList.add('dragover');};$('drop-area').ondragleave=()=>$('drop-area').classList.remove('dragover');
 $('drop-area').ondrop=e=>{e.preventDefault();$('drop-area').classList.remove('dragover');addPhotos(e.dataTransfer.files);};
 document.addEventListener('paste',e=>{if(!$('create-dialog').open)return;const files=[...(e.clipboardData?.items||[])].filter(i=>i.kind==='file').map(i=>i.getAsFile());if(files.length){e.preventDefault();addPhotos(files);}});
 $('letter-input').oninput=()=>$('letter-count').textContent=$('letter-input').value.length+' / 5.000';
 $('create-form').onsubmit=async e=>{e.preventDefault();if(photoBusy)return;const b=$('save-button');b.disabled=true;b.textContent='Đang gói món quà…';$('create-error').textContent='';try{const body={sender:$('sender').value,recipient:$('recipient').value,letter:$('letter-input').value,photos:[...photos]};created={...await api('/api/cards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),...body};$('created-code').textContent=created.code;$('expires-label').textContent='Mở được đến '+new Date(created.expires).toLocaleDateString('vi-VN')+'.';closeDialog($('create-dialog'));openDialog('success-dialog');}catch(e){$('create-error').textContent=e.message;}finally{b.disabled=false;b.textContent='Gói quà & tạo mã ↗';}};
 async function copy(text){try{await navigator.clipboard.writeText(text);toast('Đã sao chép. Gửi một chút ấm áp đi nhé.');}catch{toast('Không sao chép được tự động. Bạn có thể chọn và sao chép mã ở trên.');}}
 $('copy-code').onclick=()=>copy(created.code);$('copy-link').onclick=()=>copy(location.origin+'/?code='+created.code);
 async function enter(data){
  card=data;document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  $('landing').hidden=true;$('landing-backdrop').hidden=true;$('masthead').hidden=true;$('arrival').hidden=false;$('arrival').disabled=true;$('arrival').querySelector('.arrival-title').textContent='Đang mở cánh cửa…';
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,60)));
  try{await Promise.all([WinterDetail.loadAssets(),WinterModels.load()]);if(!engine){const pref=localStorage.getItem('christmas-quality')||'auto',quality=pref==='auto'?'low':pref;engine=new window.ChristmasEngine(quality,event);window.christmas=engine;if(matchMedia('(pointer:coarse)').matches)$('controls-hint').textContent='Kéo nút bên trái để đi · Vuốt bên phải để nhìn';}
   engine.setModal(false);engine.begin(data);$('arrival').disabled=false;$('arrival').querySelector('.arrival-title').textContent='Chạm để bắt đầu';window.attachChristmasReview?.(engine);
  }catch(e){event('fatal','Không mở được cảnh 3D: '+e.message);console.error(e);}
 }
 $('open-created').onclick=()=>enter(created);$('demo-button').onclick=()=>enter(demo);
 $('redeem-form').onsubmit=async e=>{e.preventDefault();$('redeem-error').textContent='';const b=e.submitter;b.disabled=true;try{const code=$('code-input').value.replace(/[\s-]/g,'').toUpperCase();if(!/^[A-F0-9]{20}$/.test(code))throw new Error('Nhập đủ mã gồm 20 ký tự được gửi cho bạn.');const data=await api('/api/cards/'+code);enter(data);}catch(e){$('redeem-error').textContent=e.message;}finally{b.disabled=false;}};
 $('arrival').onclick=()=>{
  syncJourneyMix();
  if(journeyMusic.hasAttribute('src'))journeyMusic.play().catch(error=>{
   if(error.name!=='AbortError'&&engine.mode!=='landing')toast('Không phát được nhạc nền.');
  });
  warmAudio();engine.start();
 };
 $('home-button').onclick=()=>{
  engine.home();
  journeyMusic.pause();journeyMusic.currentTime=0;
  music.pause();effects.forEach(a=>a.pause());inside=false;needle=false;syncRecord();
 };
 async function loadEffects(){try{const names=await api('/api/sfx');for(const n of names){const name=n.replace(/\.[^.]+$/,'');if(!effects.has(name)){const a=new Audio('/audio/sfx/'+encodeURIComponent(n));a.preload='auto';a.loop=name==='fireplace';effects.set(name,a);}}}catch{}}
 function warmAudio(){music.volume=0;for(const a of effects.values()){const p=a.play();p?.then(()=>{a.pause();a.currentTime=0;}).catch(()=>{});}}
 function sfx(name){const a=effects.get(name);if(!a||muted)return;a.currentTime=0;a.volume=name==='fireplace'?.25:.65;a.play().catch(()=>{});}
 function syncJourneyMix(){
  journeyMusic.muted=muted;
  journeyMusic.volume=inside&&needle&&!music.paused?.14:.46;
 }
 function syncRecord(){syncJourneyMix();const playing=!music.paused&&needle;$('vinyl').classList.toggle('playing',playing);$('tonearm').classList.toggle('engaged',needle);$('record-toggle').textContent=playing?'Tạm dừng':'Phát nhạc';if(engine)engine.playing=playing;}
 async function setNeedle(on){if(selected<0){toast('Hãy chọn một bài nhạc trước.');return;}needle=on;if(on){try{music.volume=inside&&!muted?volume:0;await music.play();$('record-instruction').textContent=tracks[selected].title;}catch{needle=false;toast('Không phát được bài này. Kiểm tra file nhạc trong thư mục.');}}else music.pause();syncRecord();}
 async function record(){openDialog('record-dialog');try{tracks=await api('/api/music');const list=$('track-list');list.replaceChildren();if(!tracks.length){const p=document.createElement('p');p.className='muted';p.textContent='Chưa có đĩa nhạc. Thêm file nhạc vào thư mục audio/music rồi mở lại máy đĩa than.';list.append(p);}tracks.forEach((track,i)=>{const b=document.createElement('button');b.className='track'+(i===selected?' active':'');const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');const name=document.createElement('span');name.textContent=track.title;b.append(number,name);b.onclick=()=>{selected=i;needle=false;music.pause();music.src=track.url;list.querySelectorAll('.track').forEach(x=>x.classList.remove('active'));b.classList.add('active');$('record-instruction').textContent='Kéo kim vào đĩa để nghe '+track.title;syncRecord();};list.append(b);});}catch(e){$('track-list').textContent=e.message;}}
 let armStart=null,armMoved=false;
 $('tonearm').onpointerdown=e=>{armStart={x:e.clientX,y:e.clientY};armMoved=false;$('tonearm').setPointerCapture(e.pointerId);};
 $('tonearm').onpointermove=e=>{if(!armStart)return;const dx=armStart.x-e.clientX;if(Math.abs(dx)>8)armMoved=true;$('tonearm').style.transform=`rotate(${Math.max(-14,Math.min(30,-14+dx*.5))}deg)`;};
 $('tonearm').onpointerup=e=>{if(!armStart)return;const on=armMoved?armStart.x-e.clientX>25:!needle;armStart=null;$('tonearm').style.transform='';setNeedle(on);};
 $('tonearm').onpointercancel=()=>{armStart=null;$('tonearm').style.transform='';};
 $('tonearm').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setNeedle(!needle);}};
 $('record-toggle').onclick=()=>setNeedle(music.paused);$('volume').oninput=()=>volume=Number($('volume').value);music.onended=syncRecord;music.onerror=()=>{needle=false;syncRecord();};
 $('quality').value=localStorage.getItem('christmas-quality')||'auto';$('mute').checked=muted;$('reduced-motion').checked=localStorage.getItem('christmas-motion')==='reduced'||matchMedia('(prefers-reduced-motion:reduce)').matches;
 $('settings-button').onclick=()=>openDialog('settings-dialog');$('apply-settings').onclick=()=>{localStorage.setItem('christmas-quality',$('quality').value);localStorage.setItem('christmas-motion',$('reduced-motion').checked?'reduced':'normal');localStorage.setItem('christmas-mute',$('mute').checked?'yes':'no');muted=$('mute').checked;syncJourneyMix();if(engine)engine.reducedMotion=$('reduced-motion').checked;closeDialog($('settings-dialog'));toast('Đã lưu. Đổi mức đồ họa sẽ áp dụng khi tải lại trang.');};
 let wasInside=false,wasSanta=false;
 function event(type,data){
  if(type==='mode'){$('landing').hidden=data!=='landing';$('arrival').hidden=data!=='arrival';$('hud').hidden=['landing','arrival'].includes(data);$('masthead').hidden=data!=='landing';$('landing-backdrop').hidden=data!=='landing';$('controls-hint').hidden=data!=='explore'||!!engine?.movementHintDismissed;}
  if(type==='gate'){sfx('door');setTimeout(()=>sfx('fireworks'),1200);}
  if(type==='door')sfx('door');
  if(type==='santa'){sfx('santa-laugh');sfx('santa-music');}
  if(type==='letter'){$('letter-heading').textContent='Gửi '+(card.recipient||'bạn')+',';$('letter-body').textContent=card.letter||'Một lời chúc bình yên, gửi đến bạn trong mùa Giáng sinh này.';$('letter-signature').textContent=card.sender?'Thương mến, '+card.sender:'Giáng sinh an lành.';openDialog('letter-dialog');}
  if(type==='photo'){$('gift-image').src=data.imageDataUrl;$('photo-heading').textContent='KỶ NIỆM '+(data.photoIndex+1)+' / '+card.photos.length;openDialog('photo-dialog');}
  if(type==='record')record();
  if(type==='audio-zone'){if(inside!==data.inside){inside=data.inside;syncJourneyMix();}music.volume=inside&&!muted?volume:0;const fire=effects.get('fireplace');if(fire){if(inside&&!muted){if(fire.paused)sfx('fireplace');}else fire.pause();}if(!data.santa||muted){effects.get('santa-music')?.pause();if(muted)effects.get('santa-laugh')?.pause();}wasInside=inside;wasSanta=data.santa;}
  if(type==='fatal'){$('fatal-error').hidden=false;$('fatal-error').textContent=data;}
 }
 window.sceneErrors=[];window.addEventListener('error',e=>{window.sceneErrors.push(e.message);});
 async function boot(){await loadEffects();$('demo-button').disabled=false;if(new URLSearchParams(location.search).has('review')){await enter(demo);return;}const code=new URLSearchParams(location.search).get('code');if(code){$('code-input').value=code;try{const data=await api('/api/cards/'+encodeURIComponent(code.toUpperCase()));await enter(data);}catch(e){$('redeem-error').textContent=e.message;}}}
 boot();
})();
