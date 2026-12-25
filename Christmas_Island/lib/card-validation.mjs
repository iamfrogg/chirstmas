export const RETENTION_MS=30*86400000;
export const MAX_BODY_BYTES=1_250_000;
export function validateGift(body){
 if(!body||typeof body!=='object')throw new Error('Dữ liệu không hợp lệ.');
 const {sender='',recipient='',letter='',photos=[]}=body;
 if(typeof sender!=='string'||typeof recipient!=='string'||typeof letter!=='string'||sender.length>80||recipient.length>80||letter.length>5000||!Array.isArray(photos)||photos.length>3)throw new Error('Tối đa 3 ảnh, tên 80 ký tự và thư 5.000 ký tự.');
 for(const p of photos){
  if(typeof p!=='string'||p.length>370000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(p))throw new Error('Ảnh không hợp lệ hoặc quá lớn.');
  let bytes;try{bytes=atob(p.split(',')[1]);}catch{throw new Error('Nội dung ảnh không hợp lệ.');}
  const ok=p.startsWith('data:image/webp;')?bytes.slice(0,4)==='RIFF'&&bytes.slice(8,12)==='WEBP':p.startsWith('data:image/png;')?[137,80,78,71,13,10,26,10].every((n,i)=>bytes.charCodeAt(i)===n):bytes.charCodeAt(0)===255&&bytes.charCodeAt(1)===216&&bytes.charCodeAt(2)===255;
  if(!ok)throw new Error('Nội dung ảnh không hợp lệ.');
 }
 return{sender:sender.trim(),recipient:recipient.trim(),letter:letter.trim(),photos};
}
