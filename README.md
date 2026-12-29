# WorkSense Command

Executive autonomous operations dashboard (React 19 + TypeScript + Tailwind v4 + Tremor Raw + Recharts) deployed via GitHub Pages and backed by a Google Apps Script JSON API.

## Security Architecture

- This public repository contains **only the frontend SPA**.
- Backend Apps Script source, Google Sheet IDs, Script IDs, internal worker emails, and API tokens are **never** committed here.
- Authentication happens at runtime via the **Token Gate** (`OPS_ADMIN_TOKEN` for full read/write or `OPS_VIEWER_TOKEN` for read-only), validated server-side against Apps Script `ScriptProperties`.

## Deploy to GitHub Pages

1. Push branch `main` to `https://github.com/<username>/worksense-command`.
2. In **Settings > Pages > Build and deployment > Source**, select **GitHub Actions**.
3. *(Optional)* In **Settings > Secrets and variables > Actions > Variables**, add `VITE_GAS_API_URL` with your deployed Google Apps Script Web App `/exec` URL to prefill the login form.
4. Open `https://<username>.github.io/worksense-command/`, enter your `/exec` URL (if not prefilled), and sign in with your access token from Apps Script `ScriptProperties`.

## Local Development & Verification

```bash
npm ci
npm run typecheck
npm run build:pages
npm run lint:ascii
```

## Notes

- Offline demo mode uses synthetic `DATA DEMO` data only.
- Tokens (`ws_adm_*`, `ws_vwr_*`) must stay in Apps Script `ScriptProperties` and browser `localStorage` only; rotate them immediately via `opsWeb_initApiTokens(true)` if ever exposed.
