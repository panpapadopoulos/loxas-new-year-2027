# Putting the invitation online

> Steps 1 to 4, 6B and the `/newyear` address were completed on December 27, 2026. They are kept here for reference.

Allow about 30 minutes. Everything fits in the free plans of GitHub and Cloudflare.
Run commands from the project folder.

**Accounts.** `npm run cf -- …` keeps a Cloudflare sign-in just for this project, apart from any other
account on this computer. Use it, not `npx wrangler`, for anything that touches Cloudflare.

## 1. Sign in to Cloudflare

Your browser must be signed in to the *personal* Cloudflare account first (a private window helps).

```bash
npm run cf -- login --device
npm run cf -- whoami
```

Check that `whoami` shows the personal email. Then add its Account ID to **both** `workers/api/wrangler.jsonc`
and `workers/admin/wrangler.jsonc`, below `"name"`, so a deploy can never go to another account:

```jsonc
"account_id": "the-id-from-whoami",
```

## 2. Create the database

```bash
npm run cf -- d1 create loxas-rsvp
```

Copy the printed `database_id` into **both** `wrangler.jsonc` files, replacing the zeros. Then create the tables:

```bash
npm run db:deploy
```

## 3. Create the Turnstile widget (anti-spam)

Cloudflare dashboard → **Turnstile** → **Add widget**. Mode: **Managed**. Hostname: `panpapadopoulos.github.io`
(add your custom domain too, if you will use one). Keep the page open: you need the **site key** (public) in step 5
and the **secret key** in step 4.

## 4. Deploy the API

`ALLOWED_ORIGINS` in `workers/api/wrangler.jsonc` must be the invitation's address without a path:
`https://panpapadopoulos.github.io`.

```bash
npm run cf -- secret put TURNSTILE_SECRET_KEY -c workers/api/wrangler.jsonc   # paste the secret key
npm run deploy:api
```

If the first command asks to create the Worker, say yes. Note the printed address, like
`https://loxas-rsvp-api.<your-subdomain>.workers.dev`. Adding `/api/health` to it should show `{"ok":true}`.

## 5. Publish the invitation on GitHub Pages

1. Create a repository under `panpapadopoulos`. On GitHub's free plan it must be **public** for Pages, so everything in
   `party.config.ts`, including the street address, is readable there. To avoid that, set `address` to `null` and
   share it privately, or use GitHub Pro with a private repository. (The website itself is public either way.)
2. **Settings → Pages → Source: GitHub Actions**.
3. Both values below are public and already have working defaults in `.github/workflows/deploy-site.yml`. To override
   them, add **Settings → Secrets and variables → Actions → Variables**:

   | Variable | Value |
   |---|---|
   | `VITE_API_URL` | the API address from step 4 |
   | `VITE_TURNSTILE_SITE_KEY` | the site key from step 3 |

4. Push the project to `main`:

   ```bash
   git init -b main
   git add .
   git status          # streetview.jpg, .env.local and .dev.vars must NOT be listed
   git commit -m "New Year's invitation"
   git remote add origin https://github.com/panpapadopoulos/REPOSITORY.git
   git push -u origin main
   ```

The **Deploy invitation** workflow tests, builds and publishes. The address appears on its summary page.

## 6. Protect the dashboard

The dashboard stays locked until one of these is done.

### Option A: Cloudflare Access (preferred)

Each organizer signs in with a code sent to their own email; there is no password to share.

1. `npm run deploy:admin`
2. Cloudflare dashboard → **Workers & Pages** → `loxas-rsvp-admin` → **Settings → Domains & Routes** → turn on
   **Cloudflare Access** for the `workers.dev` address. A first use may ask you to choose a (free) Zero Trust plan and team name.
3. Copy the **Audience (AUD) tag** and your team domain, `<team>.cloudflareaccess.com`, into `ACCESS_AUD` and
   `ACCESS_TEAM_DOMAIN` in `workers/admin/wrangler.jsonc`.
4. In the Access application's policy, **Allow** only the organizers' email addresses. Remove any broader rule.
5. `npm run deploy:admin` again. The Worker now also checks the signature of every Access sign-in itself.

Do **not** turn on Access for `loxas-rsvp-api`: guests could no longer reply.

### Option B: a shared password

Leave the two `ACCESS_` values empty.

```bash
npm run deploy:admin
npm run cf -- secret put ADMIN_PASSWORD -c workers/admin/wrangler.jsonc
```

Use a long random password from a password manager. Under 12 characters, the dashboard stays locked. Guessing is
limited to 8 tries per 15 minutes per address. Changing the password signs everyone out.

## 7. Before you send the link

Work through "Check the live site" in [TESTING.md](TESTING.md).

---

## The address panagiotispapadopoulos.com/newyear

The Worker `loxas-invitation` answers only that path and shows the GitHub Pages site there; the rest of the domain is
unaffected. After changing `workers/site/`, run `npm run deploy:site-path`. To retire the address, delete that Worker.

## Using a whole domain or subdomain instead

Example: `party.example.com`.

1. At your DNS provider add a **CNAME** record: `party` → `panpapadopoulos.github.io`. If the domain is on Cloudflare,
   set it to **DNS only** (grey cloud) so GitHub can issue its certificate.
2. GitHub → **Settings → Pages → Custom domain** → `party.example.com`. Wait for the check, then tick **Enforce HTTPS**.
   No `CNAME` file is needed when deploying with Actions.
3. In `workers/api/wrangler.jsonc`: `"ALLOWED_ORIGINS": "https://party.example.com"`, then `npm run deploy:api`.
4. Turnstile → your widget → add `party.example.com` as a hostname.
5. GitHub → **Settings → Secrets and variables → Actions → Variables**: add `SITE_URL` = `https://party.example.com`, then
   **Actions → Deploy invitation → Run workflow**, so link previews use the new address.

For a bare domain (`example.com`), use GitHub's four `A` records instead of the CNAME:
[GitHub's guide](https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site).
Edit links and remembered replies belong to one address, so settle the domain **before** sending invitations.

The Workers can stay on `workers.dev`; guests never see those addresses.

## Where each setting lives

| Setting | Secret? | Production | Local |
|---|---|---|---|
| `TURNSTILE_SECRET_KEY` | **Yes** | Worker secret, `loxas-rsvp-api` | `workers/api/.dev.vars` |
| `ADMIN_PASSWORD` | **Yes** | Worker secret, `loxas-rsvp-admin` | `workers/admin/.dev.vars` |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | **Yes** | GitHub Actions secrets (optional) | not needed |
| `VITE_API_URL`, `VITE_TURNSTILE_SITE_KEY` | No | GitHub Actions variables | `.env.local` |
| `ALLOWED_ORIGINS`, `ACCESS_*`, `account_id`, `database_id` | No | `wrangler.jsonc` | `.dev.vars` if different |

Git ignores `.env.local`, `.dev.vars`, CSV exports and the house photograph.

## Optional: deploy the Workers from GitHub too

Otherwise, run `npm run deploy:api` and `npm run deploy:admin` yourself after changing them. **The API reads
`maxGuests` and the RSVP deadline from `party.config.ts`, so deploy it again after changing either.**

1. Cloudflare → **My Profile → API Tokens** → template **Edit Cloudflare Workers**, plus **Account · D1 · Edit**. Limit it to
   the personal account.
2. GitHub Actions **secrets**: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. GitHub Actions **variable**: `DEPLOY_WORKERS` = `true`.

## After the party

Export the CSV if you want to keep it, then delete the guests' data: `npm run cf -- d1 delete loxas-rsvp`.
