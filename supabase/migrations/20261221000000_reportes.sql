-- Reportes de vecinos de todas las secciones del sitio: la tabla y los dos lugares para archivos. Ver reportes/README.md
create table if not exists public.reportes (
  id uuid primary key,
  seccion text not null check (seccion ~ '^[a-z]{3,30}$'),   -- la sección que lo recibió, como inundaciones
  fecha timestamptz not null default now(),
  lat double precision not null check (lat between -25.50 and -25.06),
  lon double precision not null check (lon between -57.78 and -57.42),
  datos jsonb not null default '{}'                            -- lo que pregunta la sección, como {"agua": "rodilla"}
    check (jsonb_typeof(datos) = 'object' and length(datos::text) <= 2000),
  gps boolean not null default false,          -- si usó la ubicación del teléfono
  tomada integer,                              -- minutos entre la foto y el envío, según el teléfono
  lejos integer,                               -- metros entre la foto y el lugar marcado, según el teléfono
  publicado boolean not null default false
);
create index if not exists reportes_fecha on public.reportes (fecha);

-- Solo el servicio, con la llave secreta, la lee y la cambia. Desde el navegador no se puede
alter table public.reportes enable row level security;
revoke all on table public.reportes from anon, authenticated;
grant select, insert, update, delete on table public.reportes to service_role;

-- pendientes: fotos sin revisar, privadas. publico: fotos autorizadas y la lista que lee el sitio. Adentro, una carpeta por sección
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('pendientes', 'pendientes', false, 716800, array['image/jpeg']),
  ('publico', 'publico', true, 716800, array['image/jpeg', 'application/json'])
on conflict (id) do nothing;
