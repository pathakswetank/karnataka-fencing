-- Everything on the website that staff can add, edit or delete (apart from results,
-- athletes and championship dates). Run in the SQL Editor after schema.sql. Safe to run again.
create table if not exists public.content (
  id       bigint generated always as identity primary key,
  section  text not null check (section in ('committee', 'officials', 'messages', 'districts', 'centres', 'news',
             'circulars', 'gallery', 'past', 'affiliations', 'about', 'contact')),
  position int not null default 0,
  data     jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) <= 20000)
);
alter table public.content enable row level security;
drop policy if exists "anyone reads content" on public.content;
create policy "anyone reads content" on public.content for select using (true);
drop policy if exists "staff manage content" on public.content;
create policy "staff manage content" on public.content for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.content to anon, authenticated;
grant insert, update, delete on public.content to authenticated;

-- Photos and PDF files. Public to view; only staff can add or remove.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('site', 'site', true, 10485760, array['image/jpeg', 'application/pdf'])
  on conflict (id) do nothing;
drop policy if exists "staff manage site files" on storage.objects;
create policy "staff manage site files" on storage.objects for all to authenticated
  using (bucket_id = 'site' and public.is_admin())
  with check (bucket_id = 'site' and public.is_admin());

-- The content already on the website. Added only when the table is empty.
insert into public.content (section, position, data)
select * from (values
  ('committee', 1, '{"name": "Mr. Dashrath Rai", "designation": "President", "photo": "assets/committee/dashrath-rai.jpg"}'::jsonb),
  ('committee', 2, '{"name": "Dr. Sanjay", "designation": "Vice President", "photo": "assets/committee/sanjay.jpg"}'::jsonb),
  ('committee', 3, '{"name": "Ms. Lakshmi N", "designation": "Vice President", "photo": "assets/committee/lakshmi-n.jpg"}'::jsonb),
  ('committee', 4, '{"name": "Mr. C G Shashivardhan", "designation": "Vice President", "photo": "assets/committee/shashivardhan.jpg"}'::jsonb),
  ('committee', 5, '{"name": "Mr. Srinivasmurthy", "designation": "Vice President", "photo": "assets/committee/srinivasmurthy.jpg"}'::jsonb),
  ('committee', 6, '{"name": "Mr. R. Prakash", "designation": "Secretary", "photo": "assets/committee/r-prakash.jpg"}'::jsonb),
  ('committee', 7, '{"name": "Mr. Mohan Reddy", "designation": "Treasurer", "photo": "assets/committee/mohan-reddy.jpg"}'::jsonb),
  ('committee', 8, '{"name": "Mr. Sudheer V B", "designation": "Joint Secretary", "photo": "assets/committee/sudheer-v-b.jpg"}'::jsonb),
  ('committee', 9, '{"name": "Mr. Mohan Kumar J E", "designation": "Joint Secretary", "photo": "assets/committee/mohan-kumar-j-e.jpg"}'::jsonb),
  ('committee', 10, '{"name": "Mr. Anche Ashwath", "designation": "Executive Committee Member"}'::jsonb),
  ('committee', 11, '{"name": "Mr. Gajananda", "designation": "Executive Committee Member"}'::jsonb),
  ('committee', 12, '{"name": "Mr. Nanjundegowda", "designation": "Executive Committee Member"}'::jsonb),
  ('committee', 13, '{"name": "Mr. Prabhudev H", "designation": "Executive Committee Member"}'::jsonb),
  ('messages', 1, '{"role": "President", "name": "Mr. Dashrath Rai", "photo": "assets/committee/dashrath-rai.jpg", "quote": "Fencing is a sport that promotes discipline, courage, confidence, concentration and sportsmanship.", "body": "Dear Fencing Fraternity,\n\nIt gives me great pleasure to welcome you to the official website of the Karnataka Fencing Association.\n\nFencing is a sport that promotes discipline, courage, confidence, concentration and sportsmanship. Our vision is to take fencing to every district of Karnataka and provide aspiring athletes with opportunities to develop their skills and achieve excellence at state, national and international levels.\n\nAs an Association, we are committed to strengthening grassroots development, establishing quality training facilities, supporting talented athletes, and developing qualified coaches and technical officials. We will continue to work closely with our affiliated district associations, clubs, coaches, parents and sporting institutions to create a strong and sustainable fencing ecosystem in Karnataka.\n\nI encourage our young athletes to pursue their sporting dreams with dedication, determination and commitment. Together, let us work towards making Karnataka a leading state in Indian fencing."}'::jsonb),
  ('messages', 2, '{"role": "Secretary", "name": "Mr. R. Prakash", "photo": "assets/committee/r-prakash.jpg", "quote": "We firmly believe that every district has the potential to produce outstanding fencers.", "body": "Dear Fencing Fraternity,\n\nIt is my privilege to welcome you to the official website of the Karnataka Fencing Association.\n\nOur primary objective is to take the sport of fencing to every corner of Karnataka and make it accessible to aspiring athletes, particularly young talent at the grassroots level. We firmly believe that every district has the potential to produce outstanding fencers, and it is our responsibility to identify, encourage and provide them with the right opportunities, guidance and facilities.\n\nThe Association is committed to expanding fencing activities across all districts, strengthening district associations, establishing quality training centres, conducting systematic coaching programmes and organising competitions at various levels. We will also focus on developing qualified coaches, technical officials and administrators to build a strong foundation for the future of fencing.\n\nThrough the collective efforts of our district associations, coaches, athletes, parents, educational institutions and sports administrators, we aim to create a vibrant and inclusive fencing culture throughout Karnataka.\n\nLet us work together with dedication, unity and a shared vision to take Karnataka fencing to greater heights and produce athletes who can represent our State and Nation with pride at national and international competitions.\n\nTogether, let us take fencing to every district, every institution and every aspiring athlete in Karnataka."}'::jsonb),
  ('districts', 1, '{"name": "Bengaluru Urban District", "location": "12.9716, 77.5946"}'::jsonb),
  ('districts', 2, '{"name": "Bengaluru Rural District", "location": "13.2468, 77.712"}'::jsonb),
  ('districts', 3, '{"name": "Tumakuru District", "location": "13.3409, 77.101"}'::jsonb),
  ('districts', 4, '{"name": "Ramanagara District", "location": "12.7209, 77.2809"}'::jsonb),
  ('districts', 5, '{"name": "Mandya District", "location": "12.5242, 76.8958"}'::jsonb),
  ('districts', 6, '{"name": "Chamarajanagara District", "location": "11.9261, 76.9437"}'::jsonb),
  ('districts', 7, '{"name": "Kolar District", "location": "13.1362, 78.1291"}'::jsonb),
  ('districts', 8, '{"name": "Chikkaballapura District", "location": "13.4355, 77.7315"}'::jsonb),
  ('districts', 9, '{"name": "Udupi District", "location": "13.3409, 74.7421"}'::jsonb),
  ('districts', 10, '{"name": "Bidar District", "location": "17.9104, 77.5199"}'::jsonb),
  ('districts', 11, '{"name": "Hassan District", "location": "13.0072, 76.0962"}'::jsonb),
  ('districts', 12, '{"name": "Madikeri District", "location": "12.4244, 75.7382"}'::jsonb),
  ('districts', 13, '{"name": "Shivamogga District", "location": "13.9299, 75.5681"}'::jsonb),
  ('districts', 14, '{"name": "Mysuru District", "location": "12.2958, 76.6394"}'::jsonb),
  ('districts', 15, '{"name": "Belagavi District", "location": "15.8497, 74.4977"}'::jsonb),
  ('districts', 16, '{"name": "Dharwad District", "location": "15.4589, 75.0078"}'::jsonb),
  ('districts', 17, '{"name": "Mangaluru District", "location": "12.9141, 74.856"}'::jsonb),
  ('districts', 18, '{"name": "Raichur District", "location": "16.2076, 77.3463"}'::jsonb),
  ('centres', 1, '{"name": "Sree Kanteerava Stadium", "town": "Bengaluru", "location": "12.96918, 77.59266"}'::jsonb),
  ('centres', 2, '{"name": "Koramangala Indoor Stadium", "town": "Bengaluru", "location": "12.94325, 77.62285"}'::jsonb),
  ('centres', 3, '{"name": "Gopalan Sports Center", "town": "Whitefield, Bengaluru", "location": "12.98467, 77.71628"}'::jsonb),
  ('centres', 4, '{"name": "Khelo India Fencing Center", "town": "Devanahalli", "location": "13.2468, 77.712", "note": "Pin shows the town, not the exact building."}'::jsonb),
  ('centres', 5, '{"name": "Fencing Center by Sports Authority of Karnataka", "town": "Santhemarahalli, Chamarajanagar", "location": "12.04136, 76.98447", "note": "Pin shows the town, not the exact building."}'::jsonb),
  ('centres', 6, '{"name": "Khelo India Fencing Center", "town": "Santhemarahalli, Chamarajanagar", "location": "12.04136, 76.98447", "note": "Pin shows the town, not the exact building."}'::jsonb),
  ('gallery', 1, '{"photo": "assets/gallery/dsc06334.jpg", "thumb": "assets/gallery/thumbs/dsc06334.jpg", "caption": "Stage banner for the Karnataka State Fencing Championship, 7–9 August 2026", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 2, '{"photo": "assets/gallery/dsc06381.jpg", "thumb": "assets/gallery/thumbs/dsc06381.jpg", "caption": "Two fencers on guard during a bout", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 3, '{"photo": "assets/gallery/dsc07027.jpg", "thumb": "assets/gallery/thumbs/dsc07027.jpg", "caption": "Bouts in progress across the competition hall", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 4, '{"photo": "assets/gallery/dsc07029.jpg", "thumb": "assets/gallery/thumbs/dsc07029.jpg", "caption": "A fencer lunging during a bout", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 5, '{"photo": "assets/gallery/dsc07074.jpg", "thumb": "assets/gallery/thumbs/dsc07074.jpg", "caption": "Fencers mid-bout beside the scoring box", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 6, '{"photo": "assets/gallery/dsc07094.jpg", "thumb": "assets/gallery/thumbs/dsc07094.jpg", "caption": "Fencers competing on the piste", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 7, '{"photo": "assets/gallery/dsc07127.jpg", "thumb": "assets/gallery/thumbs/dsc07127.jpg", "caption": "A fencer advancing on her opponent", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 8, '{"photo": "assets/gallery/dsc07131.jpg", "thumb": "assets/gallery/thumbs/dsc07131.jpg", "caption": "A fencer attacking with a lunge", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 9, '{"photo": "assets/gallery/dsc07146.jpg", "thumb": "assets/gallery/thumbs/dsc07146.jpg", "caption": "Two fencers exchanging during a bout", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('gallery', 10, '{"photo": "assets/gallery/dsc07220.jpg", "thumb": "assets/gallery/thumbs/dsc07220.jpg", "caption": "A fencer lunging as the scoreboard shows the score", "album": "Karnataka State Fencing Championship, 7–9 August 2026"}'::jsonb),
  ('past', 1, '{"title": "State Championship 2026", "year": "2026", "details": "Gopalan Sports Center"}'::jsonb),
  ('past', 2, '{"title": "State Championship 2025", "year": "2025", "details": "Koramangala Indoor Stadium, Bengaluru · 25–27 September 2025"}'::jsonb),
  ('affiliations', 1, '{"name": "Fencing Association of India (FAI)", "description": "Affiliated with the national governing body for fencing in India."}'::jsonb),
  ('affiliations', 2, '{"name": "Karnataka Olympic Association (KOA)", "description": "Affiliated with the state Olympic association."}'::jsonb),
  ('affiliations', 3, '{"name": "Sports Authority of Karnataka (SAK)", "description": "Recognised by the Sports Authority of Karnataka, Government of Karnataka."}'::jsonb),
  ('about', 1, '{"heading": "History", "body": "The Karnataka Fencing Association works towards the systematic development and promotion of fencing throughout Karnataka. The Association aims to establish a strong fencing network through district associations, recognised training centres, qualified coaches and structured competitions."}'::jsonb),
  ('about', 2, '{"heading": "Vision", "body": "To establish Karnataka as one of India''s leading states in fencing by developing world-class athletes, strengthening grassroots participation and creating a professional sporting ecosystem."}'::jsonb),
  ('about', 3, '{"heading": "Mission", "body": "Promote fencing across all districts of Karnataka.\nIdentify and nurture young sporting talent.\nEstablish quality fencing training centres.\nDevelop qualified coaches, referees and technical officials.\nOrganise district, state and national-level competitions.\nEncourage participation of women and youth in fencing.\nProvide athletes with opportunities to compete at national and international levels.\nMaintain transparency, accountability and good sports governance."}'::jsonb),
  ('contact', 1, '{"office": "Koramangala Indoor Stadium, Bengaluru", "registered": "#821, 12th Main, 1st ‘A’ Cross, 4th Block, Next to Telephone Exchange, Koramangala, Bengaluru – 560034"}'::jsonb)
) as seed (section, position, data)
where not exists (select 1 from public.content);
