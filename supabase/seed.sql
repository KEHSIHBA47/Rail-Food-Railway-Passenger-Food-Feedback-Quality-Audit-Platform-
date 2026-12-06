-- =====================================================================
-- RailFood demo data (OPTIONAL). Run after all migrations.
-- Creates three demo food packages with easy-to-remember tokens so you
-- can test the passenger flow immediately:
--   http://localhost:5173/feedback?token=DEMO-VEG-THALI-001
--   http://localhost:5173/feedback?token=DEMO-BIRYANI-0002
--   http://localhost:5173/feedback?token=DEMO-INACTIVE-003   (deactivated -> shows error)
-- Real packages created from the admin panel get random secure tokens.
-- =====================================================================
insert into public.food_packages
  (package_token, product_name, vendor_name, station_name, train_number,
   batch_number, manufacturing_date, expiry_date, is_active)
values
  ('DEMO-VEG-THALI-001', 'Veg Thali (Standard)', 'Annapurna Caterers', 'New Delhi (NDLS)', '12951',
   'AC-2026-1125-A', current_date, current_date + 1, true),
  ('DEMO-BIRYANI-0002', 'Chicken Biryani', 'Royal Rail Kitchens', 'Mumbai Central (MMCT)', '12952',
   'RRK-2026-1125-B', current_date, current_date + 1, true),
  ('DEMO-INACTIVE-003', 'Masala Dosa Combo', 'South Express Foods', 'Chennai Central (MAS)', '12621',
   'SEF-2026-1101-C', current_date - 24, current_date - 23, false)
on conflict (package_token) do nothing;

insert into public.quality_audits
  (vendor_name, station_name, product_name, audit_date, hygiene_score, packaging_score,
   quality_score, remarks, corrective_action, audit_status)
select * from (values
  ('Annapurna Caterers', 'New Delhi (NDLS)', 'Veg Thali (Standard)', current_date - 10, 8, 7, 8,
   'Kitchen clean. Storage temperature log incomplete.', 'Maintain daily temperature log.', 'completed'),
  ('Royal Rail Kitchens', 'Mumbai Central (MMCT)', 'Chicken Biryani', current_date - 4, 5, 6, 6,
   'Food handlers without gloves observed.', 'Mandatory glove use and staff hygiene training.', 'corrective_action_required')
) as v(vendor_name, station_name, product_name, audit_date, hygiene_score, packaging_score, quality_score, remarks, corrective_action, audit_status)
where not exists (select 1 from public.quality_audits); -- only on an empty table, so re-running adds no duplicates
