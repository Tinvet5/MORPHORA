# MORPHORA — Auth & Email integration V1.1

**Based on:** MORPHORA Anatomy V5.0.5 / Histology Library v0.8.3 Cloud Slides  
**Stack:** GitHub Pages · Supabase Auth · Resend SMTP · Cloudflare DNS  
**Scope:** Static frontend and Supabase authentication. No backend secrets are included.

## What changed

- Corrected password recovery: Supabase establishes a recovery session, which must show **Choose a new password** rather than the usual signed-in account profile. Successful recovery updates the password and attempts to end the local recovery session, returning the user to sign-in.
- Added clear handling for expired or invalid email links (including recovery links) and confirmation/sign-in callback feedback.
- Signup emails use a dedicated `morphora_auth=confirmation` callback; forgotten-password emails use `morphora_auth=recovery`.
- Added **Resend confirmation** on the pending-verification screen and on the sign-in screen.
- Added **Email me a sign-in link** for existing accounts (Supabase `signInWithOtp` with `shouldCreateUser: false`).
- Added signed-in **Change email** (requires verification) and **Change password** account settings.
- Extended Spanish and English strings, preserved existing account/profile/sync features.
- Added `assets/branding/morphora-email-logo.png` and backup HTML email templates in `email-templates/`.
- Updated the authentication service tests and added a recovery UI contract test.
- Preserved original Anatomy/Histology data, Cloudflare R2 Worker links and Supabase browser publishable key.

## Before deploying to production

1. **Back up your current GitHub repository.** This update is based on the uploaded *v0.8.3 Cloud Slides* source archive, which may not include more recent skull photographs, renamed **Rostral** view, or jaw collections. Merge newer content before replacing files on your live branch.
2. Confirm `auth.morphora.cl` is verified in Resend, and Supabase **Authentication → SMTP Settings** is correctly configured for `no-reply@auth.morphora.cl`.
3. In Supabase **Authentication → URL Configuration**, set **Site URL** to `https://morphora.cl/` and add the following **Additional Redirect URLs** (exact URLs are easiest to audit):

   ```text
   https://morphora.cl/?morphora_auth=confirmation
   https://morphora.cl/?morphora_auth=recovery
   https://morphora.cl/?morphora_auth=magic
   https://morphora.cl/?morphora_auth=email-change
   https://morphora.cl/
   ```

   If using VS Code Live Server for auth tests, also allow the **exact** local URL and port that opens MORPHORA, including its callback query variants; never allow an overly broad redirect on a production project. You may use a separate staging Supabase project instead.
4. Verify **Authentication → Providers → Email → Confirm email** is **enabled**.
5. Verify the following **Email Templates** are already installed and use the unchanged `{{ .ConfirmationURL }}` token: **Confirm signup**, **Reset password**, **Magic link**, **Invite user**, **Change email address**. Backup copies are under `email-templates/`. The email templates live in Supabase, **not** in GitHub Pages.
6. Verify `https://morphora.cl/assets/branding/morphora-email-logo.png` opens as an ordinary public image.
7. Google sign-in is **disabled in this source build** (`backend-config.js: auth.googleEnabled=false`). Enable it only after checking OAuth provider configuration, redirect URLs and existing login behavior.
8. Do not expose **Resend API keys**, **Supabase secret/service-role keys**, Cloudflare R2 private credentials, or other administrator secrets in frontend files.

## How to deploy

**Preferred:** Upload the **contents** of the source ZIP's top-level `MORPHORA-V5.0.5-Histology-Library-v0.8.3-Cloud-Slides/` directory to the **root** of your GitHub repository (merging with the current main branch after reviewing differences). Do **not** upload an extra nested folder. Your existing `.github/workflows/deploy-pages.yml` will run `npm run check`, build a cache-busted release, and deploy its `dist/` output. Do not manually push `dist/` to a repository that uses this workflow.

A separate deploy-only ZIP is also provided for static-site hosts; it is not needed when using the normal GitHub Actions workflow.

## Live test checklist

- [ ] Create a new email/password account with a fresh address → receives **Confirm signup** email with MORPHORA logo.
- [ ] Click the confirmation link → returns to MORPHORA; sign in is possible after verification.
- [ ] Attempt login before confirming → helpful message and **Resend confirmation** option.
- [ ] Forgot password → email arrives → click link → **New password / Confirm password** form appears (not a signed-in profile).
- [ ] Set new password → recovery session closes → log in with new password; old password fails.
- [ ] Click an expired/reset-used link → clear message and a way to request a new recovery email.
- [ ] Email me a sign-in link (existing account only) → click link → signed-in profile opens.
- [ ] Profile → request email address change → follow any confirmations from old/new email required by Supabase settings.
- [ ] Profile → change password while signed in → successful new password login (Supabase may require an additional reauthentication step if Secure Password Change is enabled).
- [ ] Sign out / in, switch between users → Anatomy personal notes and Histology data remain appropriately isolated.
- [ ] Test desktop and mobile and check that protected R2 slides continue working for signed-in users.

## Known limits and precautions

- Browser/UI contract and automated repository tests pass. **Real email delivery, Supabase link redemption, Google OAuth, and a complete end-to-end production-browser test have NOT been independently verified** in this package. Those require tests with your live Supabase/Resend environment.
- A pre-existing atlas validation warning remains: the cervical C1 dorsal data entry references a JPG not in this archive. It does not prevent this auth build, but do not call it a complete anatomical content release until reconciled.
- Supabase may send a change-email confirmation to **both** old and new addresses depending on your Secure Email Change setting.
- If **Secure Password Change** is enabled and Supabase returns `reauthentication_needed` in the signed-in change-password form, the user is prompted to use password recovery. No privileged bypass is implemented.
- `email-templates/` is reference source and not uploaded by the validated GitHub Pages release builder. Live email templates are configured in Supabase.
- The account UI does not contain administrator actions, open signups to administrative access, subscription billing, or privilege grants; these require separate server-side authorization policies.

## Developer verification

```bash
npm run check:auth-runtime
npm run check
npm run release:verify
```

The integration intentionally uses the existing Supabase v2 client and the application's established local-first data isolation and profile services.
