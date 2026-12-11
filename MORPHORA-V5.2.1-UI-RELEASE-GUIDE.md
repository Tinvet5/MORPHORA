# MORPHORA V5.2.1 — Student-first Histology UI

## Purpose
This is a **UI patch for the existing MORPHORA V5.2 codebase**, not a change to the whole-slide delivery backend. The core application's `5.2.0` release-gate version remains unchanged to preserve the V5.2 publishing and validation contracts; the Histology screen and assets are labeled `5.2.1`.

## What's new

- Cleaner specimen summary; additional specimen facts are behind **About this specimen**.
- Technical WSI fields (pixel resolution, image position) removed from the default student layout, not from the underlying data.
- **Panel** button to hide/restore the sidebar; **Focus** mode to prioritize the slide. Preferences are saved locally on the device.
- Notes, drawing, and personal-label shortcuts remain accessible while the sidebar is hidden.
- Hide inactive Study/Quiz modules, empty structure navigation, and empty progress statistics until there is something to work with.
- Histology catalog no longer displays raw `µm/px` resolution or redundant objective metadata on its cards.
- Mobile starts with the panel closed so the slide has room; students can reopen it with Panel.
- The existing scale bar is preserved, as are slide authentication, cloud sync, annotations, and study data.

## Files to deploy

Use **MORPHORA-V5.2.1-UI-UPDATE-ONLY.zip**. Extract it and copy its contents *over* the current `Tinvet5/MORPHORA` repository **root**, preserving the folder structure. Do not delete existing content. The changes are:

- `histology.html`
- `histology-poc.html`
- `histology/histology-menu.css`
- `histology/histology-poc.css`
- `histology/histology-student-ui.js` (new)
- `service-worker.js` (precache new script)
- `package.json` (adds a UI contract test; core version unchanged)
- `tools/test_histology_poc.js`, `tools/test_histology_student_ui.js`
- `MORPHORA-V5.2.1-UI-RELEASE-GUIDE.md`

**No Supabase SQL or Cloudflare Worker code changes are required.** Leave the current V5.2 Worker, R2 bindings, and SQL intact. Existing transfers of Hueso-3 and Hueso-5 can continue.

## Deployment

1. Fetch/Pull the latest `main` in GitHub Desktop. Save a backup or create a feature branch first.
2. Extract the Update Only ZIP. Copy the included files over matching repository paths, keeping newly created `histology-student-ui.js`.
3. Review your diff. Commit `MORPHORA V5.2.1 — student-first Histology interface` and push.
4. Wait for the GitHub Pages deployment to complete. Open an incognito session, then refresh with **Ctrl+Shift+R** if an old view is still cached.
5. Confirm that `histology-poc.html?slide=hueso-2` loads and shows the new Panel/Focus controls.

## Manual acceptance tests

- Hueso-1 / Hueso-2 / Hueso-4: authenticate, load descriptor and tiles, zoom and pan, check scale bar and navigation.
- Hide/restore Panel. Toggle Focus twice; verify the viewer fills the available space and annotations remain in the same locations.
- With the panel hidden, open **Notes**, **Draw**, and **My labels** using the quick-access buttons. Save, refresh, and confirm user data persists.
- Check the mobile layout. Confirm students can expand the sidebar with **Panel**.
- Verify no Learning/Quiz or progress clutter appears on a slide with no structures; after adding labels, these sections become available.
- Switch ES/EN and light/dark modes; labels and appearance should update.
- Verify that the Histology Library Manager still opens directly at `histology-manager.html` for an authorized editor and publishes as before.
- Check the live site in Chrome/Opera and a mobile browser. Automated source checks cannot prove live R2 authorization, tile streaming, or cloud persistence.

## Developer details

Technical controls on the **viewer** are now visually hidden by default on the public site. To view the existing setup panel for troubleshooting, append `&dev=1` to a slide URL, for example `histology-poc.html?slide=hueso-2&dev=1`. Local preview also displays the setup button. This is a **UI preference, not an authorization boundary**: always enforce actual access and publishing privileges on the backend (the existing Supabase RLS / Worker rules remain authoritative). The standalone authorized manager is still at `histology-manager.html`.

## Quality checks

The existing validation suite, V5.2 Histology tests, the new V5.2.1 UI contract tests, and build/release checks were run. A pre-existing missing-image warning remains for `images/dog/vertebral-column/cervical/dog-cervical-c1-dorsal.jpg` and is unrelated to this UI patch. Browser-layout smoke tests used an inline static fixture to exercise panels at desktop, laptop, and mobile widths; they were not live-cloud end-to-end tests.
