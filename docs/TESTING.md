# Testing

```bash
npm run check       # types, automated tests, and both builds
npm test            # only the automated tests
```

The tests run both Workers inside Cloudflare's own runtime with a throwaway D1 database. They cover saving, retrying
and editing replies, tokens, validation, CORS, Turnstile, rate limits, dashboard sign-in (password and Access),
overwrite protection, CSV export, time zones and the RSVP deadline.

## Try it locally

`npm run dev`, then:

1. On http://localhost:5173 press **Send my reply** on an empty form: each problem is explained.
2. Choose **Sadly, no**: no guest count. Choose **Yes, with joy**: the gate opens and the count appears.
3. Send it, reload, and change it.
4. Copy the private link into a private window: the same reply opens there.
5. On http://localhost:8788 sign in, then add, edit, search, export and delete.

Local Turnstile uses Cloudflare's public test keys, which always pass.

## Check the live site

- [ ] Date, time, address and directions are right, on a phone.
- [ ] Reply from a phone, and once from inside Messenger or Viber, which use their own built-in browser.
- [ ] The reply appears in the dashboard. Edit it from the phone, then delete it from the dashboard.
- [ ] In a private window, the dashboard address asks for a sign-in and shows no guests.
- [ ] Send yourself the link in Messenger, Viber and WhatsApp: the house drawing appears.

Those apps remember previews. If you changed the image or wording after sharing, press **Scrape Again** in the
[Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) (Messenger); for Viber and WhatsApp,
add something like `?v=2` to the end of the link.
