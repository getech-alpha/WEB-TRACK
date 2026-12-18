-- WEB TRACK - Seed 7 WMSCOG Groups (Milestone 2.1)

insert into public.groups (name, slug, sort_order, is_active)
values
  ('Male Adult', 'male-adult', 1, true),
  ('Female Adult', 'female-adult', 2, true),
  ('Male Youth', 'male-youth', 3, true),
  ('Female Youth', 'female-youth', 4, true),
  ('Male Highschool', 'male-highschool', 5, true),
  ('Female Highschool', 'female-highschool', 6, true),
  ('Elementary Preschool', 'elementary-preschool', 7, true)
on conflict (slug) do nothing;