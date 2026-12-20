# Storey

Website for Storey: interactive property experiences for real estate developers. Static HTML, CSS and JavaScript, plus three back-end functions. The main site is on Vercel (storeyspaces.vercel.app); every push to `main` also updates the Netlify copy (storeyview.netlify.app).

## Buyer data

- `js/data.js` gives each visitor a random ID and sends what they explore to `/api/track`. No name or phone until they enquire.
- Both forms send the enquiry to `/api/lead`, together with what the visitor explored.
- On Vercel everything is stored in Upstash Redis: `v:<visitor>` and `l:<lead>`, listed in the sets `visitors` and `leads`.
- The sales dashboard is at `/app`. It shows demo data until you enter the admin key, then live data from `/api/admin`.

## Setup on Vercel (once)

1. Project > Storage > Create Database > Upstash for Redis (free plan) > connect it to this project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Project > Settings > Environment Variables: add `STOREY_ADMIN_KEY`, a long random value (for example from `openssl rand -hex 20`).
3. Optional email alert for each new lead: add `RESEND_API_KEY` (from resend.com) and `NOTIFY_EMAIL` (where alerts go; with Resend's test sender this must be the email on your Resend account).
4. Deployments > Redeploy, so the functions pick the variables up.

## Files

- `api/`: Vercel functions `track.js`, `lead.js`, `admin.js`; shared code in `api/_lib/store.js`
- `netlify/`: the same functions for the Netlify copy (Netlify Blobs); ignored by Vercel through `.vercelignore`
- `vercel.json` / `netlify.toml`: security and caching headers for each host
- `app/`: the sales dashboard
- `privacy.html`: what the site records and how to ask for deletion
- `renders/`: Blender renders as WebP, plus overlay data; `concept-01/film/buyer.mp4` is the phone film

## Embedding on a client's website

`embed.js` puts a project's explorer into any existing website. The client's web team adds:

```html
<script src="https://storeyspaces.vercel.app/embed.js" async></script>
<div data-storey data-project="concept-01" data-client="their-brand" data-accent="#2f5d50"></div>
<!-- or: <button data-storey data-mode="button" data-project="concept-01">Explore in 3D</button> -->
```

- `/embed?project=&client=&accent=&view=` is the explorer on its own: no Storey header or footer, client colour on the buttons, "Powered by Storey", "Book a site visit" opens the request sheet.
- `/embed` is the only page other sites may frame (see `vercel.json`).
- Enquiries go to `/api/lead` tagged with `extra.client`. Key moments are sent to the host page (no names or numbers) as a `storey` DOM event, to `dataLayer` and `gtag`, and enquiries to the Meta Pixel as `Lead` (site visits also as `Schedule`).
- Sample: `/demo/kestrel/` is a made-up developer site showing both ways.
