# Tigerlabz Admin

Supabase-powered admin panel for **orders**, **products**, **users**, **reviews**, and **settings** — styled to match the Tigerlabz storefront.

## Setup

### 1. Install

```bash
cd admin
npm install
```

### 2. Supabase project

1. Create a project at [supabase.com](https://supabase.com)
2. Open **SQL Editor** and run, in order:
   - `supabase/schema.sql`
   - `supabase/storage.sql` (product image bucket)
   - `supabase/storefront.sql` (profiles + reviews)
   - `supabase/site-settings.sql` (bank, promo, social)
   - `supabase/coa-documents.sql` / `supabase/product-coa.sql` (COA uploads)
   - `supabase/seed-products.sql` (optional)
   - `supabase/seed-admin.sql` (after creating your Auth user)
   - `supabase/fix-signup.sql` (optional — instant customer signup)

### 3. Create an admin user

1. Supabase → **Authentication** → **Users** → Add user (email + password)
2. Copy the user UUID
3. Edit `supabase/seed-admin.sql` with that UUID + email, then run it

### 4. Env

```bash
cp .env.example .env
```

Fill in:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

### 5. Run

From the repo root:

```bash
npm run admin:dev
```

Or from `admin/`:

```bash
npm run dev
```

Admin runs at **http://localhost:5174**

## Pages

| Route | Purpose |
|-------|---------|
| `/` | Overview dashboard |
| `/orders` | Order list + filters |
| `/orders/:id` | Order detail / fulfillment |
| `/products` | Catalogue |
| `/products/new` · `/products/:id` | Create / edit product |
| `/users` | Customers + loyalty points |
| `/reviews` | Review moderation |
| `/settings` | Bank, promo, shipping, site |

## Deploy

`admin/vercel.json` rewrites SPA routes. Point a Vercel project at the `admin` folder (or root with `admin:build`).

## Order confirmation emails (Resend)

Storefront checkout and **admin status changes** call Edge Function `send-email` (same pattern as PepLab).

Admin emails on status:
- Payment received
- Processing
- Shipped (simple notice — no carrier/tracking integration)
- Delivered
- Cancelled

From the **repo root**:

```bash
npx supabase login
npx supabase link --project-ref wlfjjmsnbulyangpzixj
npx supabase secrets set RESEND_API_KEY=re_xxx RESEND_FROM_EMAIL=noreply@tigerlabz.com RESEND_FROM_NAME=Tigerlabz
npx supabase functions deploy send-email --no-verify-jwt
```

Verify `tigerlabz.com` (or your from-domain) in Resend first. Auth SMTP (signup/reset) is separate — dashboard Authentication → SMTP.
