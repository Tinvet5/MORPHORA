/* MORPHORA V5.2.3 — small, testable helpers for the student slide library. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.MorphoraHistologyLibraryData=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const ID=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const validId=value=>typeof value==='string'&&value.length<=65&&ID.test(value);
  const uniqueIds=(value,max=50)=>Array.isArray(value)?[...new Set(value.filter(validId))].slice(0,max):[];
  function restore(raw){
    try{
      const v=typeof raw==='string'?JSON.parse(raw):raw;
      return {favorites:uniqueIds(v?.favorites,100),recent:uniqueIds(v?.recent,24)};
    }catch(_){return {favorites:[],recent:[]};}
  }
  function recordRecent(recent,id){return validId(id)?[id,...uniqueIds(recent.filter(x=>x!==id),23)]:uniqueIds(recent,24);}
  function toggleFavorite(favorites,id){
    const list=uniqueIds(favorites,100);
    if(!validId(id))return list;
    return list.includes(id)?list.filter(x=>x!==id):[id,...list].slice(0,100);
  }
  function display(value,language='en'){
    if(value&&typeof value==='object')return String(value[language]||value.en||value.es||'');
    return typeof value==='string'||typeof value==='number'?String(value):'';
  }
  function searchable(slide,language){
    return [slide.id,slide.category,slide.collection,slide.species,slide.identificationStatus,
      display(slide.title,language),display(slide.subtitle,language),display(slide.speciesLabel,language),
      display(slide.systemLabel,language),display(slide.organLabel,language),
      display(slide.categoryLabel,language),display(slide.stainLabel,language)]
      .join(' ').toLocaleLowerCase(language);
  }
  function select(slides,{query='',filter='all',view='all',sort='curated',favorites=[],recent=[],language='en'}={}){
    const f=new Set(favorites),r=new Set(recent);
    const needle=String(query).trim().toLocaleLowerCase(language);
    const matches=s=>{
      if(view==='favorites'&&!f.has(s.id))return false;
      if(view==='recent'&&!r.has(s.id))return false;
      if(filter!=='all'){
        const i=filter.indexOf(':'),field=filter.slice(0,i),value=filter.slice(i+1);
        if(i<1||!['category','collection'].includes(field)||String(s[field])!==value)return false;
      }
      return !needle||searchable(s,language).includes(needle);
    };
    const ranking=id=>id==='hueso-4'?0:id==='hueso-2'?1:id==='hueso-1'?2:10;
    return (slides||[]).filter(s=>validId(s?.id)&&matches(s)).slice().sort((a,b)=>{
      if(view==='recent')return recent.indexOf(a.id)-recent.indexOf(b.id);
      if(sort==='title')return display(a.title,language).localeCompare(display(b.title,language),language);
      if(sort==='collection')return String(a.collection||'').localeCompare(String(b.collection||''))||display(a.title,language).localeCompare(display(b.title,language),language);
      return Number(!a.cloudReady)-Number(!b.cloudReady)||ranking(a.id)-ranking(b.id)||display(a.title,language).localeCompare(display(b.title,language),language);
    });
  }
  // A single coarsest *complete* tile shows the entire image without guessing a scale.
  // Native DZI levels are powers of two; at level floor(log2(tileSize)) the
  // longest dimension is <= tileSize, so one tile covers the complete slide.
  function previewLevel(tileSize){
    if(!Number.isInteger(tileSize)||tileSize<64||tileSize>4096)return null;
    return Math.floor(Math.log2(tileSize));
  }
  return Object.freeze({validId,uniqueIds,restore,recordRecent,toggleFavorite,display,searchable,select,previewLevel});
});
