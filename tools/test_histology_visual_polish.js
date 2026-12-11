'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const file=(s)=>fs.readFileSync(path.join(root,s),'utf8');
const html=file('histology-poc.html');
const gallery=file('histology.html');
const js=file('histology/histology-student-ui.js');
const core=file('histology/histology-poc.js');
const sw=file('service-worker.js');
const styles=file('histology/histology-visual-polish.css');
const menuStyles=file('histology/histology-gallery-polish.css');
assert(html.includes('histology/histology-visual-polish.css?v=5.2.2'), 'viewer polish link missing');
assert(gallery.includes('histology/histology-gallery-polish.css?v=5.2.2'), 'gallery polish link missing');
assert(html.includes('histology/histology-student-ui.js?v=5.2.2'), 'revised translations require cache-busted controller');
for(const name of ['notesButton','drawButton','personalLabelsButton','bookmarkButton','viewerSidebarToggle','viewerFocusButton','histologyViewer','drawingCanvas','scaleOverlay','viewerToolbar','developerPanel']) {
  assert(html.includes(`id="${name}"`),`must preserve functional element ${name}`);
}
for(const text of ['toolHint','viewerEyebrow']) {
  assert(js.includes(text) && html.includes(`data-ui-copy="${text}"`), `bilingual copy missing: ${text}`);
}
for(const asset of ['histology-visual-polish.css','histology-gallery-polish.css']) {
  assert(sw.includes(`./histology/${asset}`),`service worker must precache ${asset}`);
}
assert(html.includes('id="bookmarkIcon"'), 'bookmarks icon target must remain dynamic');
assert(html.includes('id="quickNotesButton"')&&html.includes('id="quickDrawButton"')&&html.includes('id="quickLabelsButton"'),'focus shortcut buttons missing');
assert(styles.includes('prefers-reduced-motion:reduce'), 'motion accessibility missing');
assert(styles.includes('html[data-theme="light"]'), 'light theme must be supported');
assert(styles.includes('body.histo-focus'), 'focus mode layout required');
assert(menuStyles.includes('.slide-card:hover'), 'gallery hover polish required');
assert(!styles.includes('pointer-events:none!important'), 'polish must not block user interactions');
assert(core.includes('function updateScaleBar'), 'calibrated scale bar must be preserved');
console.log('PASS V5.2.2 visual polish DOM, versioned assets, accessibility, preserved study tools');
