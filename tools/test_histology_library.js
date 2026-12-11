const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
const moduleApi=require(path.join(root,'histology/histology-cloud-library.js'));
assert(moduleApi.validId('hueso-1'));assert(moduleApi.validId('48515-2'));
for (const id of ['../admin','HUESO-1','evil?x=3','', 'a'.repeat(66)])assert(!moduleApi.validId(id));
assert.equal(moduleApi.descriptor('hueso-4'),'https://morphora-histology-gateway.martin-fuentesvet.workers.dev/slides/hueso-4/slide.dzi');
assert.equal(moduleApi.descriptor('hueso-4',true),'https://morphora-histology-gateway.martin-fuentesvet.workers.dev/admin/check/slides/hueso-4/slide.dzi');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'histology/catalog.json'),'utf8'));
for(const slide of catalog.slides){assert(moduleApi.validId(slide.id));assert(fs.existsSync(path.join(root,slide.manifest)));}
const sql=fs.readFileSync(path.join(root,'database/migrations/202612110002_v5_2_histology_library.sql'),'utf8');
for(const part of ['enable row level security','morphora_histology_save_draft','morphora_histology_publish','morphora_histology_rollback','morphora_atlas_is_editor'])assert(sql.includes(part));
const menu=fs.readFileSync(path.join(root,'histology/histology-menu.js'),'utf8');
const viewer=fs.readFileSync(path.join(root,'histology/histology-poc.js'),'utf8');
assert(menu.includes('MorphoraHistologyLibrary?.listPublished'));
assert(viewer.includes('MorphoraHistologyLibrary?.getPublished'));
assert(viewer.includes("mode:'hosted'"));
console.log('PASS V5.2 Histology Library Manager architecture and contracts');
