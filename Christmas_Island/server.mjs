import http from 'node:http';
import { readFile, stat, readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import { validateGift } from './lib/card-validation.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const dataDir = process.env.CHRISTMAS_DATA_DIR || path.join(root, 'data');
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'christmas.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS cards (code TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL, letter TEXT NOT NULL, photos TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS cards_expiry ON cards(expires);
CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);`);
const ttl = 30 * 86400000;
const cleanup = () => { db.prepare('DELETE FROM cards WHERE expires <= ?').run(Date.now()); db.prepare('DELETE FROM limits WHERE expires <= ?').run(Date.now()); };
cleanup();
setInterval(cleanup, 15*60000).unref();
const mime = { '.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream', '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.m4a':'audio/mp4' };
function send(res, status, data, type='application/json; charset=utf-8') { res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}); res.end(typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); }
async function readJSON(req) { let n=0; const chunks=[]; for await(const b of req) { n+=b.length; if(n>1_250_000) throw Object.assign(new Error('Ảnh quá lớn. Hãy chọn tối đa 3 ảnh.'),{status:413}); chunks.push(b); } try { return JSON.parse(Buffer.concat(chunks)); } catch { throw Object.assign(new Error('Dữ liệu không hợp lệ.'),{status:400}); } }
export const validateCard = validateGift;
const handle=async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  const pathname=decodeURIComponent(url.pathname);
  if(pathname.startsWith('/api/')) {
    if(req.method==='POST') {
      const origin=req.headers.origin;
      if(origin && new URL(origin).host !== req.headers.host) return send(res,403,{error:'Yêu cầu không hợp lệ.'});
    }
    if(pathname==='/api/health') return send(res,200,{ok:true,storage:'sqlite',retentionDays:30});
    if(pathname==='/api/music') {
      const names=await readdir(path.join(publicDir,'audio/music'));
      return send(res,200,names.filter(n=>/\.(mp3|wav|ogg|m4a)$/i.test(n)).sort().map(n=>({title:n.replace(/\.[^.]+$/,''),url:'/audio/music/'+encodeURIComponent(n)})));
    }
    if(pathname==='/api/sfx') {
      const names=await readdir(path.join(publicDir,'audio/sfx'));
      return send(res,200,names.filter(n=>/\.(mp3|wav|ogg|m4a)$/i.test(n)));
    }
    if(pathname==='/api/cards'&&req.method==='POST') {
      if(!String(req.headers['content-type']).startsWith('application/json')) return send(res,415,{error:'Cần dữ liệu JSON.'});
      const ip=createHash('sha256').update(req.socket.remoteAddress+'|'+new Date().toISOString().slice(0,10)).digest('hex');
      const limit=db.prepare('SELECT count FROM limits WHERE key=? AND expires>?').get(ip,Date.now());
      if(limit?.count>=20) return send(res,429,{error:'Bạn đã tạo 20 món quà hôm nay. Hãy thử lại ngày mai.'});
      let card; try {card=validateCard(await readJSON(req));} catch(e){return send(res,e.status||400,{error:e.message});}
      // Re-check after the asynchronous body read so simultaneous requests share the same limit.
      const currentLimit=db.prepare('SELECT count FROM limits WHERE key=? AND expires>?').get(ip,Date.now());
      if(currentLimit?.count>=20) return send(res,429,{error:'Bạn đã tạo 20 món quà hôm nay. Hãy thử lại ngày mai.'});
      const code=randomBytes(10).toString('hex').toUpperCase();
      const expires=Date.now()+ttl;
      db.prepare('INSERT INTO cards VALUES (?,?,?,?,?,?)').run(code,card.sender,card.recipient,card.letter,JSON.stringify(card.photos),expires);
      db.prepare('INSERT INTO limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(ip,Date.now()+86400000);
      return send(res,201,{code,expires});
    }
    if(/^\/api\/cards\/[A-F0-9]{20}$/i.test(pathname)&&req.method==='GET') {
      const card=db.prepare('SELECT * FROM cards WHERE code=? AND expires>?').get(pathname.split('/').pop().toUpperCase(),Date.now());
      if(!card) return send(res,404,{error:'Mã không tồn tại hoặc đã hết hạn 30 ngày.'});
      return send(res,200,{...card,photos:JSON.parse(card.photos)});
    }
    return send(res,404,{error:'Không tìm thấy.'});
  }
  if(req.method!=='GET'&&req.method!=='HEAD') return send(res,405,{error:'Không hỗ trợ thao tác này.'});
  const requested=pathname==='/'?'/index.html':pathname;
  const target=path.resolve(publicDir,'.'+requested);
  if(!target.startsWith(publicDir+path.sep)) return send(res,403,'Forbidden','text/plain');
  const file=await readFile(target);
  const contentType=mime[path.extname(target).toLowerCase()]||'application/octet-stream';
  // Range requests allow audio seeking without downloading the track twice.
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  if(range) { const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):file.length-1,file.length-1); if(start>end||start>=file.length) {res.writeHead(416,{'Content-Range':`bytes */${file.length}`});return res.end();} res.writeHead(206,{'Content-Type':contentType,'Content-Range':`bytes ${start}-${end}/${file.length}`,'Accept-Ranges':'bytes','Content-Length':end-start+1});return res.end(file.subarray(start,end+1)); }
  send(res,200,req.method==='HEAD'?'':file,contentType);
 } catch(e) {send(res,e.code==='ENOENT'?404:500,{error:e.code==='ENOENT'?'Không tìm thấy tệp.':'Có lỗi máy chủ. Vui lòng thử lại.'});}
};
const server=http.createServer(handle);
if(process.argv[1]===fileURLToPath(import.meta.url)) server.listen(Number(process.env.PORT||4173),process.env.HOST||'127.0.0.1',()=>console.log('Christmas Island: http://127.0.0.1:'+(process.env.PORT||4173)));
export {server,db,handle,cleanup};
