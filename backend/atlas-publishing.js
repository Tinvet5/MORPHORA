(() => {
  "use strict";

  // V5.1: JSON-only cloud publishing. No secret key or R2 write permission is
  // shipped to browsers. Supabase RLS + editor-only RPCs enforce authorization.
  const root = typeof window !== "undefined" ? window : globalThis;
  const Backend = root.MorphoraBackend;
  const PATH = /^data\/(views|collections)\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/;
  const knownRevisions = new Map();

  function validPath(path) { return typeof path === "string" && PATH.test(path); }
  function requirePath(path) {
    if (!validPath(path)) throw new Error(`Cloud publishing does not support this path: ${path}`);
    return path;
  }
  async function client({ required = false } = {}) {
    await Backend?.ready;
    const api = Backend?.getClient?.();
    if (required && !api) throw new Error("Supabase is unavailable. Sign in and try again.");
    return api || null;
  }
  function unwrap(result, fallback = null) {
    if (result?.error) throw new Error(result.error.message || "Cloud publishing request failed");
    return result?.data ?? fallback;
  }

  async function readPublished(path, { remember = true } = {}) {
    if (!validPath(path)) return null;
    const api = await client();
    if (!api) return null;
    const response = await api.from("morphora_atlas_published")
      .select("content,revision,published_at").eq("path", path).maybeSingle();
    const row = unwrap(response);
    if (remember) knownRevisions.set(path, row ? Number(row.revision) : 0);
    return row ? { content: row.content, revision: Number(row.revision), publishedAt: row.published_at } : null;
  }

  async function loadPublishedOrStatic(path, staticLoader) {
    if (validPath(path)) {
      let timeoutId = null;
      try {
        // Never make public anatomical exploration wait indefinitely for a
        // suspended Supabase instance or an unreliable mobile connection.
        const studio = /\/studio\.html$/.test(root.location?.pathname || "");
        const timeout = new Promise(resolve => {
          timeoutId = setTimeout(() => resolve({ timedOut: true }), studio ? 9000 : 2500);
        });
        const row = await Promise.race([readPublished(path, {remember:false}), timeout]);
        if (!row?.timedOut) {
          knownRevisions.set(path, row ? Number(row.revision) : 0);
          if (row?.content) return row.content;
        } else {
          knownRevisions.delete(path); // A stale static view must never be published over a newer cloud revision.
        }
      } catch (error) {
        console.warn(`MORPHORA cloud content unavailable for ${path}; using bundled JSON.`, error);
      } finally {
        if (timeoutId !== null) clearTimeout(timeoutId);
      }
    }
    return staticLoader();
  }

  async function isEditor() {
    const api = await client();
    if (!api) return false;
    const { data: userData, error: userError } = await api.auth.getUser();
    if (userError || !userData?.user) return false;
    return Boolean(unwrap(await api.rpc("morphora_atlas_is_editor"), false));
  }

  async function readDraft(path) {
    requirePath(path);
    const api = await client({ required: true });
    return unwrap(await api.from("morphora_atlas_drafts")
      .select("content,base_revision,updated_at,updated_by").eq("path", path).maybeSingle());
  }

  async function saveDraft(path, document, expectedRevision) {
    requirePath(path);
    const api = await client({ required: true });
    if (!Number.isInteger(expectedRevision) || expectedRevision < 0) throw new Error("Invalid revision");
    return unwrap(await api.rpc("morphora_atlas_save_draft", {
      p_path: path, p_document: document, p_expected_revision: expectedRevision
    }));
  }

  async function publish(documents) {
    if (!Array.isArray(documents) || documents.length < 1 || documents.length > 5) throw new Error("Invalid publish batch");
    const payload = documents.map(({ path, expectedRevision }) => ({
      path: requirePath(path), expected_revision: expectedRevision
    }));
    const api = await client({ required: true });
    const result = unwrap(await api.rpc("morphora_atlas_publish_batch", { p_documents: payload }));
    for (const row of result || []) knownRevisions.set(row.path, Number(row.revision));
    return result;
  }

  async function revisions(path) {
    requirePath(path);
    const api = await client({ required: true });
    return unwrap(await api.from("morphora_atlas_revisions")
      .select("revision,published_at").eq("path", path)
      .order("revision", { ascending: false }).limit(40), []);
  }

  async function rollback(path, targetRevision, expectedRevision) {
    requirePath(path);
    const api = await client({ required: true });
    const result = unwrap(await api.rpc("morphora_atlas_rollback", {
      p_path: path, p_target_revision: targetRevision, p_expected_revision: expectedRevision
    }));
    knownRevisions.set(path, Number(result.revision));
    return result;
  }

  root.MorphoraAtlasPublishing = Object.freeze({
    version: 1, validPath, readPublished, loadPublishedOrStatic, isEditor,
    readDraft, saveDraft, publish, revisions, rollback,
    knownRevision(path) { return knownRevisions.has(path) ? knownRevisions.get(path) : null; }
  });
})();
