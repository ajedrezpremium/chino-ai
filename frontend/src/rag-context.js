// Chiño AI — Núcleo RAG compartido entre la UI y la evaluación automática.
// Recuperación híbrida (vectorial + keyword + categoría), rerank local y
// selección de fuentes. Sin dependencias de React ni del navegador.
import { expandQuery, normalizeText } from './rag-query.js'

// Extrae la cita de un hecho verificado:
//   "[Libro: Título · p.12] ..."  → libro con página
//   "[Libro: Título] ..."         → libro sin página (TXT)
//   source_name / source_url      → fuente web
export function parseFactCitation(factText, sourceName, sourceUrl) {
  const text = String(factText || '')
  const book = text.match(/^\[Libro:\s*([^\]]+)\]\s*/i)
  if (book) {
    let title = book[1].trim()
    let page = null
    const pg = title.match(/^(.*?)\s*·\s*p\.?\s*(\d+)$/i)
    if (pg) { title = pg[1].trim(); page = parseInt(pg[2], 10) }
    return { kind: 'libro', name: title, page, url: sourceUrl || null }
  }
  const src = text.match(/^\[Fuente:\s*([^\]]+)\]\s*/i)
  if (src) return { kind: 'fuente', name: src[1].trim(), page: null, url: sourceUrl || null }
  if (sourceName) return { kind: 'web', name: sourceName, page: null, url: sourceUrl || null }
  return null
}

export const factBody = (factText) => String(factText || '').replace(/^\[(?:Libro|Fuente):[^\]]+\]\s*/i, '').trim()

// Palabras que no sirven para decidir si una respuesta usa una fuente.
export const CITE_STOP = new Set(['fue', 'son', 'era', 'ser', 'tiene', 'tienen', 'desde', 'hasta', 'sobre', 'cuando', 'donde', 'porque', 'para', 'como', 'pero', 'mas', 'muy', 'todo', 'toda', 'todos', 'todas', 'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'aquel', 'aquella', 'sus', 'nuestro', 'nuestra', 'libro', 'libros', 'futbol', 'celta', 'vigo', 'real', 'club', 'pregunta', 'preguntas', 'desafio', 'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'were', 'have', 'this', 'that', 'these', 'those', 'from', 'with', 'about', 'into', 'than', 'then', 'also', 'just', 'some', 'more', 'most'])
const looseNorm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const wordSet = (s) => new Set(looseNorm(s).split(/[^a-z0-9ñ]+/).filter(w => w.length >= 4 && !CITE_STOP.has(w)))

// ¿La respuesta del modelo usa realmente el hecho de libro asociado a la fuente?
// Evita mostrar chips de fuentes que el modelo no utilizó (p. ej. en rechazos).
export function answerUsesSource(answer, source, question) {
  if (source.kind !== 'libro') return true
  const ans = looseNorm(answer)
  if (source.page && new RegExp(`(?:^|\\s)p\\.?\\s*${source.page}(?:\\s|$)`).test(ans.replace(/[^a-z0-9.]+/g, ' '))) return true
  const ansWords = new Set(ans.split(/[^a-z0-9ñ]+/).filter(Boolean))
  const qWords = wordSet(question)
  let hits = 0
  for (const w of wordSet((source.evidence || []).join(' '))) {
    if (qWords.has(w)) continue
    if (ansWords.has(w) || ansWords.has(w + 's') || ansWords.has(w + 'es')) {
      hits++
      if (hits >= 2) return true
    }
  }
  return false
}

export const CAT_MAP = {
  economia: ['presupuesto', 'presuposto', 'salario', 'dinero', 'ingreso', 'gasto', 'venta', 'traspaso', 'deuda', 'millon', 'limite', 'financi'],
  estadio: ['estadio', 'balaidos', 'aforo', 'capacidad', 'remodel', 'grada', 'afouteza', 'tour', 'visita', 'museo'],
  sedes: ['sede', 'sedes', 'asede', 'afouteza', 'celta360', 'instalaci', 'oficina', 'headquarter', 'venue', 'location', 'address', 'direccion', 'contacto', 'contact', 'lugar', 'donde', 'onde', 'where'],
  adestradores: ['entrenador', 'adestrador', 'coach', 'tecnico', 'director'],
  presidentes: ['presidente', 'presidenta', 'directiva', 'mouriño', 'ges'],
  europa: ['europa', 'uefa', 'champions', 'europa league', 'intertoto', 'suplemento'],
  historia: ['fundacion', 'historia', 'fusion', '1923', 'origen', 'orixe', 'copa', 'subcampeon'],
  plantilla: ['plantilla', 'xogador', 'jugador', 'fichaxe', 'fichaje', 'contrato', 'cesion', 'mercado', 'canteira', 'cantera'],
  xogadores: ['porteiro', 'portero', 'goleador', 'zamora', 'gol', 'goles', 'mejor', 'mellor', 'partidos', 'aspas', 'mostovoi'],
  liga: ['liga', 'clasificacion', 'tabla', 'posicion', 'puesto', 'puntos', 'lider', 'jornada', 'descenso', 'ascenso'],
  servicios: ['abono', 'abonado', 'renovar', 'renovacion', 'carnet', 'entrada', 'entradas', 'taquilla', 'precio', 'cuesta', 'cuestan', 'horario', 'alojamiento', 'store', 'sponsors', 'museum', 'membership', 'tour', 'historia', 'legends', 'galeria', 'noticias', 'resultados', 'calendario']
}

