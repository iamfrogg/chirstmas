import {readdir,readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
for(const type of ['music','sfx']){
 const folder=path.join(root,'public/audio',type);
 const files=(await readdir(folder)).filter(n=>/\.(mp3|wav|ogg|m4a)$/i.test(n)).sort();
 const data=type==='music'?files.map(n=>({title:n.replace(/\.[^.]+$/,''),url:'/audio/music/'+encodeURIComponent(n)})):files;
 await writeFile(path.join(folder,'manifest.json'),JSON.stringify(data,null,2)+'\n');
}
console.log('Updated music and sound-effect manifests. Local app: node server.mjs. Cloudflare deployment: see README.md.');
