"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
function run(context, rel) { vm.runInContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), context, { filename: rel }); }
(async () => {
  const calls = [];
  const api = { auth: {
    signUp: async (value) => (calls.push(["signUp", value]), { data: { user: { id: "u1" }, session: null }, error: null }),
    signInWithPassword: async (value) => (calls.push(["signIn", value]), { data: { session: { user: { id: "u1" } } }, error: null }),
    signInWithOAuth: async (value) => (calls.push(["oauth", value]), { data: {}, error: null }),
    signInWithOtp: async (value) => (calls.push(["magic", value]), { data: {}, error: null }),
    resend: async (value) => (calls.push(["resend", value]), { data: {}, error: null }),
    resetPasswordForEmail: async (email, options) => (calls.push(["reset", { email, options }]), { data: {}, error: null }),
    updateUser: async (value, options) => (calls.push(["update", { value, options }]), { data: {}, error: null }),
    signOut: async (options) => (calls.push(["signOut", options]), { error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  const context = vm.createContext({ console, URL, location: { hostname:"morphora.cl", origin: "https://morphora.cl", pathname: "/index.html" }, MORPHORA_BACKEND_CONFIG: { auth: { redirectUrl: "https://morphora.cl/", googleEnabled: true } }, MorphoraBackend: { ready: Promise.resolve(), getClient: () => api, status: () => ({ mode: "cloud-ready", configured: true }) } });
  context.window = context; context.globalThis = context;
  run(context, "backend/auth-service.js");
  assert.strictEqual(context.MorphoraAuth.version, 3);
  assert.strictEqual(context.MorphoraAuth.redirectUrl(), "https://morphora.cl/");
  assert.strictEqual(context.MorphoraAuth.flowRedirect("recovery"), "https://morphora.cl/?morphora_auth=recovery");
  assert.throws(() => context.MorphoraAuth.flowRedirect("https://evil.example/"), /Unknown authentication flow/);
  assert.strictEqual(context.MorphoraAuth.availability().available, true);
  await context.MorphoraAuth.signUp({ email: "student@example.com", password: "12345678", displayName: "Student One", language: "es" });
  await context.MorphoraAuth.signInWithPassword({ email: "student@example.com", password: "12345678" });
  await context.MorphoraAuth.requestPasswordReset("student@example.com");
  await context.MorphoraAuth.resendSignupConfirmation("student@example.com");
  await context.MorphoraAuth.sendMagicLink("student@example.com");
  await context.MorphoraAuth.changeEmail("new@example.com");
  await context.MorphoraAuth.updatePassword("abcdefgh");
  await context.MorphoraAuth.signInWithGoogle();
  await context.MorphoraAuth.signOut({ scope:"local" });
  const get = (name) => calls.find(([key]) => key === name)[1];
  assert.strictEqual(get("signUp").options.data.display_name, "Student One");
  assert.strictEqual(get("signUp").options.data.language, "es");
  assert.strictEqual(get("signUp").options.emailRedirectTo, "https://morphora.cl/?morphora_auth=confirmation");
  assert.strictEqual(get("reset").options.redirectTo, "https://morphora.cl/?morphora_auth=recovery");
  assert.strictEqual(get("resend").type, "signup");
  assert.strictEqual(get("resend").options.emailRedirectTo, "https://morphora.cl/?morphora_auth=confirmation");
  assert.strictEqual(get("magic").options.shouldCreateUser, false);
  assert.strictEqual(get("magic").options.emailRedirectTo, "https://morphora.cl/?morphora_auth=magic");
  assert.strictEqual(get("update").value.email, "new@example.com");
  assert.strictEqual(get("update").options.emailRedirectTo, "https://morphora.cl/?morphora_auth=email-change");
  assert.strictEqual(get("oauth").provider, "google");
  assert.strictEqual(get("oauth").options.redirectTo, "https://morphora.cl/");
  assert.strictEqual(get("signOut").scope, "local");

  context.location.hostname = "127.0.0.1";
  context.location.origin = "http://127.0.0.1:5500";
  context.location.pathname = "/index.html";
  assert.strictEqual(context.MorphoraAuth.redirectUrl(), "http://127.0.0.1:5500/index.html");
  assert.strictEqual(context.MorphoraAuth.flowRedirect("recovery"), "http://127.0.0.1:5500/index.html?morphora_auth=recovery");
  console.log("MORPHORA authentication runtime test");
  console.log("✓ Signup, resend, magic link, recovery, email change, password update, OAuth and sign-out use Supabase v2 auth methods");
  console.log("✓ Email redirects carry safe flow intents on the configured site (or exact Live Server origin)");
  console.log("✓ Magic links never automatically create an account; unknown flow intents are rejected");
})();
