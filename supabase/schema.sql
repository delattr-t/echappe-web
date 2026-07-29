-- ============================================================================
-- ÉCHAPPÉE — Schéma de la base (Supabase / PostgreSQL + PostGIS)
-- ============================================================================
-- À coller dans Supabase : projet → SQL Editor → New query → Run.
-- Crée le catalogue de lieux interrogeable par proximité géographique.
-- ============================================================================

-- 1) Extension géographique (recherche par distance, rayon, etc.)
create extension if not exists postgis;

-- ============================================================================
-- 2) Table des LIEUX (le catalogue)
-- ============================================================================
create table if not exists lieux (
  id            bigint generated always as identity primary key,
  titre         text not null,               -- titre Wikipédia exact, sert de clé logique
  nom           text,                         -- nom court d'affichage
  commune       text,
  departement   text,
  teaser        text,
  lat           double precision not null,
  lng           double precision not null,
  -- colonne géographique dérivée de lat/lng, remplie par trigger ci-dessous
  geo           geography(Point, 4326),
  rayon_m       integer not null default 450, -- rayon de déclenchement
  source        text default 'wikipedia',     -- provenance des faits
  cree_le       timestamptz not null default now(),
  maj_le        timestamptz not null default now(),
  unique (titre)
);

-- index géographique (recherche par proximité ultra-rapide)
create index if not exists lieux_geo_idx on lieux using gist (geo);
create index if not exists lieux_titre_idx on lieux (lower(titre));

-- ============================================================================
-- 3) Table des RÉCITS (un lieu a jusqu'à 3 niveaux : flash / recit / passion)
-- ============================================================================
create table if not exists recits (
  id            bigint generated always as identity primary key,
  lieu_id       bigint not null references lieux(id) on delete cascade,
  niveau        text not null check (niveau in ('flash','recit','passion')),
  texte         text not null,
  audio_url     text,                         -- pour plus tard : MP3 pré-généré
  modele        text,                         -- modèle qui a rédigé (traçabilité)
  cree_le       timestamptz not null default now(),
  unique (lieu_id, niveau)
);

-- ============================================================================
-- 4) Trigger : garde geo, maj_le synchronisés avec lat/lng
-- ============================================================================
create or replace function lieux_sync() returns trigger as $$
begin
  new.geo := st_setsrid(st_makepoint(new.lng, new.lat), 4326)::geography;
  new.maj_le := now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists lieux_sync_trg on lieux;
create trigger lieux_sync_trg
  before insert or update on lieux
  for each row execute function lieux_sync();

-- ============================================================================
-- 5) Fonction : lieux proches d'un point, triés par distance
--    Renvoie le lieu + ses récits disponibles (agrégés en JSON).
-- ============================================================================
create or replace function lieux_proches(
  p_lat double precision,
  p_lng double precision,
  p_rayon_m integer default 5000,
  p_limite integer default 10
)
returns table (
  id bigint,
  titre text,
  nom text,
  commune text,
  teaser text,
  lat double precision,
  lng double precision,
  rayon_m integer,
  distance_m double precision,
  recits jsonb
) as $$
  select
    l.id, l.titre, l.nom, l.commune, l.teaser, l.lat, l.lng, l.rayon_m,
    st_distance(l.geo, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) as distance_m,
    coalesce(
      (select jsonb_object_agg(r.niveau, jsonb_build_object('texte', r.texte, 'audio_url', r.audio_url))
       from recits r where r.lieu_id = l.id),
      '{}'::jsonb
    ) as recits
  from lieux l
  where st_dwithin(l.geo, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p_rayon_m)
  order by distance_m asc
  limit p_limite;
$$ language sql stable;

-- ============================================================================
-- 6) Sécurité : lecture publique, écriture réservée à la clé de service
-- ============================================================================
alter table lieux  enable row level security;
alter table recits enable row level security;

-- Lecture ouverte (l'app lit le catalogue sans authentification)
drop policy if exists lieux_lecture on lieux;
create policy lieux_lecture on lieux for select using (true);

drop policy if exists recits_lecture on recits;
create policy recits_lecture on recits for select using (true);

-- (L'écriture se fait via la clé "service_role" côté serveur, qui contourne RLS.)
