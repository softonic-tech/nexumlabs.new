# Nexum Labs — Stripe backend

Stripe-only Node.js API ported from Pepnova (`pepnova-backend/src/payments`).

## Endpoints

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/payments/stripe/payment-intent` | Pepnova checkout payload | `{ client_secret, payment_intent_id, order_number, order_id }` |
| `POST` | `/payments/stripe/webhook` | Stripe signed raw body | `{ received: true }` |
| `GET` | `/health` | — | `{ ok, stripe }` |

## Payload (same as Pepnova)

```json
{
  "customer_email": "a@b.com",
  "customer_first_name": "Ada",
  "customer_last_name": "Lovelace",
  "customer_phone": "",
  "shipping_address": "1 Street",
  "shipping_suburb": "City",
  "shipping_state": "NL",
  "shipping_postcode": "1000",
  "shipping_method": "standard",
  "shipping_cost": 8.95,
  "subtotal": 94.99,
  "discount_amount": 0,
  "points_redeemed": 0,
  "total": 103.94,
  "currency": "eur",
  "age_verified": true,
  "customer_notes": "",
  "affiliate_code": null,
  "user_id": null,
  "items": [
    {
      "product_id": "tirz",
      "name": "Tirzepatide",
      "dosage": "20 MG",
      "price": 94.99,
      "quantity": 1
    }
  ]
}
```

## Storefront flow (Pepnova-style)

1. Checkout submit → `POST /api/payments/stripe/payment-intent`
2. Backend creates Supabase order + Stripe PaymentIntent (**total only**, no product names)
3. Frontend shows Stripe Elements with `client_secret`
4. User pays on-page → redirect/nav to `/order/{id}?paid=1`
5. Webhook `payment_intent.succeeded` marks order **Payment received**

## Setup

```bash
cd backend
cp .env.example .env
# set STRIPE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL
npm install
npm run dev
```

Root `.env` also needs:
- `VITE_STRIPE_PUBLISHABLE_KEY=pk_test_…`
- `VITE_STRIPE_API_URL=http://localhost:4000`

From repo root: `npm run backend:dev` (alongside `npm run dev`)

Vite proxies `/api/payments` → `http://localhost:4000` (override with `VITE_STRIPE_API_URL`).

## Webhook (local)

```bash
stripe listen --forward-to localhost:4000/payments/stripe/webhook
```

Put the printed `whsec_…` in `STRIPE_WEBHOOK_SECRET`.