// Sedes e lugares oficiais do RC Celta: fallback local citable (sempre dispoñible
// aínda que Supabase non responda). Mesmo texto que supabase/seed_sedes_oficiales.sql.
export const LOCAL_PLACE_FACTS = [
  {
    fact_text: 'Lugares oficiales del RC Celta (1 de 3): A Sede, en c/ Príncipe 44, 36202 Vigo (Pontevedra). Es un espacio oficial del club con Restaurante Silabario (reservas 986 077 363), Café A Sede, tienda oficial, Clínica RC Celta (886 160 955) y Salón Regio. Contacto, reservas y eventos: asede@rccelta.es · teléfono 986 110 900 · https://asede.rccelta.es/es/',
    category: 'sedes', verified: true,
    source_name: 'A Sede · RC Celta',
    source_url: 'https://asede.rccelta.es/es/'
  },
  {
    fact_text: 'Lugares oficiales del RC Celta (2 de 3): Celta · El Club, web oficial https://rccelta.es/, con el Estadio Municipal de Abanca Balaídos en Av. de Balaídos, s/n, 36210 Vigo (Pontevedra), teléfono 986 213 233, y A Madroa. Atención al Celtista: celtistas@celta.gal; Abonados: abonados@celta.gal; teléfono 986 213 230 (L-V 10:00-14:00 y 16:00-19:00). Más información: https://rccelta.es/club/instalaciones/',
    category: 'sedes', verified: true,
    source_name: 'Celta · El Club',
    source_url: 'https://rccelta.es/'
  },
  {
    fact_text: 'Lugares oficiales del RC Celta (3 de 3): Ciudad Deportiva Afouteza | Celta360, en Camiño do Monte do Coto, 53, 36416 Pontevedra (Mos). Es la ciudad deportiva del club y sede del proyecto Celta360. Contacto: info@celta360.gal · teléfono +34 986 110 900 · formulario en https://celta360.gal/contacto · más información en https://rccelta.es/club/instalaciones/',
    category: 'sedes', verified: true,
    source_name: 'Celta360 · Ciudad Deportiva Afouteza',
    source_url: 'https://celta360.gal/contacto'
  },
]

