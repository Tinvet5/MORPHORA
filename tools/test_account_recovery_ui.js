"use strict";
// DOM-contract smoke tests used when no real Supabase network is available.
// These protect the recovery-before-profile priority, which previously hid
// the new-password form as soon as Supabase established a recovery session.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const root = path.resolve(__dirname, "..");
const code = fs.readFileSync(path.join(root, "backend/account-ui.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const check = (mode, initialSession = null, eventType = "") => new Promise((resolve, reject) => {
  const elems = new Map();
  class Element {
    constructor(id) {
      this.id = id; this.hidden = id === "accountDialog" || id === "accountBackdrop";
      this.attributes = {}; this.dataset = {}; this.textContent = ""; this.value = "";
      this.classList = { toggle() {}, add() {}, remove() {} };
    }
    setAttribute(k, v) { this.attributes[k] = v; }
    getAttribute(k) { return this.attributes[k] || ""; }
    toggleAttribute(k, state) { this.attributes[k] = Boolean(state); if (k === "hidden") this.hidden = Boolean(state); }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    addEventListener() {}
    focus() {}
  }
  for (const id of ids) elems.set(id, new Element(id));
  elems.get("accountAuthContent").hidden = true;
  elems.get("accountSignedIn").hidden = true;
  elems.get("accountRecoveryForm").hidden = true;
  const original = `https://morphora.cl/${mode}`;
  const url = new URL(original);
  const loc = { href:url.href, search:url.search, hash:url.hash, pathname:url.pathname };
  let authListener = null;
  const mockAuth = {
    availability:()=>({available:true,configured:true,googleEnabled:false}),
    getSession:async()=>({session:initialSession}),
    onAuthStateChange:(fn)=>{authListener=fn;return()=>{};}
  };
  const doc={
    readyState:"complete",
    activeElement:null,
    getElementById:(id)=>elems.get(id)||null,
    addEventListener(){},
    body:{classList:{add(){},remove(){}}}
  };
  const context={document:doc,location:loc, history:{state:null,replaceState(){}},requestAnimationFrame() {},
    dispatchEvent() {}, CustomEvent:function(){}, URL, URLSearchParams, console,
    MorphoraBackend:{ready:Promise.resolve(),status:()=>({mode:"cloud-ready",configured:true})},
    MorphoraAuth:mockAuth,
    MorphoraProfiles:{getProfile:async()=>({data:{display_name:"Student"}}),upsertProfile:async()=>({data:{display_name:"Student"}})},
    MorphoraPreferences:{current:()=>({language:"es",theme:"system"}),load:async()=>({})},
    MorphoraI18n:{ready:Promise.resolve(),t:(k)=>k,getLanguage:()=>"es"},
    MORPHORA_BACKEND_CONFIG:{auth:{minPasswordLength:8}}
  };
  context.window=context;context.globalThis=context;
  try {vm.runInNewContext(code,context,{filename:"account-ui.js"});}catch(e){reject(e);return;}
  setTimeout(()=>{
    try {
      if (eventType) authListener?.(eventType,{user:{id:"u1",email:"student@example.com",user_metadata:{display_name:"Student"}}});
      resolve({elems,context});
    }catch(e){reject(e);}
  },10);
});
(async()=>{
  const logged = {user:{id:"u1",email:"student@example.com",user_metadata:{display_name:"Student"}}};
  const confirmed = await check("", logged);
  assert.strictEqual(confirmed.elems.get("accountSignedIn").hidden,false);
  assert.strictEqual(confirmed.elems.get("accountAuthContent").hidden,true);
  const reset=await check("?morphora_auth=recovery",logged);
  assert.strictEqual(reset.elems.get("accountDialog").hidden,false);
  assert.strictEqual(reset.elems.get("accountAuthContent").hidden,false);
  assert.strictEqual(reset.elems.get("accountSignedIn").hidden,true);
  assert.strictEqual(reset.elems.get("accountRecoveryForm").hidden,false);
  const expired=await check("?morphora_auth=recovery#error=access_denied&error_code=otp_expired",null);
  assert.strictEqual(expired.elems.get("accountDialog").hidden,false);
  assert.strictEqual(expired.elems.get("accountResetForm").hidden,false);
  assert.strictEqual(expired.elems.get("accountStatus").textContent,"account.authLinkExpired");
  const emitted=await check("",null,"PASSWORD_RECOVERY");
  assert.strictEqual(emitted.elems.get("accountRecoveryForm").hidden,false);
  assert.strictEqual(emitted.elems.get("accountSignedIn").hidden,true);
  console.log("MORPHORA account recovery UI contract test");
  console.log("✓ Signed-in profile is visible on ordinary sign-in");
  console.log("✓ Recovery callback explicitly overrides authenticated profile");
  console.log("✓ Expired reset links show an error and new reset request form");
  console.log("✓ Live PASSWORD_RECOVERY auth event opens the new-password form");
})().catch((error)=>{console.error(error);process.exit(1);});
