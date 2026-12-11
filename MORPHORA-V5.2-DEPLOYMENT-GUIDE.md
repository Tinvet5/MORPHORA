# MORPHORA V5.2 — Histology Cloud & Library Manager

This release is based on the **MORPHORA-main.zip** snapshot provided on 11 December 2026. It builds on V5.1.1 and preserves Anatomy and the cloud publishing workflow.

**This is a staged development release, not yet a live-verified deployment.** Changes to your GitHub repository do **not** deploy code to Cloudflare Workers. The R2 bucket stays private; none of its objects are uploaded to GitHub.

## What is included

- A private R2 gateway with strict DZI-only paths, Supabase ES256 JWT checks, optional database-backed slide discovery, and an **admin-only preview path** to verify not-yet-published slide assets.
- A Histology Library Manager at `https://morphora.cl/histology-manager.html` for approved MORPHORA editors.
- Cloud drafts, explicit publication, revision history and rollback (Supabase migration).
- Public library/catalog overlay: published Supabase slide records appear without a GitHub commit.
- Slide viewer: published manifests are loaded from Supabase; the old two R2 slides can use private routes. PMA.start still works for developer-local workflows, but the public site does not silently fall back to a localhost server.
- A tile-loading error message and Retry option for failures.

## Important constraints

- **Only Hueso-1 and Hueso-4 are currently present in R2** according to the Cloudflare bucket screenshot. Hueso-2, Hueso-3, Hueso-5 and `48515-2` (equine abscessed lymph node) have **not been uploaded or validated**. Do not publish them until they pass the private descriptor/tile verification.
- The gateway's **default access remains restricted to the Supabase user UUIDs in `ALLOWED_USER_IDS`**. A new signup is not automatically entitled to private histology access. Do **not** enable `HISTOLOGY_ACCESS_MODE=authenticated` until a proper student entitlement/subscription policy is introduced; that option bypasses the per-user allowlist.
- `DEMO_ENABLED` and the expired congress demonstration URLs are no longer supported by the new Worker. Public anonymous slide viewing is intentionally disabled.
- The Manager does **not** upload DZI images. Upload and validate via `rclone`/R2 on your laptop first. The Manager publishes only metadata and manifest JSON.
- The cloud SQL migration has not been executed in your project by us. It requires V5.1's `morphora_atlas_is_editor()` function.
- Do not put private R2 keys, Supabase service-role keys, or tokens into your GitHub repository or this chat.

## Deployment order — follow exactly

### 1. Backup

- In GitHub Desktop: `Fetch origin` / `Pull origin`, and back up the current repository folder.
- Save a copy of your **currently deployed** Cloudflare Histology Worker from **Edit code** before replacing anything. The uploaded `MORPHORA-Histology-Worker.js` from this conversation is the legacy reference, not the new code.
- Save a copy of your current Worker **Settings → Variables and Secrets** names and **Bindings** (never share their secret values).

### 2. Supabase SQL

- In MORPHORA Supabase → **SQL Editor**, run `database/migrations/202612110002_v5_2_histology_library.sql`.
- Confirm tables `morphora_histology_published`, `morphora_histology_drafts`, `morphora_histology_revisions` exist, and that existing Anatomy Studio works unchanged.
- Confirm the logged-in admin account is enrolled in `morphora_atlas_editors` from the V5.1 migration.
- The SQL gives public read permission **only to published slide metadata**; it keeps drafts/history private and mutations restricted to validated editor-only RPCs.

### 3. Cloudflare Worker — deploy this before the frontend

- Open Cloudflare → Workers & Pages → `morphora-histology-gateway` → **Edit code**.
- Replace the code with `cloud-gateway/worker.js` from this package (or the separate `MORPHORA-Histology-Worker-V5.2.js`). Deploy and preserve the existing R2 bucket binding.
- Confirm R2 binding: `HISTOLOGY_BUCKET` → `morphora-histology-private`.
- Confirm existing Worker variables:
  - `SUPABASE_URL` → your MORPHORA Supabase project URL.
  - `ALLOWED_USER_IDS` → comma-separated allowed **Supabase auth.users UUIDs** (not email addresses). **Leave the authorized UUIDs as they are**.
  - `ALLOWED_ORIGINS` → includes `https://morphora.cl` and, if used, `https://www.morphora.cl` (exact origins).
- **Add one new non-secret Worker text variable**: `SUPABASE_PUBLISHABLE_KEY` = your existing `sb_publishable_...` Supabase browser/publishable key. It is not a service-role key. The Worker uses it for an **anonymous read of published-slide IDs only**.
- Don't add or change `HISTOLOGY_ACCESS_MODE` at this stage. If it's currently set to `authenticated`, remove it for whitelist-only pilot access.
- For the current V5.2 Worker, any `/demo/slides/...` URL will return 404 by design; the viewer now uses authenticated `/slides/...` URLs.

