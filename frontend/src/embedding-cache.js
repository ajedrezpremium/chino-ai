// Chiño AI · Caché local LRU de embeddings de consulta.
// Evita llamar a /api/embeddings (y gastar cuota de Gemini) cuando el usuario
// repite una pregunta parecida. Persistente en localStorage, acotada en
// entradas y tamaño. Solo guarda vectores del modelo indexado en Supabase
// (gemini-embedding-001); si cambia el modelo, subir STORAGE_KEY.

const STORAGE_KEY = 'chino_embed_cache_v1'
const CACHE_MODEL = import.meta.env.VITE_GEMINI_EMBED_MODEL || 'gemini-embedding-001'
const MAX_ENTRIES = 40
const TTL_MS = 30 * 24 * 60 * 60 * 1000
const MAX_CHARS = 1200000 // ~1,2 MB de JSON como máximo

export function embeddingCacheKey(text) {
  return String(text || '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(store) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)) } catch {}
}

function prune(store, now) {
  for (const k of Object.keys(store)) {
    const e = store[k]
    if (!e || !Array.isArray(e.v) || !e.v.length || now - (e.t || 0) > TTL_MS) delete store[k]
  }
  const keys = Object.keys(store)
  if (keys.length > MAX_ENTRIES) {
    keys.sort((a, b) => (store[a].a || 0) - (store[b].a || 0))
    for (const k of keys.slice(0, keys.length - MAX_ENTRIES)) delete store[k]
  }
  let json = JSON.stringify(store)
  while (json.length > MAX_CHARS) {
    const ks = Object.keys(store)
    if (!ks.length) break
    ks.sort((a, b) => (store[a].a || 0) - (store[b].a || 0))
    delete store[ks[0]]
    json = JSON.stringify(store)
  }
  return json
}

/** Devuelve { embedding, model } si hay una entrada válida para el texto. */
export function getCachedEmbedding(text) {
  const key = embeddingCacheKey(text)
  if (!key) return null
  const store = readStore()
  const entry = store[key]
  if (!entry || !Array.isArray(entry.v) || !entry.v.length) return null
  const now = Date.now()
  if (entry.m !== CACHE_MODEL || now - (entry.t || 0) > TTL_MS) {
    delete store[key]
    writeStore(store)
    return null
  }
  // LRU: marcar como usada recientemente
  entry.a = now
  store[key] = entry
  writeStore(store)
  return { embedding: entry.v, model: entry.m }
}

/** Guarda el embedding si es del modelo correcto. Devuelve true si se guardó. */
export function setCachedEmbedding(text, embedding, model) {
  const key = embeddingCacheKey(text)
  if (!key || !Array.isArray(embedding) || !embedding.length || model !== CACHE_MODEL) return false
  const store = readStore()
  const now = Date.now()
  // Redondear a 6 decimales: precisión sobrada para similitud coseno y JSON más pequeño.
  const compact = embedding.map((x) => Number(Number(x).toFixed(6)))
  store[key] = { v: compact, m: model, t: now, a: now }
  const json = prune(store, now)
  try {
    localStorage.setItem(STORAGE_KEY, json)
    return true
  } catch {
    // Cuota llena: limpiar y reintentar solo con esta entrada
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ [key]: store[key] }))
      return true
    } catch {
      return false
    }
  }
}
