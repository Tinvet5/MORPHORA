/* MORPHORA V5.1.1 — per-structure visibility, relative to fit-to-screen zoom. */
(function (root, factory) {
  "use strict";
  const api = factory();
  root.MorphoraZoomVisibility = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const DEFAULT_MIN = 1.2;
  const MAX_FACTOR = 64;
  function range(label) {
    const value = label && typeof label.zoomVisibility === "object" ? label.zoomVisibility : null;
    const min = Number(value?.min);
    const max = value?.max === null || value?.max === undefined || value?.max === "" ? null : Number(value.max);
    return {
      min: Number.isFinite(min) && min >= 1 && min <= MAX_FACTOR ? min : DEFAULT_MIN,
      max: max !== null && Number.isFinite(max) && max >= 1 && max <= MAX_FACTOR ? max : null
    };
  }
  function factor(viewport) {
    if (!viewport || typeof viewport.getZoom !== "function") return 1;
    const current = viewport.getZoom();
    const home = typeof viewport.getHomeZoom === "function" ? viewport.getHomeZoom() : 1;
    return Number.isFinite(current) && Number.isFinite(home) && home > 0 ? current / home : 1;
  }
  function visible(label, zoomFactor) {
    const { min, max } = range(label);
    if (!Number.isFinite(zoomFactor)) return false;
    return zoomFactor + 0.00001 >= min && (max === null || zoomFactor <= max + 0.00001);
  }
  function summary(label) {
    const { min, max } = range(label);
    return max === null ? `≥${min.toFixed(1)}×` : `${min.toFixed(1)}–${max.toFixed(1)}×`;
  }
  return Object.freeze({ DEFAULT_MIN, MAX_FACTOR, range, factor, visible, summary });
});
