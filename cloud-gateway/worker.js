/**
 * MORPHORA V5.2.4 — optional public READ for PUBLISHED Histology DZI only.
 * Keep HISTOLOGY_BUCKET private and ALLOWED_USER_IDS restricted to editors.
 * Set HISTOLOGY_ACCESS_MODE=public to permit anonymous GET/HEAD under /slides/.
 * Public slide routes require a current Supabase published record (fail closed).
 * The /admin/check/slides/ route ALWAYS requires a verified editor JWT.
 * Other access modes retain the V5.2 authenticated/whitelist behavior.
 * Variables: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ALLOWED_ORIGINS,
 * ALLOWED_USER_IDS, HISTOLOGY_ACCESS_MODE.
 */

const encoder = new TextEncoder();
const MAX_TOKEN_LENGTH = 8192, KEY_CACHE_MS = 5 * 60_000, SLIDE_CACHE_MS = 45_000, CLOCK_SKEW_SEC = 60;
const LEGACY_IDS = new Set(['hueso-1','hueso-4']);
let cachedKeys = null, keysExpiresAt = 0;
const publishedCache = new Map();

function errorResponse(status, message, cors = {}) {
  return new Response(JSON.stringify({error:message}), {
    status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...cors}
  });
}
function corsHeaders(request, env) {
  const origin=request.headers.get('Origin');
  if(!origin)return {};
  const allowed=String(env.ALLOWED_ORIGINS || '').split(',').map(x=>x.trim()).filter(Boolean);
  if(!allowed.includes(origin))return null;
  return {'access-control-allow-origin':origin,'access-control-allow-methods':'GET, HEAD, OPTIONS',
    'access-control-allow-headers':'Authorization','access-control-max-age':'600','vary':'Origin'};
}
function decodeBytes(s) {
  if(!/^[A-Za-z0-9_-]+$/.test(s))throw new Error('Invalid JWT encoding');
  const padded=s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=');
  return Uint8Array.from(atob(padded),x=>x.charCodeAt(0));
}
function parsePart(s){return JSON.parse(new TextDecoder().decode(decodeBytes(s)));}
function getSupabaseOrigin(env){
  const origin=String(env.SUPABASE_URL||'').replace(/\/+$/,'');
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin)?origin:null;
}
async function publicKeys(env,refresh=false){
  if(!refresh&&cachedKeys&&Date.now()<keysExpiresAt)return cachedKeys;
  const origin=getSupabaseOrigin(env);if(!origin)throw new Error('Supabase origin unavailable');
  const response=await fetch(`${origin}/auth/v1/.well-known/jwks.json`,{headers:{accept:'application/json'}});
  if(!response.ok)throw new Error('Unable to retrieve signing keys');
  const payload=await response.json();
  if(!Array.isArray(payload.keys))throw new Error('No signing keys');
  cachedKeys=payload.keys;keysExpiresAt=Date.now()+KEY_CACHE_MS;return cachedKeys;
}
function pickKey(keys,header){
  if(typeof header.kid!=='string'||!header.kid)return null;
  return keys.find(k=>k.kid===header.kid&&k.kty==='EC'&&k.crv==='P-256'&&
    (!k.alg||k.alg==='ES256')&&(!k.use||k.use==='sig')&&(!k.key_ops||k.key_ops.includes('verify')));
}
async function verifySessionJWT(token,env){
  if(!token||token.length>MAX_TOKEN_LENGTH)return null;
  const parts=token.split('.');if(parts.length!==3)return null;
  const header=parsePart(parts[0]),claims=parsePart(parts[1]);
  const origin=getSupabaseOrigin(env);
  if(!origin||header.alg!=='ES256'||(header.typ&&header.typ!=='JWT'))return null;
  if(claims.iss!==`${origin}/auth/v1`||claims.role!=='authenticated')return null;
  if(claims.aud!=='authenticated'&&!(Array.isArray(claims.aud)&&claims.aud.includes('authenticated')))return null;
  if(typeof claims.sub!=='string'||!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(claims.sub))return null;
  const now=Math.floor(Date.now()/1000);
  if(typeof claims.exp!=='number'||claims.exp<=now||
     (typeof claims.nbf==='number'&&claims.nbf>now+CLOCK_SKEW_SEC)||
     (typeof claims.iat==='number'&&claims.iat>now+CLOCK_SKEW_SEC))return null;
  let keys=await publicKeys(env);let signing=pickKey(keys,header);
  if(!signing){keys=await publicKeys(env,true);signing=pickKey(keys,header);}
  if(!signing)return null;
  const publicKey=await crypto.subtle.importKey('jwk',signing,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const sig=decodeBytes(parts[2]);if(sig.length!==64)return null;
  return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,sig,encoder.encode(`${parts[0]}.${parts[1]}`))?claims:null;
}
function isEditorAllowed(sub,env){
  const ids=String(env.ALLOWED_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  return ids.length>0&&ids.includes(sub);
}
function allowedUser(sub,env){
  // Future student entitlements MUST be added before enabling broad mode.
  return env.HISTOLOGY_ACCESS_MODE==='authenticated' || isEditorAllowed(sub,env);
}
function objectFromPath(pathname){
  // `/admin/check/` allows approved editors to validate an unpublished R2 slide.
  // Normal `/slides/` permits published IDs only (legacy pilot IDs excepted).
  const admin=pathname.startsWith('/admin/check/');
  const prefix=admin?'/admin/check/slides/':'/slides/';
  if(!pathname.startsWith(prefix))return null;
  const tail=pathname.slice(prefix.length);
  const match=/^([a-z0-9]+(?:-[a-z0-9]+)*)\/(slide\.dzi|slide_files\/\d+\/\d+_\d+\.(?:jpe?g|png|webp))$/i.exec(tail);
  if(!match||match[1].length>65)return null;
  const id=match[1].toLowerCase();
  return {id,key:`${id}/${match[2]}`,admin};
}
async function isPublished(id,env){
  // Legacy pilot access remains in place for restricted mode, but public
  // visitors may view ONLY explicitly published database records.
  if(env.HISTOLOGY_ACCESS_MODE!=='public' && LEGACY_IDS.has(id))return true;
  const existing=publishedCache.get(id);
  if(existing&&existing.until>Date.now())return existing.published;
  const origin=getSupabaseOrigin(env),apiKey=String(env.SUPABASE_PUBLISHABLE_KEY||'');
  // New slides remain private unless the publishing database is configured.
  if(!origin||!apiKey||!apiKey.startsWith('sb_publishable_'))return false;
  const query=new URL('/rest/v1/morphora_histology_published',origin);
  query.searchParams.set('id',`eq.${id}`);query.searchParams.set('select','id');query.searchParams.set('limit','1');
  const response=await fetch(query.toString(),{headers:{apikey:apiKey,accept:'application/json'}});
  if(!response.ok)throw new Error('Slide registry unavailable');
  const rows=await response.json();
  const published=Array.isArray(rows)&&rows.some(row=>row?.id===id);
  publishedCache.set(id,{published,until:Date.now()+SLIDE_CACHE_MS});
  if(publishedCache.size>250)publishedCache.clear();
  return published;
}
function mime(key){
  if(key.endsWith('.dzi'))return 'application/xml; charset=utf-8';
  if(/\.png$/i.test(key))return 'image/png';
  if(/\.webp$/i.test(key))return 'image/webp';
  return 'image/jpeg';
}
async function serveObject(request,env,key,cors){
  try{
    const obj=request.method==='HEAD'?await env.HISTOLOGY_BUCKET.head(key):await env.HISTOLOGY_BUCKET.get(key);
    if(!obj)return errorResponse(404,'Tile not found',cors);
    const headers=new Headers(cors);
    headers.set('content-type',mime(key));
    // A private token must never result in a shared public cache hit.
    headers.set('cache-control','private, no-store');
    headers.set('x-content-type-options','nosniff');
    if(obj.size!=null)headers.set('content-length',String(obj.size));
    return new Response(request.method==='HEAD'?null:obj.body,{status:200,headers});
  }catch(_){return errorResponse(502,'Storage temporarily unavailable',cors);}
}
export default {
  async fetch(request,env){
    const cors=corsHeaders(request,env);
    if(cors===null)return errorResponse(403,'Origin not allowed');
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'cache-control':'no-store'}});
    if(request.method!=='GET'&&request.method!=='HEAD')return errorResponse(405,'Method not allowed',cors);
    const url=new URL(request.url);
    if(url.pathname==='/health'&&!url.search)return new Response('MORPHORA histology V5.2 gateway online',
      {status:200,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store',...cors}});
    const route=objectFromPath(url.pathname);
    if(!route||url.search)return errorResponse(404,'Not found',cors);
    if(!env.HISTOLOGY_BUCKET)return errorResponse(503,'Gateway not configured',cors);
    // Public mode is READ-ONLY and applies solely to the published slide path.
    // The authenticated admin verification path is never made public.
    const isPublicRead=env.HISTOLOGY_ACCESS_MODE==='public'&&!route.admin;
    if(!isPublicRead){
      const match=/^Bearer ([A-Za-z0-9._-]+)$/i.exec(request.headers.get('Authorization')||'');
      if(!match)return errorResponse(401,'Authentication required',cors);
      let claims;
      try{claims=await verifySessionJWT(match[1],env);}
      catch(_){return errorResponse(503,'Authentication temporarily unavailable',cors);}
      if(!claims)return errorResponse(401,'Invalid or expired session',cors);
      if(!allowedUser(claims.sub,env))return errorResponse(403,'Not authorized for slides',cors);
      if(route.admin&&!isEditorAllowed(claims.sub,env))return errorResponse(403,'Editor access required',cors);
    }
    if(!route.admin){
      try{if(!await isPublished(route.id,env))return errorResponse(404,'Slide not published',cors);}
      catch(_){return errorResponse(503,'Slide registry temporarily unavailable',cors);}
    }
    return serveObject(request,env,route.key,cors);
  }
};
