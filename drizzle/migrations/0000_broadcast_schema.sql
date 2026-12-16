create type public.app_role as enum ('admin','operator','viewer');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_operator(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','operator'))
$$;

create policy "own profile read or operators" on public.profiles for select to authenticated using (id = auth.uid() or public.is_operator(auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "read own roles or admin" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admin grants roles" on public.user_roles for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "admin revokes roles" on public.user_roles for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- First user becomes admin; everyone else starts as viewer until an admin promotes them.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'viewer');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.broadcast_sessions (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null,
  live jsonb,
  preview jsonb,
  visible boolean not null default true,
  blackout boolean not null default false,
  revision bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
grant select on public.broadcast_sessions to anon;
grant select, insert, update, delete on public.broadcast_sessions to authenticated;
grant all on public.broadcast_sessions to service_role;
alter table public.broadcast_sessions enable row level security;
create policy "outputs read sessions" on public.broadcast_sessions for select to anon, authenticated using (true);
create policy "operators insert sessions" on public.broadcast_sessions for insert to authenticated with check (public.is_operator(auth.uid()));
create policy "operators update sessions" on public.broadcast_sessions for update to authenticated using (public.is_operator(auth.uid())) with check (public.is_operator(auth.uid()));
create policy "admins delete sessions" on public.broadcast_sessions for delete to authenticated using (public.has_role(auth.uid(),'admin'));
alter publication supabase_realtime add table public.broadcast_sessions;

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'custom',
  layout text not null default 'fullscreen' check (layout in ('fullscreen','lowerthird')),
  design jsonb not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.templates to authenticated;
grant all on public.templates to service_role;
alter table public.templates enable row level security;
create policy "operators read templates" on public.templates for select to authenticated using (public.is_operator(auth.uid()));
create policy "operators write templates" on public.templates for insert to authenticated with check (public.is_operator(auth.uid()));
create policy "operators update templates" on public.templates for update to authenticated using (public.is_operator(auth.uid()));
create policy "operators delete templates" on public.templates for delete to authenticated using (public.is_operator(auth.uid()));

create table public.saved_verses (
  id uuid primary key default gen_random_uuid(),
  reference text not null,
  text text not null,
  translation text not null,
  note text,
  position int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.saved_verses to authenticated;
grant all on public.saved_verses to service_role;
alter table public.saved_verses enable row level security;
create policy "operators read verses" on public.saved_verses for select to authenticated using (public.is_operator(auth.uid()));
create policy "operators add verses" on public.saved_verses for insert to authenticated with check (public.is_operator(auth.uid()));
create policy "operators edit verses" on public.saved_verses for update to authenticated using (public.is_operator(auth.uid()));
create policy "operators delete verses" on public.saved_verses for delete to authenticated using (public.is_operator(auth.uid()));
alter publication supabase_realtime add table public.saved_verses;

create table public.bible_translations (
  code text primary key,
  name text not null,
  license text not null
);
grant select on public.bible_translations to authenticated;
grant insert, update, delete on public.bible_translations to authenticated;
grant all on public.bible_translations to service_role;
alter table public.bible_translations enable row level security;
create policy "signed in read translations" on public.bible_translations for select to authenticated using (true);
create policy "admin write translations" on public.bible_translations for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.bible_verses (
  translation text not null references public.bible_translations(code) on delete cascade,
  book text not null,
  book_order int not null,
  chapter int not null,
  verse int not null,
  text text not null,
  primary key (translation, book_order, chapter, verse)
);
grant select, insert, update, delete on public.bible_verses to authenticated;
grant all on public.bible_verses to service_role;
alter table public.bible_verses enable row level security;
create policy "signed in read verses" on public.bible_verses for select to authenticated using (true);
create policy "admin write verses" on public.bible_verses for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create index bible_verses_text_idx on public.bible_verses using gin (to_tsvector('english', text));

insert into public.broadcast_sessions (id, name) values ('main', 'Main Sanctuary');

insert into public.bible_translations (code, name, license) values ('KJV','King James Version','Public domain');
insert into public.bible_verses (translation, book, book_order, chapter, verse, text) values
('KJV','Genesis',1,1,1,'In the beginning God created the heaven and the earth.'),
('KJV','Genesis',1,1,2,'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.'),
('KJV','Genesis',1,1,3,'And God said, Let there be light: and there was light.'),
('KJV','Joshua',6,1,9,'Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.'),
('KJV','Psalms',19,23,1,'The LORD is my shepherd; I shall not want.'),
('KJV','Psalms',19,23,2,'He maketh me to lie down in green pastures: he leadeth me beside the still waters.'),
('KJV','Psalms',19,23,3,'He restoreth my soul: he leadeth me in the paths of righteousness for his name''s sake.'),
('KJV','Psalms',19,23,4,'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.'),
('KJV','Psalms',19,46,1,'God is our refuge and strength, a very present help in trouble.'),
('KJV','Psalms',19,119,105,'Thy word is a lamp unto my feet, and a light unto my path.'),
('KJV','Proverbs',20,3,5,'Trust in the LORD with all thine heart; and lean not unto thine own understanding.'),
('KJV','Proverbs',20,3,6,'In all thy ways acknowledge him, and he shall direct thy paths.'),
('KJV','Isaiah',23,40,31,'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.'),
('KJV','Isaiah',23,41,10,'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.'),
('KJV','Jeremiah',24,29,11,'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.'),
('KJV','Matthew',40,5,14,'Ye are the light of the world. A city that is set on an hill cannot be hid.'),
('KJV','Matthew',40,11,28,'Come unto me, all ye that labour and are heavy laden, and I will give you rest.'),
('KJV','Matthew',40,28,19,'Go ye therefore, and teach all nations, baptizing them in the name of the Father, and of the Son, and of the Holy Ghost:'),
('KJV','John',43,1,1,'In the beginning was the Word, and the Word was with God, and the Word was God.'),
('KJV','John',43,3,16,'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'),
('KJV','John',43,14,6,'Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.'),
('KJV','Romans',45,8,28,'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.'),
('KJV','Romans',45,12,2,'And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God.'),
('KJV','1 Corinthians',46,13,4,'Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up,'),
('KJV','Galatians',48,5,22,'But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith,'),
('KJV','Ephesians',49,2,8,'For by grace are ye saved through faith; and that not of yourselves: it is the gift of God:'),
('KJV','Philippians',50,4,6,'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.'),
('KJV','Philippians',50,4,13,'I can do all things through Christ which strengtheneth me.'),
('KJV','Hebrews',58,11,1,'Now faith is the substance of things hoped for, the evidence of things not seen.'),
('KJV','1 John',62,4,8,'He that loveth not knoweth not God; for God is love.');

insert into public.templates (name, kind, layout, design) values
('Scripture — Full', 'scripture', 'fullscreen', '{"background":"linear-gradient(180deg, rgba(10,14,28,0.92), rgba(10,14,28,0.98))","transition":"fade","elements":[{"id":"t","type":"text","x":200,"y":300,"w":1520,"h":400,"z":2,"opacity":1,"text":"{{text}}","fontFamily":"Cormorant Garamond","fontSize":64,"fontWeight":500,"color":"#f5efe0","align":"center"},{"id":"r","type":"text","x":200,"y":740,"w":1520,"h":80,"z":2,"opacity":1,"text":"{{reference}} · {{translation}}","fontFamily":"Inter Tight","fontSize":34,"fontWeight":600,"color":"#d9b25f","align":"center"}]}'),
('Scripture — Lower Third', 'scripture', 'lowerthird', '{"background":"transparent","transition":"slide","elements":[{"id":"bg","type":"rect","x":120,"y":760,"w":1680,"h":240,"z":1,"opacity":0.92,"fill":"#0b1020","radius":14},{"id":"bar","type":"rect","x":120,"y":760,"w":10,"h":240,"z":2,"opacity":1,"fill":"#d9b25f","radius":0},{"id":"t","type":"text","x":170,"y":785,"w":1590,"h":150,"z":3,"opacity":1,"text":"{{text}}","fontFamily":"Cormorant Garamond","fontSize":40,"fontWeight":500,"color":"#f5efe0","align":"left"},{"id":"r","type":"text","x":170,"y":940,"w":1590,"h":50,"z":3,"opacity":1,"text":"{{reference}} · {{translation}}","fontFamily":"Inter Tight","fontSize":26,"fontWeight":600,"color":"#d9b25f","align":"left"}]}'),
('Preacher', 'preacher', 'lowerthird', '{"background":"transparent","transition":"slide","elements":[{"id":"bg","type":"rect","x":120,"y":830,"w":820,"h":150,"z":1,"opacity":0.94,"fill":"#0b1020","radius":12},{"id":"bar","type":"rect","x":120,"y":830,"w":10,"h":150,"z":2,"opacity":1,"fill":"#d9b25f","radius":0},{"id":"n","type":"text","x":160,"y":848,"w":760,"h":64,"z":3,"opacity":1,"text":"{{title}}","fontFamily":"Inter Tight","fontSize":46,"fontWeight":700,"color":"#f5efe0","align":"left"},{"id":"s","type":"text","x":160,"y":915,"w":760,"h":44,"z":3,"opacity":1,"text":"{{subtitle}}","fontFamily":"Inter Tight","fontSize":28,"fontWeight":500,"color":"#d9b25f","align":"left"}]}'),
('Welcome', 'welcome', 'fullscreen', '{"background":"radial-gradient(circle at 50% 40%, #1b2445, #070a14)","transition":"fade","elements":[{"id":"a","type":"text","x":160,"y":380,"w":1600,"h":160,"z":2,"opacity":1,"text":"{{title}}","fontFamily":"Cormorant Garamond","fontSize":120,"fontWeight":600,"color":"#f5efe0","align":"center"},{"id":"b","type":"text","x":160,"y":580,"w":1600,"h":80,"z":2,"opacity":1,"text":"{{subtitle}}","fontFamily":"Inter Tight","fontSize":40,"fontWeight":500,"color":"#d9b25f","align":"center"}]}'),
('Service Info', 'service', 'fullscreen', '{"background":"linear-gradient(135deg, #0b1020, #1a2240)","transition":"fade","elements":[{"id":"a","type":"text","x":200,"y":330,"w":1520,"h":120,"z":2,"opacity":1,"text":"{{title}}","fontFamily":"Inter Tight","fontSize":84,"fontWeight":700,"color":"#f5efe0","align":"left"},{"id":"l","type":"rect","x":200,"y":470,"w":200,"h":6,"z":2,"opacity":1,"fill":"#d9b25f","radius":3},{"id":"b","type":"text","x":200,"y":510,"w":1520,"h":260,"z":2,"opacity":1,"text":"{{subtitle}}","fontFamily":"Inter Tight","fontSize":44,"fontWeight":400,"color":"#cfd6ea","align":"left"}]}'),
('Announcement', 'announcement', 'lowerthird', '{"background":"transparent","transition":"slide","elements":[{"id":"bg","type":"rect","x":0,"y":900,"w":1920,"h":120,"z":1,"opacity":0.95,"fill":"#d9b25f","radius":0},{"id":"t","type":"text","x":120,"y":925,"w":1680,"h":70,"z":2,"opacity":1,"text":"{{title}} — {{subtitle}}","fontFamily":"Inter Tight","fontSize":40,"fontWeight":700,"color":"#0b1020","align":"left"}]}'),
('Thank You', 'thanks', 'fullscreen', '{"background":"radial-gradient(circle at 50% 50%, #1b2445, #070a14)","transition":"fade","elements":[{"id":"a","type":"text","x":160,"y":420,"w":1600,"h":150,"z":2,"opacity":1,"text":"{{title}}","fontFamily":"Cormorant Garamond","fontSize":110,"fontWeight":600,"color":"#f5efe0","align":"center"},{"id":"b","type":"text","x":160,"y":590,"w":1600,"h":80,"z":2,"opacity":1,"text":"{{subtitle}}","fontFamily":"Inter Tight","fontSize":38,"fontWeight":500,"color":"#d9b25f","align":"center"}]}');