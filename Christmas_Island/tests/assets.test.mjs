import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

test('Shipped hero models match the credited source bytes and have complete textures/buffers',async()=>{
 const base=new URL('../public/models/',import.meta.url);
 const credits=JSON.parse(await readFile(new URL('credits.json',base),'utf8'));
 assert.equal(credits.length,5);
 for(const asset of credits){
  assert.ok(['CC0-1.0','CC-BY-4.0'].includes(asset.license));
  for(const [name,hash]of Object.entries(asset.filesSHA256)){
   const data=await readFile(new URL(asset.id+'/'+name,base));
   assert.equal(createHash('sha256').update(data).digest('hex'),hash,asset.id+'/'+name);
  }
  if(asset.id==='sleigh')continue;
  const gltf=JSON.parse(await readFile(new URL(asset.id+'/model.gltf',base),'utf8'));
  for(const dependency of [...gltf.buffers,...gltf.images]){
   assert.ok(dependency.uri&&!/^(https?:|data:)/.test(dependency.uri),'All model dependencies must be local');
   assert.ok(asset.filesSHA256[dependency.uri],'Dependency is covered by its source fingerprint');
  }
  assert.ok(gltf.materials.some(m=>m.normalTexture&&m.pbrMetallicRoughness?.baseColorTexture),'Preserve source PBR maps');
 }
});
