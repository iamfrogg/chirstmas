import {validateGift,RETENTION_MS,MAX_BODY_BYTES} from '../lib/card-validation.mjs';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
export async function cleanup(db){await db.batch([db.prepare('DELETE FROM cards WHERE expires <= ?').bind(Date.now()),db.prepare('DELETE FROM limits WHERE expires <= ?').bind(Date.now())]);}
async function readBody(request){const reader=request.body?.getReader();if(!reader)throw new Error('Thiếu dữ liệu.');const chunks=[];let total=0;for(;;){const{done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BODY_BYTES){await reader.cancel();throw new Error('Ảnh quá lớn.');}chunks.push(value);}const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return JSON.parse(new TextDecoder().decode(bytes));}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url),p=url.pathname;
  if(!p.startsWith('/api/'))return env.ASSETS.fetch(request);
  try{
   if(p==='/api/music'||p==='/api/sfx'){const name=p.endsWith('music')?'music':'sfx';return env.ASSETS.fetch(new Request(new URL('/audio/'+name+'/manifest.json',url)));}
   if(!env.DB)return json({error:'Kho quà chưa được cấu hình.'},503);
   if(p==='/api/health')return json({ok:true,retentionDays:30});
   if(p==='/api/cards'&&request.method==='POST'){
    if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return json({error:'Yêu cầu không hợp lệ.'},403);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Cần dữ liệu JSON.'},415);
    let card;try{card=validateGift(await readBody(request));}catch(e){return json({error:e.message},400);}
    // A fixed cap keeps the chosen D1 free database bounded. It is not an unlimited hosting promise.
    const count=await env.DB.prepare('SELECT COUNT(*) AS n FROM cards WHERE expires>?').bind(Date.now()).first();
    if(count.n>=350)return json({error:'Đảo đang giữ đủ 350 món quà. Hãy quay lại khi có quà hết hạn.'},503);
    const day=new Date().toISOString().slice(0,10),ip=request.headers.get('cf-connecting-ip')||'unknown';
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip+'|'+day));
    const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    const limit=await env.DB.prepare('INSERT INTO limits (key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<20 RETURNING count').bind(key,Date.now()+86400000).first();
    if(!limit)return json({error:'Bạn đã tạo 20 món quà hôm nay. Hãy thử lại ngày mai.'},429);
    const code=Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase(),expires=Date.now()+RETENTION_MS;
    await env.DB.prepare('INSERT INTO cards (code,sender,recipient,letter,photos,expires) VALUES (?,?,?,?,?,?)').bind(code,card.sender,card.recipient,card.letter,JSON.stringify(card.photos),expires).run();
    ctx.waitUntil(cleanup(env.DB));return json({code,expires},201);
   }
   if(/^\/api\/cards\/[a-f0-9]{20}$/i.test(p)&&request.method==='GET'){
    const card=await env.DB.prepare('SELECT * FROM cards WHERE code=? AND expires>?').bind(p.split('/').pop().toUpperCase(),Date.now()).first();
    if(!card)return json({error:'Mã không tồn tại hoặc đã hết hạn 30 ngày.'},404);
    return json({...card,photos:JSON.parse(card.photos)});
   }
   return json({error:'Không tìm thấy.'},404);
  }catch{return json({error:'Chưa kết nối được kho quà. Vui lòng thử lại.'},503);}
 },
 async scheduled(event,env,ctx){ctx.waitUntil(cleanup(env.DB));}
};
