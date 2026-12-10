-- Per-product storefront review total (display only; does not create review rows).
-- NULL = use automatic boosted count in production (see src/lib/review-display-boost.js).

alter table public.products
  add column if not exists display_review_count int check (display_review_count is null or display_review_count >= 0);

comment on column public.products.display_review_count is
  'Optional storefront-only total shown to shoppers; real reviews stay in public.reviews';