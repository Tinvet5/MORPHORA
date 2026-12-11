"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const zoom = require("../studio/zoom-visibility.js");
const read = (p) => fs.readFileSync(path.join(root,p), "utf8");
assert.deepEqual(zoom.range({}), {min:1.2,max:null});
assert.equal(zoom.visible({}, 1.0), false);
assert.equal(zoom.visible({}, 1.2), true);
assert.equal(zoom.visible({zoomVisibility:{min:3,max:5}}, 2), false);
assert.equal(zoom.visible({zoomVisibility:{min:3,max:5}}, 3.1), true);
assert.equal(zoom.visible({zoomVisibility:{min:3,max:5}}, 5.1), false);
assert.equal(zoom.factor({getZoom:()=>2,getHomeZoom:()=>0.5}), 4);
assert.equal(zoom.summary({zoomVisibility:{min:2,max:null}}), '≥2.0×');
const studio = read('studio/studio.js');
assert.match(studio, /addEventListener\("pointerup", onUp, true\)/);
assert.match(studio, /removeEventListener\("pointerup", onUp, true\)/);
assert.match(studio, /handle\.releasePointerCapture\(pointerId\)/);
assert.match(studio, /function updateStudioZoomVisibility/);
assert.match(studio, /function resizeStudioViewport/);
const html = read('studio.html');
assert.match(html, /id="labelMinZoomInput"/);
assert.match(html, /id="labelMaxZoomInput"/);
assert.match(html, /<details class="cloud-studio-panel"/);
assert.match(read('index.html'), /studio\/zoom-visibility\.js/);
const css = read('studio/studio.css');
assert.match(css, /\.studio-layout \{ flex: 1 1 auto; height: auto; min-height: 0; overflow: hidden;/);
console.log('✓ MORPHORA Studio V5.2.0 zoom windows, drag cleanup, layout integration');

// Functional regression: releasing over the overlay itself must end a drag, even
// when that overlay stops event bubbling. The listener must be capture-phase.
const dragSource = studio.slice(studio.indexOf('  function beginOverlayDrag('), studio.indexOf('  function handleCanvasClick('));
const captures = new Map();
const windowStub = {
  addEventListener(name, fn, options) { captures.set(name, { fn, capture: options === true || options?.capture === true }); },
  removeEventListener(name, fn) { if (captures.get(name)?.fn === fn) captures.delete(name); }
};
const label = {position:{x:0.2,y:0.3},labelPosition:{x:0.4,y:0.5}};
const mouseNav = [];
const handle = {
  addEventListener(){}, removeEventListener(){}, setPointerCapture(){},
  hasPointerCapture(){ return true; }, releasePointerCapture(){}
};
const ctx = {
  window: windowStub, activeDragCleanup: null, mode: 'browse', selectedLabelKey: null,
  viewer: {viewport:{},setMouseNavEnabled(v){mouseNav.push(v)},updateOverlay(){ }},
  OpenSeadragon: { Point: class Point { constructor(x,y){ this.x=x;this.y=y;} },Placement:{CENTER:'center'} },
  deepClone(v){return JSON.parse(JSON.stringify(v));},
  pointerToViewportPoint(e){return {x:e.clientX/100,y:e.clientY/100};},
  roundCoordinate(n){return Math.round(n*1e4)/1e4;},
  getEffectiveLabelPosition(l){return l.labelPosition;},
  getLabel(){return label;},selectLabel(){}, pushHistorySnapshot(){}, setDirty(){},
  updateOverlayGeometry(){},updateInspectorCoordinates(){},updateLabelList(){},
  validateAndRender(){},updateUndoRedoButtons(){},showToast(){},
  overlayByLabelKey: new Map([['label1',{element:{}}]])
};
vm.createContext(ctx);
vm.runInContext(dragSource, ctx);
ctx.beginOverlayDrag({button:0,isPrimary:true,pointerId:7,pointerType:'mouse',clientX:10,clientY:10,currentTarget:handle,preventDefault(){},stopPropagation(){}},'label1','label');
assert.equal(captures.get('pointerup').capture,true,'pointerup must be capture phase');
captures.get('pointermove').fn({pointerId:7,pointerType:'mouse',buttons:1,clientX:50,clientY:60,preventDefault(){}});
assert.equal(label.labelPosition.x,0.5);
assert.equal(label.labelPosition.y,0.6);
captures.get('pointerup').fn({pointerId:7});
assert.equal(captures.has('pointermove'),false,'window pointermove must detach on release');
assert.deepEqual(mouseNav,[false,true], 'viewer navigation must be restored');
assert.equal(ctx.activeDragCleanup,null);
console.log('✓ Drag lifecycle handles overlay pointerup in capture phase and stops tracking');
// View-model round-trip: publishing JSON must preserve per-label visibility.
const modelsSandbox = {window:{},console};
vm.createContext(modelsSandbox);
vm.runInContext(read('models.js'),modelsSandbox);
const models = modelsSandbox.window.MorphoraModels;
const sample = JSON.parse(read('data/views/dog-skull-lateral.json'));
const prepared = models.prepare('view',sample);
prepared.labels[0].zoomVisibility = {min:2.5,max:8};
assert.equal(models.validate('view',prepared).errors.length,0);
const roundTrip = models.prepare('view',JSON.parse(JSON.stringify(prepared)));
assert.equal(roundTrip.labels[0].zoomVisibility.min,2.5);
assert.equal(roundTrip.labels[0].zoomVisibility.max,8);
roundTrip.labels[0].zoomVisibility.max = 1;
assert.ok(models.validate('view',roundTrip).errors.some(s=>s.includes('zoomVisibility.max')));
console.log('✓ Zoom visibility survives model serialization and rejects invalid ranges');
