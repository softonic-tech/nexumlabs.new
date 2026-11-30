# Tigerlabz (React + Vite)

Premium research peptides frontend — same design and content as the previous static site, now as a React SPA.

## Setup

```bash
npm install
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173`).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |

## Structure

- `src/pages/` — route pages (Home, Shop, About, etc.)
- `src/components/` — shared Header, Footer, Layout, FloatingShop
- `src/styles/future.css` — site styles
- `public/assets/` — images and favicon

## Catalogue data

The shop, product pages, and COA library load from **Supabase** (`VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env`).  
If Supabase is not configured, the app falls back to the static demo catalogue in `src/data/catalogue.js`.

Use `admin/` to manage products; optional one-off import scripts live under `admin/scripts/` (they may still call the old Nexum API for seeding only).

## Notes

- Client-side routing via React Router (`/shop`, `/about`, …).
- Shop search, category, and sort are controlled React fields (no horizontal filter scroll).
- Cart, wishlist, account, and newsletter submit remain frontend placeholders.
- Google Fonts needs a network connection; fallbacks apply offline.

For research use only. Not for human consumption.
