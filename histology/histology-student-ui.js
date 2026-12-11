/* MORPHORA Histology V5.2.1 — presentation-only student workspace.
 * Does not alter Deep Zoom streams, Supabase, annotations or permissions.
 * Technical tools remain available with ?dev=1 for existing maintainers.
 * This opt-in is NOT a security/authorization boundary.
 */
(() => {
  'use strict';
  const PREFIX = 'morphora:histology:student-ui:v521:';
  const copy = {
    en: {panel:'Panel',toolHint:'Your essentials, all in one place.',viewerEyebrow:'Microscopy workspace',openPanel:'Show study panel',closePanel:'Hide study panel',focusMode:'Focus',exitFocus:'Exit focus',aboutSpecimen:'About this specimen',myProgress:'My learning progress',notes:'Notes',draw:'Draw',myLabels:'My labels'},
    es: {panel:'Panel',toolHint:'Tus herramientas esenciales, en un solo lugar.',viewerEyebrow:'Espacio de microscopía',openPanel:'Mostrar panel de estudio',closePanel:'Ocultar panel de estudio',focusMode:'Concentrarse',exitFocus:'Salir del enfoque',aboutSpecimen:'Acerca del espécimen',myProgress:'Mi progreso de aprendizaje',notes:'Notas',draw:'Dibujar',myLabels:'Mis etiquetas'}
  };
  const $ = id => document.getElementById(id);
  const stored = (key) => { try { return localStorage.getItem(PREFIX+key); } catch (_) { return null; } };
  const save = (key,value) => { try { localStorage.setItem(PREFIX+key,value); } catch (_) {} };
  const isMobile = () => window.matchMedia('(max-width:820px)').matches;
  const lang = () => document.documentElement.lang === 'es' ? 'es':'en';
  const tr = (key) => copy[lang()][key];

  function init() {
    const body = document.body;
    const panel = $('viewerSidebarToggle');
    const focusButton = $('viewerFocusButton');
    const sidebar = $('histologySidebar');
    if (!panel || !focusButton || !sidebar) return;
    let panelCollapsed = stored('panel') === null ? isMobile() : stored('panel') === 'closed';
    let focus = stored('focus') === 'true';
    const params = new URLSearchParams(location.search);
    if (!['morphora.cl','www.morphora.cl'].includes(location.hostname) || params.get('dev') === '1') {
      body.classList.add('histo-developer');
    }

    let resizePending = false;
    function notifyStageResize(){
      if (resizePending) return;
      resizePending = true;
      window.requestAnimationFrame(() => {
        resizePending = false;
        window.dispatchEvent(new Event('resize'));
      });
    }
    function applyUI() {
      body.classList.toggle('histo-panel-collapsed',panelCollapsed || focus);
      body.classList.toggle('histo-focus',focus);
      sidebar.setAttribute('aria-hidden',String(panelCollapsed || focus));
      panel.setAttribute('aria-expanded',String(!panelCollapsed && !focus));
      panel.setAttribute('aria-label',tr(panelCollapsed||focus?'openPanel':'closePanel'));
      panel.setAttribute('title',tr(panelCollapsed||focus?'openPanel':'closePanel'));
      focusButton.setAttribute('aria-label',tr(focus?'exitFocus':'focusMode'));
      focusButton.setAttribute('title',tr(focus?'exitFocus':'focusMode'));
      focusButton.setAttribute('aria-pressed',String(focus));
      document.querySelectorAll('[data-ui-copy]').forEach(node=>{
        const key=node.dataset.uiCopy;
        if(copy[lang()][key]) node.textContent=tr(key);
      });
      notifyStageResize();
    }
    panel.addEventListener('click',() => {
      if (focus) focus=false;
      panelCollapsed = !panelCollapsed;
      save('panel',panelCollapsed?'closed':'open');
      save('focus','false');
      applyUI();
    });
    focusButton.addEventListener('click',() => {
      focus = !focus;
      save('focus',String(focus));
      applyUI();
    });
    document.addEventListener('keydown',(e) => {
      if (e.key !== 'Escape' || !focus) return;
      // Don't intercept Esc while a drawer or authoring mode is open.
      if ([...document.querySelectorAll('.tool-drawer, .developer-panel, .learning-session-panel, .personal-mode-bar, .studio-mode-bar')]
        .some(node=>!node.hidden)) return;
      focus=false;
      save('focus','false');
      applyUI();
    });
    // Existing language control changes html.lang; text labels follow without
    // modifying or intercepting its original listener.
    const language = $('languageToggle');
    language?.addEventListener('click',()=>window.requestAnimationFrame(applyUI));

    [['quickNotesButton','notesButton'],['quickDrawButton','drawButton'],['quickLabelsButton','personalLabelsButton']].forEach(([quick,source]) => {
      $(quick)?.addEventListener('click',()=>$(source)?.click());
    });
    const study = $('studyButton');
    const quiz = $('quizButton');
    const official = $('structureCountBadge');
    const personal = $('personalLayerCount');
    const learning = document.querySelector('.learning-section');
    const structures = document.querySelector('.structures-section');
    const progress = document.querySelector('.progress-section');
    function count(node){return Math.max(0,parseInt(node?.textContent||'0',10)||0);}
    function syncSections(){
      const n = count(official)+count(personal);
      const ready = n>0 || (!!study && !study.disabled) || (!!quiz && !quiz.disabled);
      if(learning) learning.dataset.ready=String(ready);
      if(structures) structures.dataset.ready=String(ready);
      if(progress) progress.dataset.ready=String(ready);
    }
    syncSections();
    const observer=new MutationObserver(syncSections);
    if(official) observer.observe(official,{childList:true,characterData:true,subtree:true});
    if(personal) observer.observe(personal,{childList:true,characterData:true,subtree:true});
    if(study) observer.observe(study,{attributes:true,attributeFilter:['disabled']});
    if(quiz) observer.observe(quiz,{attributes:true,attributeFilter:['disabled']});
    applyUI();
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
