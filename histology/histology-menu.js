/* MORPHORA V5.2.4 — public-read Histology previews for published slides.
   Favorites remain account-scoped on this device; cloud sync remains opt-in. */
(() => {
  'use strict';
  const CATALOG_URL='histology/catalog.json';
  const Data=window.MorphoraHistologyLibraryData;
  const COPY={
    en:{
      moduleKicker:'Microscopic atlas',moduleName:'Histology',anatomy:'Anatomy',heroPill:'MORPHORA · Histology',heroEyebrow:'A new scale of learning',
      heroTitle:'Explore tissue from architecture to cellular detail.',heroBody:'Navigate digitized histological specimens at true whole-slide scale, with a learning environment designed specifically for microscopy.',exploreSlides:'Explore slides',
      libraryEyebrow:'THE SPECIMEN LIBRARY',libraryTitle:'Every slide, a new discovery.',libraryBody:'Explore curated collections, return to your favorites, and dive into whole-slide microscopy.',slides:'slides',species:'confirmed species',stain:'confirmed stain',
      searchPlaceholder:'Search specimens, tissue, collections…',filterAll:'All',filterNormal:'Normal histology',filterPathology:'Histopathology',filterBone:'Bone collection',loading:'Loading microscopic library…',
      collectionEyebrow:'EXPLORE COLLECTION',boneTitle:'Bone tissue',lymphTitle:'Lymphatic tissue',collectionSlides:'slides',
      viewAll:'All specimens',viewFavorites:'Favorites',viewRecent:'Recently opened',localCollectionsHint:'Your collections stay on this device',
      sortLabel:'Sort by',sortRecommended:'Featured first',sortAlphabetical:'Name A–Z',sortCollection:'Collection',
      emptyTitle:'No slides match this view.',emptyBody:'Try another search or collection.',emptyFavorites:'Save a specimen using the heart to find it here.',emptyRecent:'Open a specimen to see it here next time.',clearFilters:'Show all specimens',
      branchesEyebrow:'Growing microscopic atlas',branchesTitle:'Built to expand with every new specimen.',normalLabel:'Normal histology',normalTitle:'Learn the healthy microscopic blueprint.',normalBody:'Organized tissue architecture, cell types and normal microscopic landmarks.',comingSoon:'Growing soon',pathLabel:'Histopathology',pathTitle:'See how disease changes tissue.',pathBody:'Lesions, inflammation and pathological patterns explored directly on whole-slide specimens.',availableNow:'Available now',
      footerCopy:'Explore. Learn. Understand.',footerModule:'Histology · Library v5.2.3',open:'Explore slide',pending:'Identification pending',
      cloudLocal:'Guest · Local',cloudSynced:'Cloud synced',cloudSyncing:'Syncing…',cloudOffline:'Offline · saved locally',cloudAttention:'Sync needs attention',cloudSignIn:'Sign in from the MORPHORA home screen to sync Histology workspaces across devices.',
      details:'Details',favorite:'Add to favorites',unfavorite:'Remove from favorites',favoriteShort:'Save',unfavoriteShort:'Saved',unavailable:'Cloud version coming soon',
      previewPlaceholder:'Specimen artwork',previewReal:'Actual slide preview',previewPrivate:'Preview available for published slides',
      resultOne:'specimen',resultMany:'specimens',detailSpecies:'Species',detailTissue:'Tissue',detailStain:'Stain',detailNotice:'Some scientific identification details are still being confirmed.',detailFavorite:'Save to favorites',detailUnfavorite:'Remove favorite',detailBack:'Close details'
    },
    es:{
      moduleKicker:'Atlas microscópico',moduleName:'Histología',anatomy:'Anatomía',heroPill:'MORPHORA · Histología',heroEyebrow:'Una nueva escala de aprendizaje',
      heroTitle:'Explora el tejido desde su arquitectura hasta el detalle celular.',heroBody:'Navega preparaciones histológicas digitalizadas a escala de lámina completa, en un entorno de aprendizaje diseñado específicamente para microscopía.',exploreSlides:'Explorar láminas',
      libraryEyebrow:'BIBLIOTECA DE MUESTRAS',libraryTitle:'Cada lámina, un descubrimiento.',libraryBody:'Explora colecciones, vuelve a tus favoritos y descubre la microscopía de lámina completa.',slides:'láminas',species:'especies confirmadas',stain:'tinción confirmada',
      searchPlaceholder:'Buscar muestras, tejidos, colecciones…',filterAll:'Todo',filterNormal:'Histología normal',filterPathology:'Histopatología',filterBone:'Colección ósea',loading:'Cargando biblioteca microscópica…',
      collectionEyebrow:'EXPLORAR COLECCIÓN',boneTitle:'Tejido óseo',lymphTitle:'Tejido linfático',collectionSlides:'láminas',
      viewAll:'Todas las muestras',viewFavorites:'Favoritos',viewRecent:'Vistas recientemente',localCollectionsHint:'Tus colecciones se guardan en este dispositivo',
      sortLabel:'Ordenar',sortRecommended:'Destacados primero',sortAlphabetical:'Nombre A–Z',sortCollection:'Colección',
      emptyTitle:'No hay láminas que coincidan.',emptyBody:'Prueba otra búsqueda o colección.',emptyFavorites:'Guarda una muestra con el corazón para encontrarla aquí.',emptyRecent:'Abre una muestra para verla aquí la próxima vez.',clearFilters:'Ver todas las muestras',
      branchesEyebrow:'Atlas microscópico en crecimiento',branchesTitle:'Diseñado para crecer con cada nuevo espécimen.',normalLabel:'Histología normal',normalTitle:'Aprende la arquitectura microscópica sana.',normalBody:'Arquitectura tisular organizada, tipos celulares y referencias microscópicas normales.',comingSoon:'En crecimiento',pathLabel:'Histopatología',pathTitle:'Observa cómo la enfermedad modifica el tejido.',pathBody:'Lesiones, inflamación y patrones patológicos explorados directamente en preparaciones de lámina completa.',availableNow:'Disponible',
      footerCopy:'Explora. Aprende. Comprende.',footerModule:'Histología · Biblioteca v5.2.3',open:'Explorar lámina',pending:'Identificación pendiente',
      cloudLocal:'Invitado · Local',cloudSynced:'Sincronizado',cloudSyncing:'Sincronizando…',cloudOffline:'Sin conexión · guardado local',cloudAttention:'La sincronización requiere atención',cloudSignIn:'Inicia sesión desde la página principal de MORPHORA para sincronizar espacios de Histología.',
      details:'Detalles',favorite:'Añadir a favoritos',unfavorite:'Quitar de favoritos',favoriteShort:'Guardar',unfavoriteShort:'Guardado',unavailable:'Próximamente en la nube',
      previewPlaceholder:'Arte ilustrativo',previewReal:'Vista real de la lámina',previewPrivate:'Vista previa para láminas publicadas',
      resultOne:'muestra',resultMany:'muestras',detailSpecies:'Especie',detailTissue:'Tejido',detailStain:'Tinción',detailNotice:'Algunos detalles de identificación científica todavía están pendientes de confirmación.',detailFavorite:'Guardar en favoritos',detailUnfavorite:'Quitar favorito',detailBack:'Cerrar detalles'
    }
  };
  const $=id=>document.getElementById(id);
  const els={};
  let catalog={slides:[]},activeFilter='all',activeView='all',sortMode='curated',query='',
      language=loadLanguage(),favorites=[],recent=[],account='guest',selectedId=null,lastFocus=null;
  const thumbUrls=new Map(),thumbJobs=new Map(),thumbErrors=new Set();
  let thumbnailObserver=null,authListener=null,loadSequence=0,cloudSequence=0,libraryLoaded=false;
  function safeStorageGet(k){try{return localStorage.getItem(k);}catch(_){return null;}}
  function safeStorageSet(k,v){try{localStorage.setItem(k,v);}catch(_){/* privacy/localStorage denied */}}
  function prefKey(){return `morphora:histology:library:v1:${account}`;}
  function readPrefs(){const prefs=Data.restore(safeStorageGet(prefKey()));favorites=prefs.favorites;recent=prefs.recent;}
  function savePrefs(){safeStorageSet(prefKey(),JSON.stringify({favorites,recent}));}
  function loadLanguage(){const lang=safeStorageGet('morphora:language');return lang==='en'||lang==='es'?lang:'en';}
  function effectiveTheme(){const theme=safeStorageGet('morphora:theme');return theme==='light'||theme==='dark'?theme:(window.matchMedia?.('(prefers-color-scheme: light)')?.matches?'light':'dark');}
  function applyTheme(theme=effectiveTheme()){
    document.documentElement.dataset.theme=theme;
    $('themeIcon').textContent=theme==='light'?'☀':'☾';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#fff8fb':'#1c0d1b');
  }
  function tr(k){return COPY[language]?.[k]||COPY.en[k]||k;}
  function text(v){return Data.display(v,language);}
  function applyCopy(){
    document.documentElement.lang=language;$('languageCode').textContent=language.toUpperCase();
    document.querySelectorAll('[data-copy]').forEach(el=>{el.textContent=tr(el.dataset.copy);});
    document.querySelectorAll('[data-placeholder]').forEach(el=>{el.placeholder=tr(el.dataset.placeholder);});
    $('closeDetailsButton').setAttribute('aria-label',tr('detailBack'));
    document.querySelector('.view-tabs')?.setAttribute('aria-label',language==='es'?'Vista de biblioteca':'Library view');
    $('librarySort').setAttribute('aria-label',language==='es'?'Ordenar muestras':'Sort specimens');
    render();
    if(selectedId)renderDetails();
  }
  function toggleLanguage(){language=language==='es'?'en':'es';safeStorageSet('morphora:language',language);applyCopy();}
  function toggleTheme(){const theme=document.documentElement.dataset.theme==='light'?'dark':'light';safeStorageSet('morphora:theme',theme);applyTheme(theme);}
  function findSlide(id){return catalog.slides.find(s=>s.id===id)||null;}
  function allowed(slide){const publicSite=['morphora.cl','www.morphora.cl'].includes(location.hostname);return Boolean(slide.cloudReady||(!publicSite&&!slide.cloudUnavailable));}
  function slideHref(slide){return `histology-poc.html?slide=${encodeURIComponent(slide.id)}`;}
  function saveVisit(id){if(!Data.validId(id))return;recent=Data.recordRecent(recent,id);savePrefs();}
  function toggleFavorite(id){favorites=Data.toggleFavorite(favorites,id);savePrefs();render();if(selectedId)renderDetails();}
  function favoriteButton(id){
    const active=favorites.includes(id);const btn=document.createElement('button');
    btn.type='button';btn.className=`favorite-button${active?' is-favorite':''}`;
    btn.setAttribute('aria-label',tr(active?'unfavorite':'favorite'));
    btn.setAttribute('aria-pressed',String(active));btn.title=tr(active?'unfavorite':'favorite');
    btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.6 5.6 0 0 0-7.9 0L12 5.5l-.9-.9a5.6 5.6 0 0 0-7.9 7.9l.9.9L12 21l7.9-8.5.9-.9a5.6 5.6 0 0 0 0-7.9Z"/></svg>';
    btn.addEventListener('click',()=>toggleFavorite(id));return btn;
  }
  function attachPhoto(frame,id){
    const url=thumbUrls.get(id);
    frame.querySelector('.slide-photo')?.remove();
    if(url){
      const img=document.createElement('img');img.className='slide-photo';img.alt='';img.src=url;
      frame.prepend(img);frame.classList.add('has-real-preview');
    } else frame.classList.remove('has-real-preview');
    const label=frame.querySelector('.preview-caption');if(label)label.textContent=tr(url?'previewReal': 'previewPlaceholder');
  }
  function slideCard(slide){
    const article=document.createElement('article');article.className='slide-card specimen-card';
    article.dataset.collection=slide.collection||'general';article.dataset.category=slide.category||'unclassified';article.dataset.id=slide.id;
    article.innerHTML=`
      <div class="slide-preview specimen-visual" aria-label="Specimen preview"><div class="preview-topline"><span class="category-badge"></span><span class="stain-badge"></span></div><span class="preview-caption"></span></div>
      <div class="slide-card-body"><span class="slide-overline"></span><h3></h3><p class="slide-subtitle"></p>
      <div class="slide-meta"><span class="meta-organ"></span><span class="meta-system"></span></div>
      <div class="slide-card-actions"><button class="details-button" type="button"></button><a class="open-slide"></a></div></div>`;
    const preview=article.querySelector('.slide-preview');
    preview.dataset.preview=['bone','pathology','histology'].includes(slide.preview)?slide.preview:'histology';
    const top=article.querySelector('.preview-topline');top.append(favoriteButton(slide.id));
    article.querySelector('.category-badge').textContent=text(slide.categoryLabel)||tr('pending');
    const stain=article.querySelector('.stain-badge');const stainKnown=slide.stain&&!['unknown','unconfirmed'].includes(slide.stain);
    stain.textContent=stainKnown?text(slide.stainLabel):'';stain.hidden=!stainKnown;
    article.querySelector('.slide-overline').textContent=slide.identificationStatus==='pending'?tr('pending'):text(slide.speciesLabel);
    article.querySelector('h3').textContent=text(slide.title);
    article.querySelector('.slide-subtitle').textContent=text(slide.subtitle);
    article.querySelector('.meta-organ').textContent=text(slide.organLabel);
    article.querySelector('.meta-system').textContent=text(slide.systemLabel);
    article.querySelector('.details-button').textContent=tr('details');
    article.querySelector('.details-button').addEventListener('click',()=>openDetails(slide.id));
    const link=article.querySelector('.open-slide');
    if(allowed(slide)){
      link.href=slideHref(slide);link.textContent=tr('open');link.setAttribute('aria-label',`${tr('open')}: ${text(slide.title)}`);
      link.addEventListener('click',()=>saveVisit(slide.id));
    }else{
      link.removeAttribute('href');link.setAttribute('aria-disabled','true');link.classList.add('is-unavailable');link.textContent=tr('unavailable');
    }
    attachPhoto(preview,slide.id);
    return article;
  }
  function renderStats(){
    const slides=catalog.slides||[];
    $('slideCount').textContent=String(slides.length);
    $('speciesCount').textContent=String(new Set(slides.map(s=>s.species).filter(v=>v&&v!=='unknown')).size);
    $('stainCount').textContent=String(new Set(slides.map(s=>s.stain).filter(v=>v&&v!=='unconfirmed'&&v!=='unknown')).size);
    const count=key=>slides.filter(s=>s.collection===key).length;
    $('boneCount').textContent=String(count('bone'));$('lymphCount').textContent=String(count('lymphatic'));
    $('favoriteCount').textContent=String(favorites.filter(id=>findSlide(id)).length);
    $('favoriteCount').hidden=!favorites.some(id=>findSlide(id));
    document.querySelector('[data-copy="slides"]').textContent=slides.length===1?(language==='es'?'lámina':'slide'):tr('slides');
  }
  function render(){
    if(!els.grid||!libraryLoaded)return;
    const slides=Data.select(catalog.slides,{query,filter:activeFilter,view:activeView,sort:sortMode,favorites,recent,language});
    thumbnailObserver?.disconnect();els.grid.replaceChildren(...slides.map(slideCard));
    els.empty.hidden=slides.length>0;els.grid.hidden=slides.length===0;
    $('libraryResultCount').textContent=`${slides.length} ${tr(slides.length===1?'resultOne':'resultMany')}`;
    $('libraryEmptyBody').textContent=tr(activeView==='favorites'&&!query&&activeFilter==='all'?'emptyFavorites':activeView==='recent'&&!query&&activeFilter==='all'?'emptyRecent':'emptyBody');
    document.querySelectorAll('[data-view]').forEach(button=>{
      const active=button.dataset.view===activeView;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
    });
    document.querySelectorAll('[data-filter]').forEach(button=>{
      const active=button.dataset.filter===activeFilter;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
    });
    document.querySelectorAll('[data-collection]').forEach(button=>button.classList.toggle('is-selected',activeFilter===`collection:${button.dataset.collection}`));
    renderStats();watchThumbnails();
  }
  function showPreviewOnVisible(element){
    const id=element.dataset.id;
    if(id&&Data.validId(id))loadThumbnail(id);
  }
  function watchThumbnails(){
    const cards=els.grid.querySelectorAll('.specimen-card');
    if('IntersectionObserver' in window){
      if(!thumbnailObserver)thumbnailObserver=new IntersectionObserver(entries=>{
        for(const entry of entries)if(entry.isIntersecting){thumbnailObserver.unobserve(entry.target);showPreviewOnVisible(entry.target);}
      },{rootMargin:'180px'});
      cards.forEach(card=>{if(!thumbUrls.has(card.dataset.id)&&!thumbErrors.has(card.dataset.id))thumbnailObserver.observe(card);});
    }else cards.forEach(showPreviewOnVisible);
  }
  function refreshPreview(id){
    document.querySelectorAll('.specimen-card').forEach(card=>{if(card.dataset.id===id)attachPhoto(card.querySelector('.slide-preview'),id);});
    if(selectedId===id)renderDetailPhoto();
  }
  function dropThumbnails(){
    thumbUrls.forEach(url=>URL.revokeObjectURL(url));thumbUrls.clear();thumbJobs.clear();thumbErrors.clear();
  }
  async function session(){
    const client=window.MorphoraBackend?.getClient?.();
    if(!client)return null;
    try{return (await client.auth.getSession()).data?.session||null;}catch(_){return null;}
  }
  async function loadThumbnail(id){
    const slide=findSlide(id),lib=window.MorphoraHistologyLibrary,source=window.MorphoraHistologySource;
    if(!slide?.cloudReady||!lib||!source||thumbUrls.has(id)||thumbErrors.has(id)||thumbJobs.has(id))return;
    const generation=loadSequence;
    const job=(async()=>{
      // The gateway checks the published registry before allowing public reads.
      // Never pass privileged Supabase tokens in public thumbnails.
      const descUrl=lib.descriptor(id);
      const desc=await fetch(descUrl,{cache:'no-store'});
      if(!desc.ok)throw new Error(`Descriptor ${desc.status}`);
      const info=source.parseDziDescriptor(await desc.text(),descUrl);
      const level=Data.previewLevel(info.TileSize);
      if(level===null)throw new Error('Unsupported tile size');
      const tile=await fetch(source.tileUrl(info,Math.min(level,info.MaxZoomLevel),0,0),{cache:'no-store'});
      if(!tile.ok||!String(tile.headers.get('content-type')||'').startsWith('image/'))throw new Error(`Preview ${tile.status}`);
      const blob=await tile.blob();
      if(blob.size>2_000_000)throw new Error('Thumbnail tile exceeded preview budget');
      if(generation!==loadSequence)return;
      const url=URL.createObjectURL(blob);thumbUrls.set(id,url);refreshPreview(id);
    })().catch(()=>{if(generation===loadSequence)thumbErrors.add(id);}).finally(()=>thumbJobs.delete(id));
    thumbJobs.set(id,job);return job;
  }
  function renderDetailPhoto(){
    const frame=$('detailImage');frame.querySelector('.slide-photo')?.remove();
    const url=thumbUrls.get(selectedId);
    if(url){const img=document.createElement('img');img.className='slide-photo';img.alt='';img.src=url;frame.prepend(img);frame.classList.add('has-real-preview');}
    else frame.classList.remove('has-real-preview');
    $('detailImageCaption').textContent=tr(url?'previewReal':'previewPlaceholder');
  }
  function renderDetails(){
    const slide=findSlide(selectedId);if(!slide)return;
    $('detailType').textContent=text(slide.categoryLabel);
    $('detailTitle').textContent=text(slide.title);$('detailSubtitle').textContent=text(slide.subtitle);
    $('detailSpeciesValue').textContent=text(slide.speciesLabel)||'—';
    $('detailTissueValue').textContent=text(slide.organLabel)||'—';
    $('detailStainValue').textContent=text(slide.stainLabel)||'—';
    $('detailCaveat').textContent=slide.identificationStatus==='confirmed'?'':tr('detailNotice');
    $('detailFavoriteButton').textContent=tr(favorites.includes(selectedId)?'detailUnfavorite':'detailFavorite');
    $('detailFavoriteButton').setAttribute('aria-pressed',String(favorites.includes(selectedId)));
    const link=$('detailOpenLink');
    if(allowed(slide)){
      link.href=slideHref(slide);link.classList.remove('is-unavailable');link.textContent=tr('open');
    }else{link.removeAttribute('href');link.classList.add('is-unavailable');link.textContent=tr('unavailable');}
    renderDetailPhoto();if(slide.cloudReady)loadThumbnail(slide.id);
  }
  function openDetails(id){
    if(!findSlide(id))return;lastFocus=document.activeElement;selectedId=id;
    renderDetails();$('slideDetailsOverlay').hidden=false;
    document.body.classList.add('detail-open');$('closeDetailsButton').focus();
  }
  function closeDetails(){
    if($('slideDetailsOverlay').hidden)return;
    $('slideDetailsOverlay').hidden=true;document.body.classList.remove('detail-open');
    const closingId=selectedId;selectedId=null;
    if(lastFocus?.isConnected)lastFocus.focus();
    else if(Data.validId(closingId||'')){
      const card=[...document.querySelectorAll('.specimen-card')].find(el=>el.dataset.id===closingId);
      card?.querySelector('.details-button')?.focus();
    }
  }
  async function updateCloudUi(detail=null){
    const button=$('libraryCloudButton'),label=$('libraryCloudText');if(!button||!label)return;
    let state=detail;
    if(!state){try{state=await window.MorphoraHistologySync?.status?.();}catch(_){state=null;}}
    const mode=state?.state||'local';button.dataset.state=mode;
    label.textContent=tr(mode==='synced'?'cloudSynced':mode==='syncing'?'cloudSyncing':mode==='offline'?'cloudOffline':mode==='attention'?'cloudAttention':'cloudLocal');
    button.title=state?.signedIn?(mode==='attention'?tr('cloudAttention'):tr('cloudSynced')):tr('cloudSignIn');
  }
  async function syncNow(){
    const service=window.MorphoraHistologySync;if(!service)return;
    const state=await service.status?.();if(!state?.signedIn){window.alert?.(tr('cloudSignIn'));await updateCloudUi(state);return;}
    const btn=$('libraryCloudButton');if(btn)btn.disabled=true;
    try{await updateCloudUi({...state,state:'syncing'});await service.synchronize?.({flush:true});}
    finally{if(btn)btn.disabled=false;await updateCloudUi();}
  }
  function resetView(){query='';$('searchInput').value='';activeView='all';activeFilter='all';sortMode='curated';$('librarySort').value='curated';render();}
  function bind(){
    $('themeButton').addEventListener('click',toggleTheme);$('libraryCloudButton')?.addEventListener('click',syncNow);
    $('languageButton').addEventListener('click',toggleLanguage);
    $('exploreSlidesButton').addEventListener('click',()=>$('slideCatalog').scrollIntoView({behavior:'smooth',block:'start'}));
    $('searchInput').addEventListener('input',e=>{query=e.target.value;render();});
    $('librarySort').addEventListener('change',e=>{sortMode=e.target.value;render();});
    $('resetCatalogButton').addEventListener('click',resetView);
    document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{activeView=btn.dataset.view;render();}));
    document.querySelectorAll('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>{activeFilter=btn.dataset.filter;render();}));
    document.querySelectorAll('[data-collection]').forEach(btn=>btn.addEventListener('click',()=>{
      activeView='all';activeFilter=activeFilter===`collection:${btn.dataset.collection}`?'all':`collection:${btn.dataset.collection}`;
      $('slideCatalog').scrollIntoView({behavior:'smooth',block:'start'});render();
    }));
    $('closeDetailsButton').addEventListener('click',closeDetails);
    $('slideDetailsOverlay').addEventListener('click',e=>{if(e.target===$('slideDetailsOverlay'))closeDetails();});
    $('detailFavoriteButton').addEventListener('click',()=>{if(selectedId)toggleFavorite(selectedId);});
    $('detailOpenLink').addEventListener('click',()=>{if(selectedId&&findSlide(selectedId)&&allowed(findSlide(selectedId)))saveVisit(selectedId);});
    document.addEventListener('keydown',e=>{
      if($('slideDetailsOverlay').hidden)return;
      if(e.key==='Escape'){e.preventDefault();closeDetails();return;}
      if(e.key==='Tab'){
        const controls=[...$('slideDetailsPanel').querySelectorAll('a[href],button:not([disabled])')];
        if(!controls.length)return;
        const first=controls[0],last=controls[controls.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
    });
    window.addEventListener('storage',e=>{if(e.key===prefKey()){readPrefs();render();if(selectedId)renderDetails();}});
    window.addEventListener('pagehide',dropThumbnails);
  }
  async function populateFromCloud(){
    const generation=++cloudSequence;
    try{
      const rows=await Promise.race([
        window.MorphoraHistologyLibrary?.listPublished?.()||Promise.resolve([]),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Cloud lookup timeout')),5000))
      ]);
      if(generation!==cloudSequence)return;
      const index=new Map(catalog.slides.map(s=>[s.id,s]));
      for(const row of rows||[]){
        if(!Data.validId(row?.id)||!row.document?.catalog)continue;
        index.set(row.id,{...row.document.catalog,id:row.id,cloudReady:true});
      }
      catalog.slides=[...index.values()];render();
    }catch(err){console.warn('Using bundled Histology catalog',err);}
  }
  async function refreshPrincipal(){
    const s=await session(),principal=Data.validId(s?.user?.id)?s.user.id:'guest';
    if(principal!==account){
      account=principal;readPrefs();dropThumbnails();++loadSequence;render();
    }
  }
  async function init(){
    els.grid=$('catalogGrid');els.empty=$('emptyState');readPrefs();applyTheme();bind();applyCopy();
    await Promise.resolve(window.MorphoraLocalVault?.ready).catch(()=>{});
    await Promise.resolve(window.MorphoraBackend?.ready).catch(()=>{});
    await refreshPrincipal();await updateCloudUi();
    window.addEventListener('morphora:histologysyncstate',event=>updateCloudUi(event.detail));
    try{
      const response=await fetch(CATALOG_URL,{cache:'no-store'});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const data=await response.json();
      // Fail closed for visitors: only records returned by the published
      // registry should be presented as available on the public site.
      catalog={...data,slides:(data.slides||[]).filter(s=>Data.validId(s?.id)).map(s=>({...s,cloudReady:false}))};
      libraryLoaded=true;render();await populateFromCloud();
    }catch(err){
      els.grid.innerHTML=`<div class="loading-card">${language==='es'?'No se pudo cargar la biblioteca de histología.':'The histology library could not be loaded.'}</div>`;
      console.error('MORPHORA Histology catalog failed',err);
    }
    const client=window.MorphoraBackend?.getClient?.();
    if(client?.auth?.onAuthStateChange){
      const res=client.auth.onAuthStateChange(()=>{
        // Do not call another Supabase API synchronously inside auth callback.
        setTimeout(async()=>{await refreshPrincipal();await populateFromCloud();},0);
      });
      authListener=res?.data?.subscription||null;
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
