# Storey

Website for Storey: interactive property experiences for real estate developers. Static HTML, CSS and JavaScript, plus three Netlify Functions.

## Buyer data

- `js/data.js` gives each visitor a random ID and sends what they explore to `/api/track`. No name or phone until they enquire.
- Both forms send the enquiry to `/api/lead` (with what the visitor explored) and to Netlify Forms (for the email alert).
- Everything is stored in Netlify Blobs (store `storey`): `v/<visitor>` and `l/<lead>`.
- The sales dashboard is at `/app`. It shows demo data until you enter the admin key, then live data from `/api/admin`.

## Setup on Netlify (once)

1. Site configuration > Environment variables > Add a variable: `STOREY_ADMIN_KEY`, a long password of your choice.
2. Deploys > Trigger deploy, so the functions pick it up.
3. Site configuration > Forms: turn on email notifications for `talk` and `callback`.

## Files

- `netlify/functions/`: `track.mjs`, `lead.mjs`, `admin.mjs`; shared code in `netlify/lib/store.mjs`
- `app/`: the sales dashboard
- `privacy.html`: what the site records and how to ask for deletion
- `renders/`: Blender renders as WebP, plus overlay data; `concept-01/fly/` holds the scroll fly-in frames (w = desktop 16:9, p = phone portrait), rendered with phone_film.py
