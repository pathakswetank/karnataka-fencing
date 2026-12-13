-- Announcement strip at the top of the site, and the Home page photos and text.
-- Run in the SQL Editor after content.sql. Safe to run again.
alter table public.content drop constraint if exists content_section_check;
alter table public.content add constraint content_section_check check (section in ('committee', 'officials', 'messages',
  'districts', 'centres', 'news', 'circulars', 'gallery', 'past', 'affiliations', 'about', 'contact', 'banner', 'bannertext', 'announcement'));

-- the banner as it is now
insert into public.content (section, position, data)
select 'banner', n, jsonb_build_object('photo', photo)
from unnest(array['assets/hero.jpg', 'assets/gallery/dsc07220.jpg', 'assets/gallery/dsc07131.jpg', 'assets/gallery/dsc06381.jpg'])
  with ordinality as slides (photo, n)
where not exists (select 1 from public.content where section = 'banner');

insert into public.content (section, position, data)
select 'bannertext', 1, jsonb_build_object('eyebrow', 'Official website · Bengaluru, Karnataka',
  'tagline', 'Taking fencing to every district, every institution and every aspiring athlete in Karnataka.')
where not exists (select 1 from public.content where section = 'bannertext');
