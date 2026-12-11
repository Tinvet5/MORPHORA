# MORPHORA V5.1.1 — Studio usability update

This is an incremental update to V5.1 Cloud Publishing Studio. **No new Supabase SQL is needed.**

## Fixes and features
- Label and anchor drag now finish on pointer release. Previous bubbling handler was blocked by overlay `stopPropagation`, leaving move listeners active. We now listen in capture phase, handle `pointercancel`, window blur, capture loss and restore viewer mouse navigation.
- Studio uses a flexible viewport so its library, viewer and inspector remain accessible after the Cloud Publishing toolbar is added. Cloud controls collapse to a compact status header, and expand on demand.
- Individual anatomical labels can specify `zoomVisibility: {"min": 2, "max": null}`. Values are relative to OpenSeadragon *home/fitted* zoom; 1× is the fitted full view. Maximum is optional.
- Labels with no `zoomVisibility` retain a default activation threshold of 1.2×. Data model and JSON schema v2 remain backwards compatible.
- In Studio, **Browse** shows all labels for easy editing. Use **Zoom filter** to preview crowded areas, or **Student preview** to respect visibility automatically.
- The inspector offers **Use current zoom as minimum**. On the public atlas, per-label visibility applies in ordinary Explore mode; dedicated Study/Quiz visibility states can override to preserve learning functionality.

## Deployment
1. Back up the current GitHub MORPHORA repository and Supabase publications.
2. Merge the Update Only ZIP contents into the repository, preserving folders. No SQL migration or credential changes are required.
3. Commit and push, then check the GitHub Pages deployment.
4. Refresh Studio with Ctrl+Shift+R; open an existing published view. Confirm cloud publishing permissions remain active.
5. Test a mouse/trackpad drag of the label box and anchor separately. Confirm position stops changing immediately on release. Test Undo/Redo.
6. Open Cloud Publishing to confirm its actions still work and that the viewport resizes appropriately. Collapse it and check access to the bottom of the inspector.
7. Select a label, enter 2 in **Show from**, leave **Hide after** blank. Save cloud draft and Publish Live. Check the public atlas in an incognito session: at full-view zoom the label is absent, and it appears after zooming to >=2×.
8. Try a second label with min 1× / max 2× to show hierarchical reveal/hide at different scales.
9. Restore test values, publish again; test both browser and mobile.

### Notes
- Applying zoom thresholds to a *published* JSON view requires publishing the modified view from Studio. GitHub deployment alone makes the feature available without changing existing cloud records.
- The demo contains pre-existing draft labels. Clean these test labels before publishing an atlas collection to students.
- The existing cervical C1 image warning is unrelated to this update.
- Client rendering and cloud publishing are preserved; a real browser/cloud integration test on the deployed domain is still needed.
