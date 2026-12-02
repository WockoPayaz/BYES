# BYES development setup

## Authorize the development project

1. Sign in to the Supabase dashboard, open **byes-2026-dev**, and open **Project Settings → General**. Copy the Project ID (reference). Also check the organization name. This identifier is safe to share.
2. Open the Supabase connection in Codex. Choose **Connect**, sign in and authorize the organization that owns that project. If setting up the official MCP endpoint directly, choose the project in the Supabase MCP setup page and use its project-scoped URL, `https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF`. Enable the database tools for migration work. Reopen the session if tools have not appeared. [Official MCP setup](https://supabase.com/docs/guides/ai-tools/mcp)
3. An alternative for this Windows workspace is to open a terminal in D:\BYES, run `npx supabase login`, complete the Supabase authorization page and, if prompted, enter the displayed verification code in that terminal. Keep tokens and passwords in the provider or terminal. Tell Codex only the development reference and that authorization is complete.
4. Codex should verify the returned name and reference, inspect existing application tables and migration history, and run the Plan then Apply actions in `scripts/development-project.ps1` with the verified reference. These actions target that reference explicitly and exclude Vault and seed operations. A pre-existing conflicting schema requires reconciliation before applying. Verify migration history, RLS, bucket privacy, advisors and generated types afterwards. Do not run a hosted database reset.

The tests in this checkout use an isolated temporary database and generated synthetic identities. The hosted project did not receive any test data during local validation.

## Google and application URLs

1. In the development project open **Authentication → URL Configuration**. Set **Site URL** to `http://127.0.0.1:5174`. Under **Redirect URLs**, add `http://127.0.0.1:5174/auth/callback/` and save. Use that exact host and port when opening the app. Avoid wildcard and production redirect URLs.
2. Under **Authentication → Sign In / Providers → Google**, copy the callback URL displayed by Supabase. It normally ends in `/auth/v1/callback`.
3. Open Google Cloud Console and select a development Google Cloud project. Under **Google Auth Platform → Branding**, enter the approved app name, support email and developer contact. Under **Audience**, choose the appropriate testing audience and add only authorized development testers. Under **Data Access**, include the basic identity scopes for email and profile.
4. Under **Clients → Create client**, choose **Web application** and name it **BYES development**. Under **Authorized JavaScript origins** enter `http://127.0.0.1:5174`. Under **Authorized redirect URIs**, paste the Supabase callback from step 2. Create the client.
5. Return to the Supabase Google provider, enable it, enter Google's client ID and client secret there, and save. The Google secret belongs exclusively in this provider configuration. [Google provider guide](https://supabase.com/docs/guides/auth/social-login/auth-google)

## Local app configuration

Copy `.env.example` to the ignored `.env.local`. In the development project's **Connect** dialog copy its Project URL, then under **Settings → API Keys** copy its **publishable** key. Enter them as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Set `VITE_DEV_AUTH=true`, leave `VITE_EMAIL_LOGIN=false`, restart `npm run dev` and open `http://127.0.0.1:5174/login/`. A development key starts with `sb_publishable_`. Keep management tokens, database passwords, service-role keys and provider secrets out of frontend environment variables.

The account entry points are static HTML directories. They remain disabled on all non-loopback hosts, including Vercel and Cloudflare. The public homepage loads independently of the client and requires no database connection.

## Optional email sign-in

In **Authentication → Email → SMTP Settings** (or **Project Settings → Authentication → SMTP**), enable **Custom SMTP**. Enter the verified sender address and sender name, then the SMTP host, port, username and password supplied by your chosen provider. Save. Enable the **Email** provider, test delivery to a development inbox and configure suitable rate limits. Use the standard confirmation link template for PKCE. Open the link in the browser that requested it. Only then set `VITE_EMAIL_LOGIN=true` locally. Keep this option disabled until a sender and provider are approved. [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp)

## First administrator and hosted verification

1. Have the intended administrator complete Google sign-in once. In **Authentication → Users**, find the account, verify its Google identity with the organizer and copy its UUID. The ordinary sign-in creates only a profile.
2. Supply the verified UUID and project reference to Codex. The operator-only Bootstrap action uses the migration's one-time, serialized grant and creates an audit entry. It refuses a second bootstrap. Further role changes require a trusted, audited administrative workflow in a later pass.
3. In **Authentication → Multi-Factor Authentication**, enable TOTP enrollment and verification. Visit `/admin/` locally, scan the QR in the user's own authenticator, and enter its six-digit code. Avoid screenshots of the QR. Staff permissions require an AAL2 session.
4. On the verified hosted development project, complete sign-in, reload, logout, expired-link, ordinary-user denial and staff MFA tests with controlled accounts. Confirm the public and unqualified authenticated APIs cannot list sensitive storage objects, sign private paths or upload files. Keep registration disabled. Record results in PROGRESS.md.

Run `npm run test:db` to replay all migrations against throwaway PostgreSQL 17. Set `BYES_POSTGREST` to a verified PostgREST executable to include real loopback REST calls. Run `npm run test:auth` for browser fixture tests. Types in `src/auth/database.types.ts` were generated by Supabase postgres-meta against the migrated public schema. After a verified hosted change, regenerate with `supabase gen types --lang=typescript --schema public --remote=YOUR_VERIFIED_REF`, compare and typecheck before replacing the tracked file.


On Windows, if the downloaded PostgREST executable exits before printing its version, add the bundled PostgreSQL client library directory to the test process PATH. For PowerShell, use the following in the development terminal.

```powershell
$env:Path = (Resolve-Path "node_modules/@embedded-postgres/windows-x64/native/bin").Path + ";" + $env:Path
$env:BYES_POSTGREST = "C:\path\to\verified\postgrest.exe"
npm run test:db
```

## Current development connection

The hosted project byes-2026-dev (vtzhmwkhysgnrkhfbsug) is verified and migrated. The callback allowlist, public API schema and Git-ignored local client settings have been configured. Resume at **Google and application URLs**, step 3. The precise Google redirect URI is `https://vtzhmwkhysgnrkhfbsug.supabase.co/auth/v1/callback`. After saving the Google provider, open the local login page and complete a sign-in with a permitted development account.
