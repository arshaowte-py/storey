# Storey

Website for Storey, a Pune studio that builds interactive 3D websites for real estate developers.

Static HTML, CSS and JavaScript with no build step. The five projects shown are original Storey concepts, not real developments.

## Run locally

    python3 -m http.server 8000

Then open http://localhost:8000. Forms only send once the site is on Netlify.

## Hosting

Netlify, publishing the repo root (see `netlify.toml`). Two Netlify Forms:

- `talk`: the main enquiry form
- `callback`: price, callback and site-visit requests from the showroom

Turn on email notifications for both under Site configuration > Forms.

## Layout

- `index.html`: the page
- `css/site.css`, `js/site.js`: styles and behaviour
- `js/data.js`: sample availability and buyer activity for the demo (kept in the browser)
- `js/pano.js`: the 360° room viewer (three.js bundle)
- `renders/`: Blender renders as WebP, plus their overlay data. `concept-01/film/buyer.mp4` is the phone film (Blender + phone_film.py).
