# MORPHORA V5.2.4 — Public Histology (Read-only)

This is an optional, reversible **public preview phase** on top of V5.2.3. It does **not** make the Cloudflare R2 bucket public. It changes the Cloudflare gateway to allow anonymous GET/HEAD requests for *explicitly published* Histology slide descriptors and DZI image tiles. Unpublished slides, draft manifests, and editor verification remain protected. Anyone online can save or copy images that are publicly streamed, even though the underlying R2 bucket remains private.

**Important:** This package **has not been deployed to your accounts**. Back up your currently deployed Cloudflare Worker and your V5.2.3 GitHub code before changing either.

## Before deployment

1. In `https://morphora.cl/histology-manager.html`, check that **Hueso-1, Hueso-2, Hueso-3, Hueso-4, and Hueso-5** each have a **published LIVE** record. This is essential: earlier versions let Hueso-1 and Hueso-4 stream through a legacy pilot exception. In public mode **even these two** require an explicit published record. Run Verify R2 and publish any missing records.
2. Keep your current Cloudflare R2 bucket private with its existing `HISTOLOGY_BUCKET` binding. Do not enable bucket public access or expose API credentials.
3. The Worker must retain the existing `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_USER_IDS`, and `ALLOWED_ORIGINS` settings. The published table's existing `anon` SELECT policy from the V5.2 migration is required. **No new SQL migration is needed.**

## Deploy — Cloudflare Worker FIRST

1. Open Cloudflare → Workers & Pages → `morphora-histology-gateway` → Edit code.
2. Back up the deployed Worker source first.
3. Replace it with **`MORPHORA-Histology-Worker-V5.2.4.js`**, also included as `cloud-gateway/worker.js` in the source/update ZIPs. Deploy.
4. In Worker Settings → Variables and Secrets, add/update this **non-secret text** variable:

   `HISTOLOGY_ACCESS_MODE` = `public`

5. **Do not change** `ALLOWED_USER_IDS`. It remains the *editor-only* allowlist for `/admin/check/slides/`. All cloud publishing still requires the existing Supabase editor privileges.
6. Check the `/health` endpoint still returns HTTP 200. In an incognito window, open `https://morphora-histology-gateway.martin-fuentesvet.workers.dev/slides/hueso-2/slide.dzi` (or another **published** slide). You should see DZI XML without signing in. A never-published slide such as `48515-2` should give 404. `/admin/check/slides/hueso-2/slide.dzi` should return 401 without a token.
7. If your Worker variable is not exactly `public`, the prior restricted mode is retained; publishing only GitHub assets will not enable anonymous cloud viewing.

## Deploy — GitHub Desktop SECOND

1. Back up and fetch/pull your MORPHORA GitHub repository.
2. Extract `MORPHORA-V5.2.4-UPDATE-ONLY.zip` and copy its contents over the **inner repository folder** containing `histology.html`, preserving paths.
3. Review the diff, commit, and Push origin.
4. Refresh `https://morphora.cl/histology.html` (Ctrl+Shift+R). Test with an incognito/private window **without signing in**.
5. Open all five bone slides, zoom deeply, pan, and inspect gallery thumbnails on desktop and mobile. Confirm notes, drawing, and favorites still work locally for guests, and signed-in cloud sync still requires an account.
6. Check `histology-manager.html`: an anonymous visitor must not be able to save drafts or publish. Confirm your own editor account can still use Verify R2 and publish.

### Deployment/QA notes

- Public Histology supports **read-only slide access**, not general permission to modify specimen content.
- Newly uploaded R2 folders are **not automatically public**; the corresponding Supabase record must be **published**.
- Guest favorites and personal annotations remain device-local. Authenticated cross-device sync still requires login; do not promise guests sync.
- R2 image bytes can be downloaded by viewers. The bucket and admin infrastructure stay private, but public viewing is not DRM or prevention of copying. Consider access limits/usage monitoring if traffic grows.
- The gateway checks the published-slide database and caches the result for up to about 45 seconds. Unpublishing or changing records may not revoke previously cached/seen tiles instantly.
- Keep your original MDSX and local DZI copies backed up.
- No changes are required to the Supabase SQL schema, Cloudflare R2 uploads, or histology publishing tables.

## Rollback

To return to restricted access, **restore the previous V5.2.3 client code and Worker source together**. Also remove or change `HISTOLOGY_ACCESS_MODE=public`; otherwise the public gateway continues to serve published tiles anonymously. Restoring only the Worker (without the old client) would leave the V5.2.4 client attempting anonymous requests that will be denied.

## Tests

- `npm run check:public-histology` — published/unpublished/guest/admin/CORS/request-method policy.
- `npm run check` — wider MORPHORA static validation suite.
- `npm run build:release && npm run check:release` — built release package.

V5.2.4 is a **public-access patch** only; V5.2.3 library styling and viewer tools are preserved.
