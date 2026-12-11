'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname,'..');
const read = (file) => fs.readFileSync(path.join(root,file),'utf8');
const html=read('histology-poc.html');
const js=read('histology/histology-student-ui.js');
const css=read('histology/histology-poc.css');
const menu=read('histology/histology-menu.css');
const assert = require('node:assert/strict');
for (const name of ['viewerSidebarToggle','viewerFocusButton','histologySidebar','specimenDetails','progressDisclosure','viewerSlideName','studyButton','personalLabelsButton','scaleOverlay','developerPanel']) {
 assert(html.includes(`id="${name}"`),`${name} must remain in the viewer`);
}
assert(html.includes('histology/histology-student-ui.js?v=5.2.2'),'student UI controller must load');
assert(js.includes("histo-panel-collapsed") && js.includes("histo-focus"),'focus and panel layout handlers missing');
assert(js.includes('localStorage.setItem(PREFIX+key'),'workspace preference persistence missing');
assert(js.includes('MutationObserver(syncSections)'),'inactive learning sections must react to loaded structures');
assert(js.includes("params.get('dev') === '1'"),'advanced controls must be discoverable as a separate developer opt-in');
assert(css.includes('data-ready="false"'),'empty student content must be hidden');
assert(css.includes('body.histo-focus .histology-shell'),'focus layout missing');
assert(css.includes('viewer-readouts span:nth-child(n+2)'),'raw technical readouts must be hidden in the student viewer');
assert(menu.includes('.slide-meta .meta-mag,.slide-resolution{display:none}'),'library must avoid technical resolution details');
console.log('PASS V5.2.1 student-first Histology UI contracts');
