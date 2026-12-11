# MORPHORA V5.1 — Cloud Publishing Studio

**Starting point:** User-supplied MORPHORA V5.0.5 Auth Emails V1.1 source.
**Scope:** Anatomy: edits to **existing** anatomical views, labels, translations, descriptions, quiz metadata and view titles. If the collection manifest changed (e.g. a view's button label), the publishing RPC updates the view and collection together. The Histology module and its private Cloudflare R2 Worker have not been modified.

## Deployment order — important

1. **Back up and pull the current GitHub repository first.** This source archive may not include every anatomical photograph or later change on GitHub. Prefer the V5.1 `UPDATE-ONLY.zip` rather than replacing the entire repository.
2. In the **MORPHORA Supabase project**, ensure the existing `admin@morphora.cl` account is present and verified. Open **SQL Editor** and execute `database/migrations/202612110001_v5_1_cloud_publishing.sql` once. This migration is designed to be re-runnable and touches only `morphora_atlas_*` tables/functions. It enrolls the existing admin's **user UUID**, not their mutable email, as the initial authorized editor. **Do not** run it in Plugin Match's Supabase project.
3. Verify the editor was enrolled (from SQL Editor):

   ```sql
   select u.email, e.user_id, e.granted_at
   from public.morphora_atlas_editors e
   join auth.users u on u.id = e.user_id;
   ```

4. Copy the contents of `MORPHORA-V5.1-CLOUD-STUDIO-UPDATE-ONLY.zip` into your **current** checked-out MORPHORA repository, keeping folder paths intact. Commit and push via GitHub Desktop. Wait until the GitHub Pages deployment succeeds. The existing deployment job uses `npm run check` and the site build.
5. Open `https://morphora.cl/` and sign in as `admin@morphora.cl`. Then open `https://morphora.cl/studio.html` in the **same browser profile**. Click **Refresh access**; it should say *Authorized editor*.
6. Pick an **existing** anatomical view. Change a harmless label description and click **Save cloud draft**. This stays private. Click **Publish live** and confirm. The Studio sends the validated JSON to Supabase, which creates a new published revision. If the collection's button labels were edited, both files publish atomically.
7. Open an incognito browser tab and navigate to that view at `https://morphora.cl/`. **Reload the atlas page** to see the new published content. GitHub commits are no longer needed for *subsequent view/manifest JSON edits*.
8. Publish a second change, then test **Previous published version → Restore selected** on that view. Rollback creates a new revision; it does not delete old history.

## Safeguards

- Browsers use only the existing **publishable Supabase key**. No service-role key, SQL credentials or Cloudflare R2 secrets should be inserted into HTML/JS.
- Only `auth.uid()` values in `morphora_atlas_editors` may call publishing RPCs. RLS hides drafts and revision history from non-editors. Published anatomical JSON is intentionally readable by the public.
- The SQL function verifies path, JSON structure, label coordinates and duplicate label IDs; Studio runs the existing detailed anatomical validator too.
- Publishing is atomic for a view + changed collection manifest. A stale session cannot overwrite another published revision without explicitly reloading.
- Site pages fall back to bundled static JSON if no cloud publication exists or Supabase is temporarily unavailable. **The fallback may be an older version** until cloud access returns; treat this as graceful degradation, not a guarantee of uninterrupted current content.
- Studio retains its local autosave/JSON export and GitHub folder-write tools as independent fallbacks.

## Limitations of V5.1

- The Cloud Publish button **does not upload binary photographs or DZI tiles**. It intentionally blocks new local views and changes to image sources/dimensions. Asset uploading and finalization will be a separate R2 workflow.
- The migration does not add new species or systems to the root catalog; those still require a code/data deployment.
- View/manifest cloud changes appear to readers **on the next page load/navigation**. Previously loaded views may remain cached until refresh. Cloud published content is not stored in the offline precache, so offline users receive bundled atlas content.
- The rollback selector supports versions published through V5.1. For the very first V5.1 publication, there is no earlier cloud revision; restoring the original bundled static document requires an explicitly planned administrative operation, not a rollback-button action.
- Multi-editor concurrent drafts are intentionally limited: a draft is shared per document, and only the editor who last saved it may publish it. We can develop a proper review queue for multiple scientific editors later.
- None of the SQL was executed against your private Supabase project in this environment. Local tests can verify JS and migration structure, **not Supabase permissions, transactional behavior, live publication or production reliability**. Test with a noncritical view first.
- The supplied source includes a pre-existing missing C1 image warning. This release does not repair it. Histology tile availability remains a separate V5.2 validation task.

## Troubleshooting

| Observation | Check |
|---|---|
| Not authorized | Are you signed in as `admin@morphora.cl` on this exact domain, and did the SQL migration enroll your auth.users UUID? |
| Missing table/function | SQL was not applied to the MORPHORA project, or the migration failed. Inspect the first SQL error rather than rerunning blindly. |
| Revision conflict | Reload the Studio view and review the latest published changes before saving a new draft. |
| Cloud draft saves but not published | Use **Publish live** after saving, and verify the status confirms a revision number. |
| New image or new view blocked | Expected in V5.1. The image must first be hosted through the separate image/R2 pipeline. |
| View still shows previous text | Fully reload the public atlas; check DevTools network for the Supabase published-document request and any API errors. |

## Next milestone: V5.2 Histology

Validate the actual current Cloudflare Worker and all six R2-hosted slide manifests/descriptor and sample tile routes; do not infer working status from this historical source snapshot. Then integrate a secure slide-publication pipeline and monitoring.
