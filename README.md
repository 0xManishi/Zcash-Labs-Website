# Zcash Labs website

The static site for Zcash Labs: Home, Projects, Funding, Blog, Brand and the blog articles.

Live preview: https://zcash-labs-v3.vercel.app

## Structure

- `*.html`: one file per page
- `v3.css`, `v3-2.css`: site styles (`v3-2.css` loads after `v3.css` and holds the latest refinements)
- `v3.js`, `v3-2.js`: interactions (text reveal, illustrations, footer animation, copy-to-clipboard, blog filters)
- `diagrams.css`, `diagrams.js`: the dithered isometric illustrations
- `assets/`: logos, project marks and blog covers; `assets/brand/` holds the downloadable brand files

Fonts (Lora, Geist, Sora) load from jsDelivr.

## Run locally

No build step. Serve the folder with any static server, for example:

```
python3 -m http.server 8000
```

then open http://localhost:8000.

## Deploy

Any static host works. On Vercel, import the repo with the framework preset set to "Other" and no build command.
