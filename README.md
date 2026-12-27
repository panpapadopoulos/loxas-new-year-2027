# New Year's Celebration 2027

An online invitation with RSVP, and a private guest list for the organizers.

| Part | Where it runs | Code |
|---|---|---|
| Invitation | GitHub Pages | `src/` |
| Its address, `panagiotispapadopoulos.com/newyear` | Cloudflare Worker `loxas-invitation` | `workers/site/` |
| RSVP API | Cloudflare Worker `loxas-rsvp-api` | `workers/api/` |
| Organizer dashboard | Cloudflare Worker `loxas-rsvp-admin` | `workers/admin/`, `admin/` |
| Replies | Cloudflare D1 `loxas-rsvp` | `workers/migrations/` |

**To change party details, wording, images or the RSVP deadline, edit [`config/party.config.ts`](config/party.config.ts).**
A mistake there (an impossible date, a missing time zone) stops the build with a plain explanation. After changing
the title wording, run `npm run art` to redraw the sharing image.

- [Put it online](docs/DEPLOYMENT.md), including custom domains and secrets
- [Test it](docs/TESTING.md)

## Run it on your computer

Needs Node 22 or newer.

```bash
npm install
cp .env.example .env.local
cp workers/api/.dev.vars.example workers/api/.dev.vars
cp workers/admin/.dev.vars.example workers/admin/.dev.vars
npm run dev
```

- Invitation: http://localhost:5173
- Dashboard: http://localhost:8788 (password: `local-organizer-password`)

Local replies live in `.wrangler/state` and never reach the real guest list.

## How replies are protected

- The public API can create a reply, and read or change one reply for whoever holds its private token. It has no
  route that lists guests. The dashboard is a separate Worker with its own sign-in.
- Edit tokens are 256-bit random values. The database keeps only their SHA-256 hash, so the guest list cannot be
  used to edit replies. The edit link carries the token after `#`, which browsers do not send to servers.
- Every new reply passes Cloudflare Turnstile, checked on the server for site and form. Test keys are refused in production.
- Requests are limited per address: a burst limit at the edge, and 15 new replies an hour counted in D1.
- Input is validated on the server and again by database constraints. CORS admits only the invitation's address.
- With no sign-in configured, the dashboard is locked, not open. CSV cells cannot run as spreadsheet formulas.
- What *is* public: everything in `party.config.ts`, including the address. The site asks search engines not to
  list it, but anyone with the link, or who finds the repository, can read it.
