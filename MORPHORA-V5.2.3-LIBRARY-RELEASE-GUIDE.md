# MORPHORA V5.2.3 — Histology Library Experience

## What changed

This update builds directly on V5.2.2's interface. It **does not modify the anatomy module, Histology viewer, Supabase schema, private R2 bucket, or Cloudflare Worker**.

- Collection entry points for Bone tissue and Lymphatic tissue; counts reflect the live library catalog.
- Favorites and Recently Opened views, saved **only on the current device/browser**, separated by signed-in account when available. They are not synced to Supabase.
- Instant search across English/Spanish titles, tissue and collections; preserved category filters; optional A–Z and collection sort.
- A specimen detail dialog presenting only educational labels, tissue and confirmed/pending identification details (no technical pixel/DZI controls).
- Accessible favorites and details controls, keyboard Escape to close details, mobile layout and reduced-motion support.
- Authenticated, lazy-loaded **real previews from the low-resolution layer of each private DZI slide**, where the signed-in user is authorized. These use the existing Supabase session and V5.2 Worker routes. Images are held temporarily in memory (Blob URLs, revoked on page leave or account switch); they are not stored in localStorage or shipped in GitHub.
- Clearly labeled illustrative placeholders when the user has not signed in, permission is denied, or a slide is not yet published. **The placeholder must not be mistaken for an actual histological section.** No false scale bars are displayed in the gallery.
- Existing Cloud publishing / Library Manager continue to determine which slides are openable. Hueso-3/Hueso-5 will become available via their published records; merely uploading their R2 folders is not enough.

## Deployment — recommended Update Only ZIP

1. In GitHub Desktop, fetch/pull MORPHORA and make a backup (or create a new branch).
2. Extract `MORPHORA-V5.2.3-UPDATE-ONLY.zip`.
3. Copy its contents into the **inner MORPHORA project directory containing `histology.html`**, preserving folder paths and replacing matching files. Do **not** delete unrelated files.
4. Commit and push in GitHub Desktop. Ensure GitHub Pages deploy completes.
5. Refresh `https://morphora.cl/histology.html` with Ctrl+Shift+R.
6. Sign in using an existing authorized account, visit the gallery and verify actual slide previews. Test a favorite, Recently Opened, search, and Details, then open a cloud slide.

No R2 slide re-upload, Supabase SQL, or Worker replacement required.

## What to test after deploying

- On desktop and mobile: Collection cards, All / Favorites / Recently Opened, A–Z sort, search, category filters, Details + Escape, dark/light, ES/EN.
- Sign in and confirm the real low-resolution preview appears (if entitled) for an already-published slide.
- Click Explore slide and verify the original Histology viewer still loads and zooms correctly, and notes/annotations work.
- Log out and ensure private previews are no longer shown (the gallery reverts to illustrative placeholders).
- Check that unpublished slide records remain unopenable on the public website.

## Caveats

- Favorites/history are local-only and do **not** sync between devices. Browser data deletion clears them.
- A browser with strict storage restrictions may not retain favorites/history.
- Real thumbnails require a current, authorized Supabase session and an accessible published DZI. The protected R2 bucket remains private.
- If the backend is offline, the bundled catalog is used as a fallback; non-published slides show unavailable state.
- Thumbnail fetches use one DZI descriptor and one coarse tile per visible published specimen, without downloading the WSI pyramid.
- Scientific species/stain identification stays marked pending where unconfirmed. The static catalog is not overwritten.
- Technical/image metadata and publication controls remain in the existing developer Library Manager.

## Local validation

`npm run check:library-experience`

`npm run check:histology && npm run check:student-ui`

`npm run check:static`

`npm run check` (complete project suite)

Browser smoke tests were also performed in a DOM harness for 1440 px desktop and 390 px mobile. Authenticated preview retrieval was simulated using a DZI descriptor and image fixture. Actual live R2/Auth access still requires deployment and a real account.
