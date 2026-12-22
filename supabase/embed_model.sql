-- Chiño AI · espacios vectoriales con modelo explícito (Gemini 1536 dims).
-- Idempotente. Aplicado 22-12-2026 vía pooler.
--
-- Motivo: al migrar de proveedor de embeddings (OpenRouter/OpenAI → Gemini)
-- los vectores de modelos distintos NO son comparables. La columna
-- embedding_model permite migrar por lotes sin mezclar espacios: match_knowledge
-- solo compara filas del mismo modelo, y reembed_gemini.py rellena el resto.

alter table public.knowledge_facts add column if not exists embedding_model text;

-- Antes de migrar todo, las filas ya re-embebidas con Gemini se marcaron con
-- embedding_model = 'gemini-embedding-001'; las antiguas quedaron con null
-- (su embedding no se usa hasta ser re-embebido).

create or replace function public.match_knowledge(
  query_embedding vector,
  match_threshold double precision default 0.7,
  match_count integer default 50
)
returns table(fact_text text, similarity double precision)
language sql
stable
as $function$
  select kf.fact_text, 1 - (kf.embedding <=> query_embedding) as similarity
  from public.knowledge_facts kf
  where kf.verified = true
    and kf.embedding is not null
    and kf.embedding_model = 'gemini-embedding-001'
    and 1 - (kf.embedding <=> query_embedding) > match_threshold
  order by kf.embedding <=> query_embedding
  limit match_count;
$function$;