export const STOP_WORDS = new Set(['que', 'el', 'la', 'los', 'las', 'un', 'una', 'del', 'en', 'por', 'con', 'para', 'es', 'se', 'su', 'al', 'lo', 'como', 'mas', 'pero', 'sus', 'le', 'ya', 'este', 'entre', 'todo', 'esta', 'sin', 'era', 'muy', 'cual', 'quien', 'a', 'e', 'i', 'o', 'u', 'the', 'of', 'and', 'to', 'in', 'is', 'it', 'for', 'on', 'with', 'as', 'at', 'from', 'or', 'an', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out', 'has', 'are', 'have', 'been', 'would', 'could', 'should', 'what', 'when', 'where', 'why', 'how', 'which', 'that', 'this', 'these', 'those', 'do', 'does', 'did'])

export function tokensOf(s, stopWords = STOP_WORDS) {
  return new Set(normalizeText(s).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !stopWords.has(w)))
}

// Rerank local (gratis, sin LLM): solapamiento léxico con la pregunta + MMR.
// Evita mandar decenas de hechos ruidosos: elige los más relevantes y diversos.
export function rankFacts(entries, userText, extra = [], maxN = 12) {
  const qTokens = tokensOf(userText + ' ' + extra.join(' '))
  const scored = entries.map((e) => {
    const toks = tokensOf(e.text)
    let overlap = 0
    for (const w of qTokens) if (toks.has(w)) overlap++
    return { ...e, toks, overlap }
  })
  if (scored.length <= maxN) return scored
  const pool = [...scored].sort((a, b) => b.overlap - a.overlap)
  const chosen = []
  while (chosen.length < maxN && pool.length) {
    let best = 0, bestVal = -Infinity
    pool.forEach((c, i) => {
      let maxSim = 0
      for (const s of chosen) {
        let inter = 0
        for (const w of c.toks) if (s.toks.has(w)) inter++
        maxSim = Math.max(maxSim, inter / Math.max(1, Math.min(c.toks.size, s.toks.size)))
      }
      const val = c.overlap - 0.8 * maxSim
      if (val > bestVal) { bestVal = val; best = i }
    })
    chosen.push(pool.splice(best, 1)[0])
  }
  return chosen
}

// Fuentes citables: solo hechos con fuente que compartan términos
// distintivos (≥4 letras, no genéricos) con la pregunta.
export function selectSources(selected, userText) {
  const qCiteTokens = [...tokensOf(userText)].filter(w => w.length >= 4 && !CITE_STOP.has(w))
  const citeHits = (text) => {
    let n = 0
    for (const w of tokensOf(text)) if (qCiteTokens.includes(w)) n++
    return n
  }
  const sourcePool = selected
    .filter(e => e.citation)
    .map(e => ({ e, hits: citeHits(e.text) }))
    .filter(x => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
  const minHits = sourcePool.length ? Math.ceil(sourcePool[0].hits * 0.5) : 0
  const sourceMap = new Map()
  for (const { e, hits } of sourcePool) {
    if (hits < minHits) break
    const c = e.citation
    const key = c.kind === 'libro'
      ? `libro:${c.name}:${c.page || ''}`
      : (c.url || `src:${c.name}`)
    let src = sourceMap.get(key)
    if (!src) {
      if (sourceMap.size >= 3) break
      src = { ...c, evidence: [] }
      sourceMap.set(key, src)
    }
    src.evidence.push(e.text)
  }
  return [...sourceMap.values()]
}

/**
 * Crea el recuperador de hechos que usa la UI (y que replica la evaluación).
 * @param {{ supabase: import('@supabase/supabase-js').SupabaseClient, getEmbedding: (text: string) => Promise<number[]|null> }} deps
 */
export function createFactRetriever({ supabase, getEmbedding }) {
  return async function fetchRelevantFacts(userText) {
    const seen = new Set()
    const merged = []
    const pushFacts = (arr) => {
      for (const f of arr || []) {
        const ft = typeof f === 'string' ? f : f.fact_text
        if (!ft || seen.has(ft)) continue
        seen.add(ft)
        const sourceName = f?.source_name || null
        const sourceUrl = f?.source_url || null
        merged.push({
          text: factBody(ft) || ft,
          sourceName,
          sourceUrl,
          citation: parseFactCitation(ft, sourceName, sourceUrl),
        })
      }
    }
    const vectorJob = (async () => {
      try {
        const embedding = await getEmbedding(userText)
        if (embedding) {
          const { data } = await supabase.rpc('match_knowledge', {
            query_embedding: embedding,
            match_threshold: 0.6,
            match_count: 25
          })
          pushFacts(data)
        }
      } catch {}
    })()

    // Keyword + full-text + categoría (siempre se ejecuta para fusionar)
    const expanded = expandQuery(userText)
    const t = normalizeText(userText + ' ' + expanded.extra.join(' '))
    const cats = Object.entries(CAT_MAP).filter(([_, kw]) => kw.some(k => t.includes(k))).map(([c]) => c)
    // Lugares oficiais: fallback local citable aínda que a BD falle ou aínda non teña a categoría
    if (cats.includes('sedes')) pushFacts(LOCAL_PLACE_FACTS)
    const words = expanded.base.filter(w => w.length > 2 && !STOP_WORDS.has(normalizeText(w)))
    const keywordTerms = [...new Set([...words, ...expanded.extra])].slice(0, 6)

    const keywordJob = (async () => {
      try {
        let query = supabase.from('knowledge_facts').select('fact_text, source_name, source_url').eq('verified', true)
        if (cats.length) query = query.in('category', cats)
        // ilike por término expandido (o fts de PostgREST non admite "websearch" e devolvía 400)
        if (keywordTerms.length) query = query.or(keywordTerms.map(w => `fact_text.ilike.%${w}%`).join(','))
        const { data } = await query.limit(25)
        pushFacts(data)
      } catch {}
      // Hechos de la categoría detectada: alta señal, siempre se incluyen
      if (cats.length) {
        try {
          const { data: fb } = await supabase.from('knowledge_facts').select('fact_text, source_name, source_url').eq('verified', true).in('category', cats).limit(25)
          pushFacts(fb)
        } catch {}
      }
    })()

    await Promise.all([vectorJob, keywordJob])

    if (merged.length === 0) {
      try {
        const { data: anyFacts } = await supabase.from('knowledge_facts').select('fact_text, source_name, source_url').eq('verified', true).limit(20)
        pushFacts(anyFacts)
      } catch {}
    }

    const selected = rankFacts(merged, userText, expanded.extra)
    let sources = selectSources(selected, userText)
    // Se a pregunta é sobre sedes/lugares oficiais, garante as fontes oficiais
    // (os 3 lugares) independentemente de como estea redactada a pregunta.
    if (cats.includes('sedes')) {
      const placeSources = LOCAL_PLACE_FACTS.map(f => parseFactCitation(f.fact_text, f.source_name, f.source_url)).filter(Boolean)
      const seenKeys = new Set(placeSources.map(s => s.url || `src:${s.name}`))
      sources = [...placeSources, ...sources.filter(s => !seenKeys.has(s.url || `src:${s.name}`))].slice(0, 3)
    }

    return {
      texts: selected.map(e => {
        const c = e.citation
        if (!c) return e.text
        const ref = `${c.name}${c.page ? ', p. ' + c.page : ''}${c.url ? ', ' + c.url : ''}`
        return `${e.text} (Fuente: ${ref})`
      }),
      sources,
    }
  }
}
