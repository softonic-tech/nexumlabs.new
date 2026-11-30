-- Tigerlabz catalogue seed (products + variants)
-- Images: public/assets/products/*.png (also used by the storefront)
-- Prefer the JS seeder (uploads to Storage):
--   node admin/scripts/seed-tigerlabz-catalogue.mjs
-- Or run this SQL after schema.sql if you only need rows with local image paths.

insert into public.products (
  id, name, aka, sub, tag, cat, category_label, cas, mw, lot, form, purity,
  storage_lyophilised, storage_reconstituted, reconstitution, composition,
  perks, research_focus, description, story, hue, active, sort_order
) values
(
  'rt', 'RT', '{}'::text[],
  'GLP-axis research peptide for metabolic pathway studies.',
  'Best seller', 'metabolic', 'GLP Research', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'GLP-axis research peptide for metabolic pathway studies.',
  'RT research material from Tigerlabz.',
  '#f7c04a', true, 0
),
(
  'tesa', 'Tesa', '{}'::text[],
  'Growth-hormone releasing hormone analogue for recovery research.',
  'Best seller', 'recovery', 'Recovery', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Growth-hormone releasing hormone analogue for recovery research.',
  'Tesa research material from Tigerlabz.',
  '#e8a020', true, 1
),
(
  'ghk-cu', 'GHK-Cu', '{}'::text[],
  'Copper peptide for skin and tissue research applications.',
  '', 'skin', 'Skin Care', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Copper peptide for skin and tissue research applications.',
  'GHK-Cu research material from Tigerlabz.',
  '#efb56a', true, 2
),
(
  'bpc-157', 'BPC-157', '{}'::text[],
  'Body protection compound for tissue-repair research.',
  'Best seller', 'recovery', 'Recovery', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Body protection compound for tissue-repair research.',
  'BPC-157 research material from Tigerlabz.',
  '#e8a020', true, 3
),
(
  'tb-500', 'TB-500', '{}'::text[],
  'Thymosin beta-4 fragment for recovery and mobility research.',
  '', 'recovery', 'Recovery', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Thymosin beta-4 fragment for recovery and mobility research.',
  'TB-500 research material from Tigerlabz.',
  '#e8a020', true, 4
),
(
  'semax', 'Semax', '{}'::text[],
  'Heptapeptide for cognitive and neuroregulatory research.',
  'Best seller', 'cognitive', 'Cognitive', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Heptapeptide for cognitive and neuroregulatory research.',
  'Semax research material from Tigerlabz.',
  '#c89b4a', true, 5
),
(
  'mots-c', 'MOTS-C', '{}'::text[],
  'Mitochondrial-derived peptide. Cellular energy research.',
  '', 'longevity', 'Longevity', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Mitochondrial-derived peptide. Cellular energy research.',
  'MOTS-C research material from Tigerlabz.',
  '#d4a85a', true, 6
),
(
  'cjc-ipa', 'CJC + IPA · No DAC', '{}'::text[],
  'GHRH analogue stack (No DAC) for short-acting GH-axis research.',
  'Best seller', 'recovery', 'Recovery', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'GHRH analogue stack (No DAC) for short-acting GH-axis research.',
  'CJC + IPA · No DAC research material from Tigerlabz.',
  '#e8a020', true, 7
),
(
  'mt-2', 'MT-2', '{}'::text[],
  'Melanocortin receptor agonist research peptide.',
  '', 'skin', 'Skin Care', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Melanocortin receptor agonist research peptide.',
  'MT-2 research material from Tigerlabz.',
  '#efb56a', true, 8
),
(
  'mt-1', 'MT-1', '{}'::text[],
  'Alpha-MSH analogue for melanocortin pathway research.',
  '', 'skin', 'Skin Care', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Alpha-MSH analogue for melanocortin pathway research.',
  'MT-1 research material from Tigerlabz.',
  '#efb56a', true, 9
),
(
  'tirzepatide', 'Tirzepatide', '{}'::text[],
  'Dual GIP/GLP-1 receptor agonist for metabolic research.',
  'Best seller', 'metabolic', 'GLP Research', null, '', '',
  'Lyophilised powder', '99%+',
  '-20 °C — protect from light & moisture',
  '2–8 °C — use within 28 days',
  'Bacteriostatic water (recommended)',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Dual GIP/GLP-1 receptor agonist for metabolic research.',
  'Tirzepatide research material from Tigerlabz.',
  '#f7c04a', true, 10
),
(
  'bac-water', 'Bac Water', '{}'::text[],
  'Sterile bacteriostatic water for laboratory reconstitution.',
  '', 'lab', 'Lab Supplies', null, '', '',
  'Sterile solution', '',
  'Room temperature — protect from light',
  '',
  '',
  '[]'::jsonb, '{}'::text[], '{}'::text[],
  'Sterile bacteriostatic water for laboratory reconstitution.',
  'Bac Water research material from Tigerlabz.',
  '#b8873d', true, 11
)
on conflict (id) do update set
  name = excluded.name,
  sub = excluded.sub,
  tag = excluded.tag,
  cat = excluded.cat,
  category_label = excluded.category_label,
  form = excluded.form,
  purity = excluded.purity,
  description = excluded.description,
  story = excluded.story,
  hue = excluded.hue,
  active = excluded.active,
  sort_order = excluded.sort_order;

insert into public.product_variants (
  product_id, variant_key, label, price, img, stock, active, sort_order
) values
('rt', '10mg', '10 mg', 135, '/assets/products/rt-10mg.png', 12, true, 0),
('rt', '20mg', '20 mg', 208, '/assets/products/rt-20mg.png', 100, true, 1),
('tesa', '10mg', '10 mg', 130, '/assets/products/tesa-10mg.png', 12, true, 0),
('tesa', '20mg', '20 mg', 210, '/assets/products/tesa-20mg.png', 100, true, 1),
('ghk-cu', '50mg', '50 mg', 70, '/assets/products/ghk-cu-50mg.png', 100, true, 0),
('bpc-157', '10mg', '10 mg', 80, '/assets/products/bpc-157-10mg.png', 12, true, 0),
('tb-500', '10mg', '10 mg', 115, '/assets/products/tb-500-10mg.png', 12, true, 0),
('semax', '10mg', '10 mg', 55, '/assets/products/semax-10mg.png', 12, true, 0),
('mots-c', '10mg', '10 mg', 80, '/assets/products/mots-c-10mg.png', 100, true, 0),
('mots-c', '20mg', '20 mg', 130, '/assets/products/mots-c-20mg.png', 100, true, 1),
('mots-c', '40mg', '40 mg', 145, '/assets/products/mots-c-40mg.png', 100, true, 2),
('cjc-ipa', '10mg', '10 mg', 115, '/assets/products/cjc-ipa-10mg.png', 12, true, 0),
('mt-2', '10mg', '10 mg', 65, '/assets/products/mt-2-10mg.png', 12, true, 0),
('mt-1', '10mg', '10 mg', 65, '/assets/products/mt-1-10mg.png', 100, true, 0),
('tirzepatide', '10mg', '10 mg', 120, '/assets/products/tirzepatide-10mg.png', 12, true, 0),
('tirzepatide', '20mg', '20 mg', 168, '/assets/products/tirzepatide-20mg.png', 100, true, 1),
('bac-water', '10ml', '10 ml', 10, '/assets/products/bac-water-10ml.png', 100, true, 0)
on conflict (product_id, variant_key) do update set
  label = excluded.label,
  price = excluded.price,
  img = excluded.img,
  stock = excluded.stock,
  active = excluded.active,
  sort_order = excluded.sort_order;
