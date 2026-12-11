# MORPHORA V5.2.2 — Histology Visual Polish

## Scope

V5.2.2 is a presentation-layer update on the **V5.2.1 Student-first Histology UI**, built on the existing V5.2.0 application and cloud backend. It refines the specimen sidebar, personal tools, viewer controls, Focus Mode, empty-slide presentation, and Histology gallery. **No migration, backend change, tile conversion, new SQL, Cloudflare Worker deployment, or R2 re-upload is required.**

This release deliberately avoids showing raw pixel resolutions, coordinate readouts, and infrastructure diagnostics to students. All scientific image data and the original authoring/management features remain in the underlying V5.2 system. Developer UI access rules are unchanged and are not a security boundary; the Worker and Supabase RLS must continue to enforce permissions.

## Visual enhancements

- Modern specimen identity card with clearer title, classification/stain chips, compact description, and an optional **About this specimen** disclosure.
- Larger, more legible **Notes / Draw / My labels / Bookmark** cards with distinctive vector icons, hover/pressed/saved states, accessible labels, and preserved live counts.
- Polished connecting card for specimens that are not yet open.
- Readable viewer title and subtle *Microscopy workspace* label; improved **Panel**, **Focus**, zoom, structure-layer, fullscreen, and compact quick-action buttons.
- More inviting, quiet idle-slide canvas. The decoration is only on the **empty** state and disappears once a whole slide is ready.
- Improved Histology library hero, search/filter toolbar, specimen-card styling, and interaction treatments.
- Desktop, tablet and phone refinements; dark and light theme support, ES/EN UI label compatibility, reduced-motion CSS.
- Sidebar/Focus Mode preferences continue to use the V5.2.1 key, so students retain their previous choices.

## Package selection

1. `MORPHORA-V5.2.2-UPDATE-ONLY.zip` (**recommended**) contains only the changed/new files to copy into your existing GitHub repository.
2. `MORPHORA-V5.2.2-SOURCE.zip` contains the complete source snapshot. Use this only for a clean baseline or local development, not for replacing a repository containing newer content revisions.
3. `MORPHORA-V5.2.2-DEPLOY.zip` is the validated static deployment output for workflows that publish `dist/` rather than GitHub's source root.

**Important:** the update-only ZIP is designed not to overwrite histology slide manifests, anatomy atlas data, the Supabase configuration, or the Cloudflare Worker. Continue any Hueso-3/Hueso-5 publishing separately.

## GitHub Desktop deployment (source-root GitHub Pages workflow)

1. Fetch and pull the current MORPHORA repository in GitHub Desktop. Make a backup or feature branch.
2. Extract **UPDATE-ONLY.zip**; the ZIP root contains `histology.html`, `histology-poc.html`, `histology/`, `service-worker.js`, `package.json`, `tools/` and this guide.
3. Copy the extracted files **into your actual repository root** (the folder containing `histology.html` and `package.json`). On the current Windows setup, that has been `C:\Users\Mart3\OneDrive\Documentos\GitHub\MORPHORA\MORPHORA` — verify before copying; do not copy the files into the outer repository folder by mistake.
4. Let Windows **replace the matching files**. Do **not** delete or replace the rest of the repository.
5. In GitHub Desktop, inspect changes, commit `MORPHORA V5.2.2 — Histology visual polish`, and push.
6. Once GitHub Pages publishes, open `https://morphora.cl/histology.html` in a private window or hard-refresh (`Ctrl+Shift+R`) to check the new styles.

The root application version in `package.json` remains `5.2.0` by design to preserve backend validation contracts. Histology interface branding shows `v5.2.2`, and both new stylesheets and revised student UI script are cache-busted with `?v=5.2.2`. The built deploy artifact uses the release-build asset token.

## Acceptance checklist

- Open a hosted cloud slide (for example Hueso-2). Confirm actual DZI tiles, smooth pan/zoom, correct specimen title, no coverage of the slide by decorative UI, and a correctly calibrated scale bar.
- Test **Notes**, **Draw**, **My labels**, and **Bookmark**. Save content, refresh, and ensure persisted content still loads. Test quick tools in Focus Mode.
- Toggle **Panel**, **Focus**, and **Fullscreen**; confirm stage sizes recalculate without misplaced overlays. Escape exits Focus when no dialog is open.
- Confirm Study/Quiz features appear on slides with available structures, and empty learning sections stay hidden otherwise.
- Test dark/light themes, English/Spanish, a laptop-sized screen, and a phone-sized screen. Respect the student's device's reduced-motion preference.
- Verify your existing Admin Histology Library Manager still works and can publish/sync independently. Check Google/Supabase sign-in and cloud permissions.
- If the new interface does not appear, inspect GitHub Desktop's file changes, Pages deployment, and cached CSS responses. Verify both `histology/histology-visual-polish.css` and `histology/histology-gallery-polish.css` are at the deployed root.

## Validation performed

- The repository's complete `npm run check` static validation suite passed.
- `npm run build:release` and `npm run check:release` passed with all HTML assets resolved.
- Static browser-based preview rendered the idle viewer and gallery. UI controller interaction smoke checks passed across 1440, 1024, 768, 420 and 375 px widths (Panel, Focus, Escape, and theme attribute).
- **Not verified in this environment:** authenticated live R2 tile streaming and user annotations against the production server. Those require the manual acceptance tests above.
- An existing, unrelated warning remains for `images/dog/vertebral-column/cervical/dog-cervical-c1-dorsal.jpg` (missing asset). This release does not modify Anatomy.

## Changed/new files in UPDATE-ONLY

- `histology.html` — imports gallery polish stylesheet.
- `histology-poc.html` — refined markup/icons and versioned stylesheet/controller imports.
- `histology/histology-gallery-polish.css` — **new**.
- `histology/histology-visual-polish.css` — **new**.
- `histology/histology-student-ui.js` — small bilingual UI copy additions; existing panel/focus logic unchanged.
- `service-worker.js` — pre-caches the new CSS assets.
- `package.json` — adds V5.2.2 contract checks to the existing `check:student-ui` script.
- `tools/test_histology_poc.js`, `tools/test_histology_student_ui.js` — updated version references only.
- `tools/test_histology_visual_polish.js` — **new** contract tests.
- `MORPHORA-V5.2.2-VISUAL-POLISH-RELEASE-GUIDE.md` — these instructions.
