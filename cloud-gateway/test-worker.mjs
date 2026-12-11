import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFile} from 'node:fs/promises';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const source=await readFile(new URL('./worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const project='https://exampletesting.supabase.co', validId='123e4567-e89b-42d3-a456-426614174000';
const stranger='123e4567-e89b-42d3-a456-426614174111';
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test';jwk.alg='ES256';
const enc=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
async function token({sub=validId,exp=Math.floor(Date.now()/1000)+3600,role='authenticated',iss=project+'/auth/v1'}={}){
 const base=enc({alg:'ES256',typ:'JWT',kid:'test'})+'.'+enc({sub,exp,role,iss,aud:'authenticated'});
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(base));
 return base+'.'+Buffer.from(sig).toString('base64url');
}
let readCount=0,dbReads=0;
globalThis.fetch=async url=>{
 const u=String(url);
 if(u===project+'/auth/v1/.well-known/jwks.json')return new Response(JSON.stringify({keys:[jwk]}),{status:200});
 if(u.startsWith(project+'/rest/v1/morphora_histology_published')){
   dbReads++;
   const id=new URL(u).searchParams.get('id')?.replace(/^eq\./,'');
   return new Response(JSON.stringify(id==='hueso-2'?[{id:'hueso-2'}]:[]),{status:200});
 }
 throw Error('Unexpected external request '+u);
};
const env={SUPABASE_URL:project,SUPABASE_PUBLISHABLE_KEY:'sb_publishable_testing',ALLOWED_USER_IDS:validId,ALLOWED_ORIGINS:'https://morphora.cl',HISTOLOGY_BUCKET:{
 get:async key=>{readCount++;return /\/(slide\.dzi|slide_files\/\d+\/\d+_\d+\.jpg)$/.test(key)?{body:'test',size:4}:null;},
 head:async key=>{readCount++;return key==='hueso-1/slide.dzi'?{size:10}:null;}
}};
async function call(path,{bearer='',method='GET',origin='https://morphora.cl'}={}){
 const headers={};if(bearer)headers.Authorization='Bearer '+bearer;if(origin)headers.Origin=origin;
 return worker.fetch(new Request('https://gateway.example'+path,{method,headers}),env);
}
const good=await token(),unauthorized=await token({sub:stranger});
let passes=0;
async function expect(path,status,options={}){const r=await call(path,options);assert.equal(r.status,status,`${path}: ${await r.text()}`);passes++;return r;}
await expect('/health',200);
await expect('/slides/hueso-1/slide.dzi',401);
await expect('/slides/hueso-1/slide.dzi',403,{bearer:unauthorized});
await expect('/slides/hueso-1/slide.dzi',401,{bearer:await token({exp:0})});
await expect('/slides/hueso-1/slide.dzi',401,{bearer:await token({role:'anon'})});
await expect('/slides/hueso-1/slide.dzi',200,{bearer:good});
await expect('/slides/hueso-4/slide_files/0/0_0.jpg',200,{bearer:good});
await expect('/slides/hueso-2/slide.dzi',200,{bearer:good});
await expect('/slides/hueso-3/slide.dzi',404,{bearer:good});
await expect('/admin/check/slides/hueso-3/slide.dzi',200,{bearer:good});
await expect('/admin/check/slides/hueso-3/slide.dzi',403,{bearer:unauthorized});
await expect('/slides/hueso-1/barcode.jpg',404,{bearer:good});
await expect('/slides/hueso-1/.morphora-export.json',404,{bearer:good});
await expect('/slides/hueso-1/slide.dzi?token=secret',404,{bearer:good});
await expect('/demo/slides/hueso-1/slide.dzi',404);
await expect('/slides/hueso-1/slide.dzi',403,{bearer:good,origin:'https://unknown.example'});
await expect('/slides/hueso-1/slide.dzi',405,{bearer:good,method:'POST'});
await expect('/slides/hueso-1/slide.dzi',204,{method:'OPTIONS'});
await expect('/slides/hueso-1/slide.dzi',200,{bearer:good,method:'HEAD'});
// Explicit broad-access switch still does not allow access to the unpublished R2 objects.
env.HISTOLOGY_ACCESS_MODE='authenticated';
await expect('/slides/hueso-2/slide.dzi',200,{bearer:unauthorized});
await expect('/slides/hueso-3/slide.dzi',404,{bearer:unauthorized});
await expect('/admin/check/slides/hueso-3/slide.dzi',403,{bearer:unauthorized});
console.log(`PASS ${passes} Worker checks; R2 reads ${readCount}; registry reads ${dbReads}`);
