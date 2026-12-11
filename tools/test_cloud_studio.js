'use strict';
// V5.1 cloud content smoke tests with a fake Supabase client. No network needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname, '../backend/atlas-publishing.js'), 'utf8');

function makeEnvironment({published = null, editor = true, noClient = false, failRead = false} = {}) {
  const requests = [];
  const api = {
    auth: {async getUser() {return {data:{user:{id:'test-user'}},error:null};}},
    from(table) {
      const state = {table,where:null};
      return {
        select(cols) {state.select=cols;return this;},
        eq(field,value) {state.where={field,value};return this;},
        order() {return this;}, limit() {return {then(resolve){resolve({data:[{revision:1,published_at:'2026-12-11'}],error:null});}};},
        async maybeSingle() {
          requests.push(['read',table,state.where]);
          if (failRead) return {data:null,error:{message:'Database offline'}};
          if (table==='morphora_atlas_published') return {data:published,error:null};
          if (table==='morphora_atlas_drafts') return {data:null,error:null};
          throw new Error('Unexpected table');
        }
      };
    },
    async rpc(fn,args){requests.push(['rpc',fn,args]);
      if(fn==='morphora_atlas_is_editor') return {data:editor,error:null};
      if(fn==='morphora_atlas_save_draft') return {data:{base_revision:args.p_expected_revision},error:null};
      if(fn==='morphora_atlas_publish_batch') return {data:args.p_documents.map(x=>({path:x.path,revision:x.expected_revision+1})),error:null};
      if(fn==='morphora_atlas_rollback') return {data:{revision:args.p_expected_revision+1},error:null};
      throw Error(fn);
    }
  };
  const win = {MorphoraBackend:{ready:Promise.resolve(),getClient:()=>noClient?null:api},console};
  vm.runInNewContext(script,{window:win,console,setTimeout,clearTimeout});
  return {cloud:win.MorphoraAtlasPublishing,requests};
}
(async()=>{
 const p='data/views/dog-skull-lateral.json';
 const absent=makeEnvironment({published:null});
 assert.equal((await absent.cloud.loadPublishedOrStatic(p,async()=>({id:'fallback'}))).id,'fallback');
 assert.equal(absent.cloud.knownRevision(p),0);
 const live=makeEnvironment({published:{revision:3,content:{id:'from-cloud'},published_at:'2026-12-11'}});
 assert.equal((await live.cloud.loadPublishedOrStatic(p,async()=>({id:'fallback'}))).id,'from-cloud');
 assert.equal(live.cloud.knownRevision(p),3);
 assert.equal(await live.cloud.isEditor(),true);
 await live.cloud.saveDraft(p,{id:'from-cloud'},3);
 assert.equal(live.requests.find(x=>x[1]==='morphora_atlas_save_draft')[2].p_expected_revision,3);
 const published=await live.cloud.publish([{path:p,expectedRevision:3}]);
 assert.equal(published[0].revision,4);
 assert.equal(live.cloud.knownRevision(p),4);
 const restored=await live.cloud.rollback(p,1,4);
 assert.equal(restored.revision,5);
 assert.equal(live.cloud.knownRevision(p),5);
 const offline=makeEnvironment({failRead:true});
 assert.equal((await offline.cloud.loadPublishedOrStatic(p,async()=>({id:'offline'}))).id,'offline');
 const noAuth=makeEnvironment({editor:false});
 assert.equal(await noAuth.cloud.isEditor(),false);
 const noBackend=makeEnvironment({noClient:true});
 assert.equal((await noBackend.cloud.loadPublishedOrStatic(p,async()=>({id:'offline'}))).id,'offline');
 assert.equal(await noBackend.cloud.isEditor(),false);
 assert.equal(live.cloud.validPath('data/views/dog-skull-dorsal.json'),true);
 assert.equal(live.cloud.validPath('data/views/../../secrets.json'),false);
 await assert.rejects(()=>live.cloud.saveDraft('data/views/../wrong.json',{},0),/does not support/);
 console.log('MORPHORA Cloud Studio V5.1: module, fallback, editor, draft, publish, rollback, paths ✓');
})().catch(e=>{console.error(e);process.exit(1)});
