/* The invitation page is a still background plus a light 2D snow layer. */
(()=>{
 const canvas=document.getElementById('landing-snow'),ctx=canvas.getContext('2d');let w=0,h=0,last=0;
 const flakes=Array.from({length:95},()=>({x:Math.random(),y:Math.random(),r:.5+Math.random()*1.8,v:.025+Math.random()*.045,drift:Math.random()*6.28}));
 function resize(){w=innerWidth;h=innerHeight;canvas.width=w;canvas.height=h;}resize();addEventListener('resize',resize);
 function frame(t){requestAnimationFrame(frame);const dt=Math.min((t-last)/1000,.05);last=t;if(document.hidden||document.getElementById('landing-backdrop').hidden)return;ctx.clearRect(0,0,w,h);if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  for(const f of flakes){f.y+=dt*f.v;f.x+=Math.sin(t*.0003+f.drift)*dt*.003;if(f.y>1.02){f.y=-.02;f.x=Math.random();}ctx.globalAlpha=.25+f.r*.18;ctx.fillStyle='#edf4ff';ctx.beginPath();ctx.arc(f.x*w,f.y*h,f.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
 }requestAnimationFrame(frame);
})();
