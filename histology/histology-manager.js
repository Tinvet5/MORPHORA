(() => {
 'use strict';
 const Library=window.MorphoraHistologyLibrary;
 const $=id=>document.getElementById(id);
 const FIELDS=['collection','category','preview','titleEs','titleEn','subtitleEs','subtitleEn','speciesEs','speciesEn','systemEs','systemEn','organEs','organEn','stainEs','stainEn','mpp','magnification','width','height','tileSize','identification'];
 let staticEntries=[], published=new Map(), drafts=[], selectedId='', revision=0, currentDoc=null, baseDoc=null, verified=false, busy=false;
 const clone=v=>JSON.parse(JSON.stringify(v));
 const get=id=>$(id)?.value?.trim()||'';
 const bi=(es,en)=>({es,en});
 function feedback(message,error=false){$('feedback').textContent=message;$('feedback').dataset.error=String(error);}
 function ready(flag){$('publish').disabled=!flag;}
 function verifiedState(ok,message){verified=ok;$('verifyStatus').textContent=message;$('verifyStatus').dataset.ok=String(ok);ready(ok&&!busy);}
 function put(id,value){if($(id))$(id).value=String(value??'');}
 function defaultDoc(id){
   const label=bi('Por confirmar','To be confirmed');
   return {catalog:{id,manifest:`histology/slides/${id}.json`,status:'available',category:'unclassified',collection:'bone',identificationStatus:'pending',species:'unknown',system:'musculoskeletal',organ:'bone',stain:'unconfirmed',preview:'bone',title:bi('Nueva lámina','New slide'),subtitle:bi('Identificación pendiente.','Identification pending.'),speciesLabel:label,systemLabel:bi('Tejido óseo','Bone tissue'),organLabel:bi('Hueso','Bone'),categoryLabel:bi('Colección ósea','Bone collection'),stainLabel:bi('Tinción pendiente','Stain pending'),nativeMagnification:40,micrometresPerPixel:0.267857,width:0,height:0,viewerHref:`histology-poc.html?slide=${id}`},
   manifest:{schemaVersion:3,id,title:bi('Nueva lámina','New slide'),subtitle:bi('Identificación pendiente.','Identification pending.'),classification:{branch:'unclassified',species:{id:'unknown',...label},system:{id:'musculoskeletal',...bi('Tejido óseo','Bone tissue')},organ:{id:'bone',...bi('Hueso','Bone')},diagnosis:bi('Identificación pendiente','Pending'),stain:{id:'unconfirmed',...bi('Tinción pendiente','Stain pending')}},delivery:{mode:'hosted',hosted:{type:'dzi',descriptorUrl:Library.descriptor(id),barcodeUrl:''},fallback:{type:'pma-start'}},source:{type:'pma-start',serverUrl:'http://127.0.0.1:54001/',slidePath:'',sessionId:'SDK.Python'},image:{width:0,height:0,tileSize:512,micrometresPerPixelX:0.267857,micrometresPerPixelY:0.267857,layers:1,channels:1,format:'Motic MDSX'},objective:{nativeMagnification:40,presets:[5,10,20,40]},associatedImages:{thumbnail:false,barcode:false},structures:[]}};
 }
 function valuesFromDoc(doc){
   const c=doc.catalog,m=doc.manifest;
   const values={collection:c.collection,category:c.category,preview:c.preview,titleEs:c.title?.es,titleEn:c.title?.en,subtitleEs:c.subtitle?.es,subtitleEn:c.subtitle?.en,speciesEs:c.speciesLabel?.es,speciesEn:c.speciesLabel?.en,systemEs:c.systemLabel?.es,systemEn:c.systemLabel?.en,organEs:c.organLabel?.es,organEn:c.organLabel?.en,stainEs:c.stainLabel?.es,stainEn:c.stainLabel?.en,mpp:m.image?.micrometresPerPixelX,magnification:m.objective?.nativeMagnification,width:m.image?.width,height:m.image?.height,tileSize:m.image?.tileSize,identification:c.identificationStatus};
   for (const key of FIELDS)put(key,values[key]);
 }
 function populateDocument({allowIncomplete=false}={}){
   const id=selectedId;
   if (!Library.validId(id))throw Error('Invalid slide ID');
   const doc=clone(baseDoc||defaultDoc(id));const c=doc.catalog,m=doc.manifest;
   c.id=id;c.manifest=`histology/slides/${id}.json`;c.status='available';c.collection=get('collection')||'bone';c.category=get('category');c.preview=get('preview');c.identificationStatus=get('identification');
   c.title=bi(get('titleEs'),get('titleEn'));c.subtitle=bi(get('subtitleEs'),get('subtitleEn'));
   c.speciesLabel=bi(get('speciesEs'),get('speciesEn'));c.systemLabel=bi(get('systemEs'),get('systemEn'));c.organLabel=bi(get('organEs'),get('organEn'));c.stainLabel=bi(get('stainEs'),get('stainEn'));
   c.categoryLabel=bi(c.category==='histopathology'?'Histopatología':c.category==='normal'?'Histología normal':'Colección ósea',c.category==='histopathology'?'Histopathology':c.category==='normal'?'Normal histology':'Bone collection');
   const mpp=Number(get('mpp')),mag=Number(get('magnification')),width=Number(get('width')),height=Number(get('height')),tileSize=Number(get('tileSize'));
   if(![mpp,mag,tileSize].every(x=>Number.isFinite(x)&&x>0) || ![width,height].every(x=>Number.isFinite(x)&&x>=(allowIncomplete?0:1))) throw Error('Enter valid image dimensions, resolution, and magnification');
   if(![width,height,tileSize,mag].every(Number.isInteger))throw Error('Dimensions, tile size, and magnification must be integers');
   c.micrometresPerPixel=mpp;c.nativeMagnification=mag;c.width=width;c.height=height;c.viewerHref=`histology-poc.html?slide=${id}`;
   m.id=id;m.title=clone(c.title);m.subtitle=clone(c.subtitle);m.delivery={mode:'hosted',hosted:{type:'dzi',descriptorUrl:Library.descriptor(id),barcodeUrl:''},fallback:{type:'pma-start'}};
   // Never publish the author's local machine paths in cloud metadata.
   m.source={type:'pma-start',serverUrl:'http://127.0.0.1:54001/',slidePath:'',sessionId:'SDK.Python'};
   m.image={...m.image,width,height,tileSize,micrometresPerPixelX:mpp,micrometresPerPixelY:mpp};
   m.objective={...m.objective,nativeMagnification:mag};
   m.classification={...m.classification,branch:c.category,species:{...(m.classification?.species||{}),...c.speciesLabel},system:{...(m.classification?.system||{}),...c.systemLabel},organ:{...(m.classification?.organ||{}),...c.organLabel},stain:{...(m.classification?.stain||{}),...c.stainLabel}};
   m.structures=Array.isArray(m.structures)?m.structures:[];
   return Library.assertDocument(doc,id,{allowIncomplete});
 }
 function renderList(){
   const all=new Map(staticEntries.map(c=>[c.id,{id:c.id,doc:null,published:false}]));
   for(const row of published.values())all.set(row.id,{id:row.id,doc:row.document,published:true});
   for(const row of drafts)if(!all.has(row.id))all.set(row.id,{id:row.id,doc:null,published:false,draft:true});
   $('slideList').replaceChildren();
   for(const item of [...all.values()].sort((a,b)=>a.id.localeCompare(b.id))){
      const b=document.createElement('button');b.type='button';b.dataset.current=String(item.id===selectedId);
      const name=item.doc?.catalog?.title?.es||staticEntries.find(c=>c.id===item.id)?.title?.es||item.id;
      b.textContent=`${name} · ${item.id}`;const small=document.createElement('small');small.textContent=item.published?'● Cloud published':item.draft?'◌ Draft':'○ Local manifest only';b.append(small);
      b.addEventListener('click',()=>select(item.id));$('slideList').append(b);
   }
 }
 async function refresh(){
   const response=await fetch('histology/catalog.json',{cache:'no-store'});if(!response.ok)throw Error('Static slide catalog unavailable');
   staticEntries=(await response.json()).slides||[];
   const [rows,cloudDrafts]=await Promise.all([Library.listPublished(),Library.listDrafts()]);
   published=new Map(rows.map(r=>[r.id,r]));drafts=cloudDrafts;renderList();
 }
 async function select(id){
   if(!Library.validId(id))return;
   selectedId=id;verifiedState(false,'Not verified in this session.');
   try{
     const row=published.get(id);revision=Number(row?.revision||0);
     if(row?.document){baseDoc=clone(row.document);}else{
       const c=staticEntries.find(x=>x.id===id);
       if(c){const res=await fetch(c.manifest,{cache:'no-store'});if(!res.ok)throw Error(`Local manifest HTTP ${res.status}`);baseDoc={catalog:clone(c),manifest:await res.json()};}
       else baseDoc=defaultDoc(id);
     }
     baseDoc.manifest.delivery={mode:'hosted',hosted:{type:'dzi',descriptorUrl:Library.descriptor(id),barcodeUrl:''},fallback:{type:'pma-start'}};
     valuesFromDoc(baseDoc);put('slideId',id);$('slideId').readOnly=true;
     $('selectedSlideHeading').textContent=baseDoc.catalog.title?.es||id;
     $('revisionStatus').textContent=`Published revision ${revision}`;
     $('r2Path').textContent=`${id}/slide.dzi · ${id}/slide_files/`;
     $('r2Url').textContent=Library.descriptor(id);
     await loadRevisions();renderList();feedback(`Loaded ${id}. Verify R2, save a draft, and publish when ready.`);
   }catch(e){feedback(e.message,true);}
 }
 async function loadRevisions(){
   const rows=await Library.revisions(selectedId),select=$('revisionSelect');select.replaceChildren();
   const empty=new Option('Choose a previous revision','');select.add(empty);
   for(const r of rows)select.add(new Option(`v${r.revision} — ${new Date(r.published_at).toLocaleString()}`,String(r.revision)));
   $('rollback').disabled=true;
 }
 async function job(operation){if(busy)return;busy=true;ready(false);try{await operation();}catch(e){feedback(e?.message||String(e),true);}finally{busy=false;ready(verified);}}
 async function verify(){
   await job(async()=>{
     if(!selectedId)throw Error('Select a slide');
     const doc=populateDocument();
     const api=await Library.client(true);const response=await api.auth.getSession();
     const token=response.data?.session?.access_token;
     verifiedState(false,'Checking descriptor and tile endpoints…');
     const info=await Library.verifyDzi(selectedId,{token,expectedWidth:doc.manifest.image.width,expectedHeight:doc.manifest.image.height});
     if(info.TileSize!==doc.manifest.image.tileSize)throw Error('Tile size differs from registered metadata');
     verifiedState(true,`✓ R2 ready: ${info.Width} × ${info.Height}, tiles ${info.TileSize}px; descriptor + two tile levels reachable.`);
     feedback(`Private R2 source verified for ${selectedId}. Save your draft and publish.`);
   });
 }
 async function save(){await job(async()=>{
   if(!selectedId)throw Error('Select a slide');
   const doc=populateDocument({allowIncomplete:true});
   await Library.saveDraft(selectedId,doc,revision);currentDoc=doc;
   feedback(`Cloud draft saved for ${selectedId}. This has not been published.`);
   drafts=await Library.listDrafts();renderList();
 });}
 async function loadDraft(){await job(async()=>{
   if(!selectedId)throw Error('Select a slide');const row=await Library.getDraft(selectedId);
   if(!row)throw Error('No cloud draft exists');
   if(Number(row.base_revision)!==revision)throw Error('Draft is outdated. Reload published slide.');
   baseDoc=clone(row.document);valuesFromDoc(baseDoc);verifiedState(false,'Draft loaded. Please re-verify tiles before publishing.');
   feedback(`Loaded saved cloud draft for ${selectedId}.`);
 });}
 async function publish(){await job(async()=>{
   if(!verified)throw Error('Verify this R2 slide before publishing');
   if(!currentDoc)throw Error('Save your cloud draft before publishing');
   const latest=populateDocument();if(JSON.stringify(latest)!==JSON.stringify(currentDoc))throw Error('Unsaved changes detected. Save cloud draft and verify again.');
   const result=await Library.publish(selectedId,revision);
   feedback(`✓ ${selectedId} published as revision ${result.revision}. The library will now load cloud metadata.`);
   verifiedState(false,'Published. Verify again before your next publication.');currentDoc=null;
   await refresh();await select(selectedId);
 });}
 async function rollback(){await job(async()=>{
   const target=Number(get('revisionSelect'));
   if(!target||!confirm(`Restore published revision ${target} of ${selectedId}? This creates a new revision.`))return;
   const result=await Library.rollback(selectedId,target,revision);
   feedback(`Restored ${selectedId} as revision ${result.revision}.`);await refresh();await select(selectedId);
 });}
 function bind(){
   $('verifySlide').addEventListener('click',verify);$('saveDraft').addEventListener('click',save);$('publish').addEventListener('click',publish);$('loadDraft').addEventListener('click',loadDraft);$('rollback').addEventListener('click',rollback);
   $('revisionSelect').addEventListener('change',()=>{$('rollback').disabled=!get('revisionSelect');});
   $('refreshList').addEventListener('click',()=>job(async()=>{await refresh();feedback('Cloud library refreshed.');}));
   $('newSlide').addEventListener('click',()=>{
      const id=prompt('New R2 slide folder ID (lowercase, e.g. hueso-6):')?.trim();if(!id)return;
      if(!Library.validId(id)){feedback('Use lowercase letters, numbers and hyphens only.',true);return;}
      if(published.has(id)||staticEntries.some(x=>x.id===id)){feedback('This slide already exists. Select it from the list.',true);return;}
      select(id);
   });
   for(const key of FIELDS)$(key).addEventListener('input',()=>{verifiedState(false,'Metadata changed; re-verify R2 source.');currentDoc=null;});
 }
 async function init(){
   bind();try{
     if(!await Library.isEditor())throw Error('Unauthorized. Log in to an editor account.');
     $('accessStatus').textContent='✓ Authorized MORPHORA editor';$('managerWorkspace').hidden=false;
     await refresh();if(staticEntries[0])await select('hueso-4');
   }catch(e){$('accessStatus').textContent='Editor access not available';$('accessError').hidden=false;feedback(e.message,true);}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
