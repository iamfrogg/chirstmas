import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {mkdir,mkdtemp} from 'node:fs/promises';
import path from 'node:path';
await mkdir('test-data',{recursive:true});
process.env.CHRISTMAS_DATA_DIR=await mkdtemp(path.resolve('test-data/run-'));
const {handle,db,cleanup,validateCard}=await import('../server.mjs');
after(()=>db.close());
async function request(url,method='GET',body,headers={}) {
 const req=Readable.from(body===undefined?[]:[Buffer.from(typeof body==='string'?body:JSON.stringify(body))]);
 req.url=url;req.method=method;req.headers={host:'localhost:4173','content-type':'application/json',...headers};req.socket={remoteAddress:'127.0.0.1'};
 let status,head;
 const result=await new Promise((resolve,reject)=>{const res={writeHead(s,h){status=s;head=h;},end(b){let data;try{data=JSON.parse(b?.toString());}catch{data=b?.toString();}resolve({status,headers:head,data});}};handle(req,res).catch(reject);});
 return result;
}
let code;
test('A letter persists across reads without browser storage',async()=>{const before=Date.now();const created=await request('/api/cards','POST',{sender:'Linh',recipient:'Bạn',letter:'<script>alert(1)</script>\nChúc Giáng sinh vui vẻ!',photos:[]});assert.equal(created.status,201);code=created.data.code;assert.match(code,/^[A-F0-9]{20}$/);assert.ok(Math.abs(created.data.expires-before-30*86400000)<3000);const opened=await request('/api/cards/'+code);assert.equal(opened.status,200);assert.equal(opened.data.sender,'Linh');assert.equal(opened.data.photos.length,0);assert.equal(opened.data.letter,'<script>alert(1)</script>\nChúc Giáng sinh vui vẻ!');});
test('Missing and expired codes cannot be opened; cleanup removes expired rows',async()=>{assert.equal((await request('/api/cards/'+'0'.repeat(20))).status,404);db.prepare('UPDATE cards SET expires=? WHERE code=?').run(Date.now()-1,code);assert.equal((await request('/api/cards/'+code)).status,404);cleanup();assert.equal(db.prepare('SELECT code FROM cards WHERE code=?').get(code),undefined);});
test('Reject malformed, excessive, oversized and fake image data',async()=>{assert.equal((await request('/api/cards','POST','{')).status,400);for(const body of [{photos:['a','b','c','d']},{letter:'x'.repeat(5001)},{sender:3},{photos:['data:image/webp;base64,YWJj']}])assert.equal((await request('/api/cards','POST',body)).status,400);assert.throws(()=>validateCard({photos:['data:image/svg+xml;base64,PHN2Zz4=']}));});
test('Reject cross-origin creation and wrong content type',async()=>{assert.equal((await request('/api/cards','POST',{}, {origin:'https://other.example'})).status,403);assert.equal((await request('/api/cards','POST',{}, {'content-type':'text/plain'})).status,415);});
test('Audio filenames come from the music directory',async()=>{const r=await request('/api/music');assert.equal(r.status,200);assert.ok(Array.isArray(r.data));assert.ok(r.data.every(x=>!x.title.includes('.mp3')));});
test('Static files cannot read server or database files',async()=>{const r=await request('/index.html');assert.equal(r.status,200);assert.match(r.data,/<title>Giáng sinh an lành<\/title>/);assert.equal((await request('/%2e%2e%2fserver.mjs')).status,403);assert.equal((await request('/data/christmas.sqlite')).status,404);});
test('Rate limit prevents more than 20 successful gifts per address per day',async()=>{let last;for(let i=0;i<21;i++)last=await request('/api/cards','POST',{letter:'Test',photos:[]});assert.equal(last.status,429);});
test('Concurrent creation cannot bypass the daily limit',async()=>{db.prepare('DELETE FROM limits').run();const results=await Promise.all(Array.from({length:25},()=>request('/api/cards','POST',{letter:'Concurrent',photos:[]})));assert.equal(results.filter(r=>r.status===201).length,20);assert.equal(results.filter(r=>r.status===429).length,5);});
