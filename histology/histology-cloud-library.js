(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MorphoraHistologyLibrary = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const GATEWAY = 'https://morphora-histology-gateway.martin-fuentesvet.workers.dev';
  function validId(id) { return typeof id === 'string' && id.length <= 65 && ID.test(id); }
  function descriptor(id, admin = false) {
    if (!validId(id)) throw new Error('Invalid slide ID');
    return `${GATEWAY}/${admin ? 'admin/check/slides' : 'slides'}/${id}/slide.dzi`;
  }
  async function client(required = false) {
    await root.MorphoraBackend?.ready;
    const api = root.MorphoraBackend?.getClient?.();
    if (required && !api) throw new Error('Supabase is unavailable.');
    return api || null;
  }
  function unwrap(result) { if (result?.error) throw new Error(result.error.message || 'Histology cloud request failed'); return result?.data ?? null; }
  async function isEditor() {
    const api = await client();
    if (!api) return false;
    const user = await api.auth.getUser();
    if (user.error || !user.data?.user) return false;
    return Boolean(unwrap(await api.rpc('morphora_atlas_is_editor')));
  }
  async function listPublished() {
    const api = await client();
    if (!api) return [];
    return unwrap(await api.from('morphora_histology_published').select('id,document,revision,published_at').order('id')) || [];
  }
  async function getPublished(id) {
    if (!validId(id)) return null;
    const api = await client();
    if (!api) return null;
    return unwrap(await api.from('morphora_histology_published').select('id,document,revision,published_at').eq('id',id).maybeSingle());
  }
  async function getDraft(id) {
    if (!validId(id)) throw new Error('Invalid slide ID');
    const api = await client(true);
    return unwrap(await api.from('morphora_histology_drafts').select('id,document,base_revision,updated_at,updated_by').eq('id',id).maybeSingle());
  }
  async function listDrafts() {
    const api = await client(true);
    return unwrap(await api.from('morphora_histology_drafts').select('id,base_revision,updated_at,updated_by').order('id')) || [];
  }
  async function saveDraft(id, document, revision) {
    if (!validId(id) || !Number.isInteger(revision) || revision < 0) throw new Error('Invalid draft arguments');
    const api = await client(true);
    return unwrap(await api.rpc('morphora_histology_save_draft',{p_id:id,p_document:document,p_expected_revision:revision}));
  }
  async function publish(id, revision) {
    if (!validId(id) || !Number.isInteger(revision) || revision < 0) throw new Error('Invalid publish arguments');
    const api = await client(true);
    return unwrap(await api.rpc('morphora_histology_publish',{p_id:id,p_expected_revision:revision}));
  }
  async function revisions(id) {
    if (!validId(id)) throw new Error('Invalid slide ID');
    const api = await client(true);
    return unwrap(await api.from('morphora_histology_revisions').select('revision,published_at').eq('id',id).order('revision',{ascending:false}).limit(40)) || [];
  }
  async function rollback(id, target, expected) {
    if (!validId(id)) throw new Error('Invalid slide ID');
    const api = await client(true);
    return unwrap(await api.rpc('morphora_histology_rollback',{p_id:id,p_target_revision:target,p_expected_revision:expected}));
  }
  function assertDocument(doc,id,{allowIncomplete=false}={}) {
    if (!validId(id) || !doc || typeof doc !== 'object' || doc.catalog?.id !== id || doc.manifest?.id !== id) throw new Error('Slide document IDs are inconsistent');
    if (doc.catalog?.manifest !== `histology/slides/${id}.json`) throw new Error('Invalid manifest path');
    if (doc.manifest?.delivery?.hosted?.descriptorUrl !== descriptor(id)) throw new Error('Invalid descriptor URL');
    const { width, height, tileSize } = doc.manifest.image || {};
    if (![width,height,tileSize].every(x => Number.isInteger(x) && x >= 0) || tileSize < 64 || (!allowIncomplete && (width < 1 || height < 1))) throw new Error('Image geometry missing');
    if (!doc.catalog.title?.en || !doc.catalog.title?.es) throw new Error('Bilingual titles required');
    return doc;
  }
  async function verifyDzi(id, {token, expectedWidth, expectedHeight} = {}) {
    if (!validId(id)) throw new Error('Invalid slide ID');
    if (!token) throw new Error('Sign in before verifying private slides');
    const base=descriptor(id,true);
    const headers = {Authorization:`Bearer ${token}`};
    const response = await fetch(base,{headers,cache:'no-store'});
    if (!response.ok) throw new Error(`DZI descriptor HTTP ${response.status}`);
    const source = root.MorphoraHistologySource;
    if (!source) throw new Error('DZI parser unavailable');
    const info=source.parseDziDescriptor(await response.text(),base);
    if (expectedWidth && Number(expectedWidth)!==info.Width || expectedHeight && Number(expectedHeight)!==info.Height) {
      throw new Error(`Image dimensions mismatch: uploaded ${info.Width}×${info.Height}, metadata ${expectedWidth}×${expectedHeight}`);
    }
    // Check at the coarsest and highest tile level. Never trust just a 200 descriptor.
    const probes = [source.tileUrl(info,0,0,0), source.tileUrl(info,info.MaxZoomLevel,0,0)];
    for (const tileUrl of probes) {
      const adminTile = tileUrl.replace(`${GATEWAY}/admin/check/slides/`,`${GATEWAY}/admin/check/slides/`);
      const tile=await fetch(adminTile,{headers,cache:'no-store'});
      if(!tile.ok) throw new Error(`Tile HTTP ${tile.status} at zoom ${tileUrl.split('/').slice(-2).join('/')}`);
      if (!String(tile.headers.get('content-type') || '').startsWith('image/')) throw new Error('Tile response is not an image');
    }
    return info;
  }
  return Object.freeze({GATEWAY,validId,descriptor,client,isEditor,listPublished,getPublished,getDraft,listDrafts,saveDraft,publish,revisions,rollback,assertDocument,verifyDzi});
});