**Worker smoke tests:**

- Open `https://morphora-histology-gateway.martin-fuentesvet.workers.dev/health` → should respond `MORPHORA histology V5.2 gateway online`.
- An unsigned browser request to `/slides/hueso-4/slide.dzi` should return **401**, not a public image.
- Never post your Bearer token into a screenshot or a URL. Use the authenticated MORPHORA viewer to test an approved account.
- If a necessary check fails, restore your saved Worker before updating GitHub.

### 4. GitHub deployment

- Extract `MORPHORA-V5.2-HISTOLOGY-UPDATE-ONLY.zip` to a temporary folder.
- Copy its contents over the root of the **current MORPHORA GitHub Desktop clone**, preserving relative file paths. Do not delete other source data or images.
- Commit as `MORPHORA V5.2 - Histology cloud and library manager`, then **Push origin**.
- Confirm GitHub Pages deployment and refresh with **Ctrl+Shift+R**.

### 5. Verify Hueso-1 and Hueso-4

- Sign in on `https://morphora.cl` using an account whose Supabase UUID is currently included in the Worker's `ALLOWED_USER_IDS`.
- Open `https://morphora.cl/histology.html` and select Hueso-1 and Hueso-4.
- For each, verify high zoom, middle zoom, thumbnail/navigator, pan/zoom, and annotation persistence.
- Then open `https://morphora.cl/histology-manager.html`, select the slide, click **Verify R2 descriptor and tiles**. This tests 2 tile levels from the R2-hosted descriptor through the protected `/admin/check/` route.
- **Save cloud draft** → **Publish LIVE** only after the verification succeeds and the bilingual metadata is correct.
- Open an incognito window; verify the library reflects the published metadata but that private tiles are not anonymously accessible.

### 6. Upload four missing slides later (from your laptop)

For each new DZI export, upload to private R2 with the exact object key pattern:

```
morphora-histology-private/
  hueso-1/slide.dzi
  hueso-1/slide_files/<level>/<x>_<y>.jpg
  hueso-2/slide.dzi
  hueso-2/slide_files/<level>/<x>_<y>.jpg
  hueso-3/slide.dzi
  hueso-3/slide_files/<level>/<x>_<y>.jpg
  hueso-4/slide.dzi
  hueso-4/slide_files/<level>/<x>_<y>.jpg
  hueso-5/slide.dzi
  hueso-5/slide_files/<level>/<x>_<y>.jpg
  48515-2/slide.dzi
  48515-2/slide_files/<level>/<x>_<y>.jpg
```

The slash paths above are **object keys**, not real directories. Do not upload raw `.mdsx` files in place of DZI pyramids. If rclone's configured remote is named `MY_R2_REMOTE`, an upload looks like:

```powershell
rclone copy "C:\path\to\dzi-folder" "MY_R2_REMOTE:morphora-histology-private/hueso-2" --progress
```

**Replace both placeholders** with the existing laptop path and actual remote name. Use `rclone check` or a file listing to confirm the transfer before registration. Never use `rclone sync` with delete semantics against the bucket unless you've reviewed the dry run.

In the Manager: select the existing static slide (or create a new slug), update metadata/dimensions, save a cloud draft, verify private R2 descriptor and tiles, then publish. Newly published entries become available in the live library **without another GitHub commit**. This still requires an actual DZI upload first.

## Recovery / rollback

- If the viewer fails after deploying the Worker, restore the backed-up Worker; note that older public congress demo URLs are expired and will not be revived just by changing metadata.
- If a published slide has incorrect labels or metadata, use the Manager's **previous publication** list and **Restore as new revision**. This preserves revision history.
- If the Supabase project is paused, the Histology library uses bundled static catalog data as a fallback. New cloud-only slides will not be available until Supabase resumes.
- The previously observed missing `images/dog/vertebral-column/cervical/dog-cervical-c1-dorsal.jpg` warning is pre-existing and unrelated to Histology.

## Verification status before your live deployment

- Automated project, JS, static/release, Studio and Histology checks: passed.
- Cloudflare Worker tests: 22 simulated cases passed, including signed JWT verification, private/public route restrictions, unpublished slide access, admin preflight, and CORS.
- Browser end-to-end checks against your live Cloudflare and Supabase services: **not performed**.
- All six slides in real R2: **not yet available**, because only two folders currently exist.
