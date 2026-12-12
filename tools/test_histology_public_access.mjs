/** V5.2.4 Worker access tests: public published read, fail-closed unpublished, editor-only admin. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const js=fs.readFileSync(path.join(process.cwd(),'cloud-gateway/worker.js'),'utf8');
const {default: worker}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const published=new Set(['hueso-2','hueso-3','hueso-5']);
const originalFetch=globalThis.fetch;
let registryCalls=0;
try{
  globalThis.fetch=async (input,opts={})=>{
    const url=new URL(String(input));
    assert.equal(url.hostname,'test.supabase.co','Worker should only query expected Supabase origin');
    assert.equal(url.pathname,'/rest/v1/morphora_histology_published');
    assert.equal(opts.headers?.apikey,'sb_publishable_test_public');
    registryCalls++;
    const id=url.searchParams.get('id')?.slice(3)||'';
    return Response.json(published.has(id)?[{id}]:[]);
  };
  const bucket={
    async get(key){return {body:new Blob(['mock DZI content']),size:16};},
    async head(key){return {size:16};}
  };
  const base={
    HISTOLOGY_ACCESS_MODE:'public', HISTOLOGY_BUCKET:bucket,
    SUPABASE_URL:'https://test.supabase.co',
    SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test_public',
    ALLOWED_USER_IDS:'d38f3dfa-8f19-4210-9d9d-5f5dcab922ba',
    ALLOWED_ORIGINS:'https://morphora.cl'
  };
  const request=(p,{method='GET',origin='https://morphora.cl'}={})=>worker.fetch(
    new Request('https://gateway.example'+p,{method,headers:{Origin:origin}}),base);
  let r=await request('/slides/hueso-2/slide.dzi');
  assert.equal(r.status,200,'Published slide should be public');
  assert.equal(r.headers.get('access-control-allow-origin'),'https://morphora.cl');
  r=await request('/slides/hueso-2/slide_files/9/0_0.jpeg');
  assert.equal(r.status,200,'Public tile access should work');
  assert.match(r.headers.get('content-type'),/^image\//);
  r=await request('/slides/hueso-2/slide.dzi',{method:'HEAD'});
  assert.equal(r.status,200,'Public HEAD should work');
  r=await request('/slides/hueso-1/slide.dzi');
  assert.equal(r.status,404,'Legacy pilot slides must not bypass published registry in public mode');
  r=await request('/slides/48515-2/slide.dzi');
  assert.equal(r.status,404,'Unpublished lymph node must not be public');
  r=await request('/admin/check/slides/hueso-2/slide.dzi');
  assert.equal(r.status,401,'Anonymous admin check must be blocked');
  r=await request('/slides/hueso-2/../hueso-3/slide.dzi');
  // URL normalization may resolve ../ at the Request constructor level; ensure only safe route remains.
  assert.ok([200,404].includes(r.status));
  r=await request('/slides/hueso-2/slide.dzi',{method:'POST'});
  assert.equal(r.status,405,'Public cannot write');
  r=await request('/slides/hueso-2/slide.dzi',{origin:'https://evil.example'});
  assert.equal(r.status,403,'Unapproved website Origin blocked');
  r=await worker.fetch(new Request('https://gateway.example/slides/hueso-3/slide.dzi',{headers:{Origin:'https://morphora.cl'}}),{...base,HISTOLOGY_ACCESS_MODE:'restricted'});
  assert.equal(r.status,401,'Default mode must still require login');
  r=await worker.fetch(new Request('https://gateway.example/slides/hueso-5/slide.dzi',{headers:{Origin:'https://morphora.cl'}}),{...base,HISTOLOGY_ACCESS_MODE:'authenticated'});
  assert.equal(r.status,401,'Authenticated mode must still require login');
  r=await worker.fetch(new Request('https://gateway.example/slides/hueso-5/slide.dzi',{headers:{Origin:'https://morphora.cl'}}),{...base,SUPABASE_PUBLISHABLE_KEY:''});
  assert.equal(r.status,404,'Missing public registry config must fail closed');
  assert.ok(registryCalls>0);
  console.log('PASS V5.2.4 public-read published slides; unpublished and admin remain protected');
}finally{
  globalThis.fetch=originalFetch;
}
