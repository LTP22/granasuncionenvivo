// Entrada del servicio en Supabase Edge Functions. Qué hace está en servicio.js; dónde guarda, en supabase.js
import {crear} from './servicio.js';
import {supabase} from './supabase.js';

const secretas = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
const llave = secretas.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
Deno.serve(crear({
  clave: Deno.env.get('CLAVE') ?? '',
  origenes: (Deno.env.get('ORIGENES') ?? 'https://granasuncionenvivo.online https://ltp22.github.io').split(/[\s,]+/),
  ...supabase(Deno.env.get('SUPABASE_URL') ?? '', llave),
}));
