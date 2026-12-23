// Chiño AI — endpoint servidor de embeddings (Vercel Function).
// Cadena: Gemini (free tier, gemini-embedding-001, 1536 dims) → OpenRouter
// (openai/text-embedding-3-small). Claves SOLO en servidor.
// ⚠️ Todos los hechos almacenados deben usar el MISMO modelo que la consulta:
// tras cambiar de proveedor, re-embeddear la tabla (ingestion/reembed_gemini.py).

const GEMINI_MODEL = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001'
const EMBED_DIMS = 1536
const MODEL = process.env.EMBED_MODEL || 'openai/text-embedding-3-small'
const UPSTREAM = 'https://openrouter.ai/api/v1/embeddings'

async function embedGemini(text, key) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:embedContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      model: `models/${GEMINI_MODEL}`,
      content: { parts: [{ text }] },
      outputDimensionality: EMBED_DIMS,
    }),
  })
  if (!res.ok) throw new Error(`gemini ${res.status}`)
  const data = await res.json().catch(() => null)
  const values = data?.embedding?.values
  if (!Array.isArray(values) || !values.length) throw new Error('gemini empty')
  return { embedding: values, model: GEMINI_MODEL }
}

async function embedOpenRouter(text, key) {
  const upstream = await fetch(UPSTREAM, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: MODEL, input: text }),
  })
  if (!upstream.ok) throw new Error(`embeddings API ${upstream.status}`)
  const data = await upstream.json().catch(() => null)
  const embedding = data?.data?.[0]?.embedding
  if (!Array.isArray(embedding) || !embedding.length) throw new Error('empty embedding')
  return { embedding, model: MODEL }
}

const EMBED_CACHE_MAX = Number(process.env.CHINO_EMBED_CACHE_MAX || 200)
const EMBED_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const embedCache = new Map()
const embedCacheKey = (text) => text.toLowerCase().replace(/\s+/g, ' ').trim()

function cacheGet(key) {
  const e = embedCache.get(key)
  if (!e) return null
  if (Date.now() - e.t > EMBED_CACHE_TTL_MS) {
    embedCache.delete(key)
    return null
  }
  // LRU: mover al final (más reciente)
  embedCache.delete(key)
  embedCache.set(key, e)
  return e
}

function cacheSet(key, payload) {
  // Solo cachear el modelo con el que están indexados los hechos en Supabase.
  if (payload.model !== GEMINI_MODEL) return
  embedCache.delete(key)
  embedCache.set(key, { ...payload, t: Date.now() })
  while (embedCache.size > EMBED_CACHE_MAX) {
    embedCache.delete(embedCache.keys().next().value)
  }
}

const hits = new Map()
const dailyHits = new Map()
function rateOk(ip) {
  const now = Date.now()
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000)
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 1000) hits.clear()
  const dayKey = `${ip}:${new Date().toISOString().slice(0, 10)}`
  const d = (dailyHits.get(dayKey) || 0) + 1
  dailyHits.set(dayKey, d)
  if (dailyHits.size > 5000) dailyHits.clear()
  const perMinute = Number(process.env.CHINO_AI_RATE_PER_MIN || 30)
  const perDay = Number(process.env.CHINO_AI_RATE_PER_DAY || 500)
  return arr.length <= perMinute && d <= perDay
}

function isDisabled() {
  const v = String(process.env.CHINO_AI_DISABLED || '').toLowerCase().trim()
  return v === '1' || v === 'true' || v === 'yes' || v === 'on'
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  if (isDisabled()) return res.status(503).json({ error: 'service_disabled' })

  const host = req.headers.host || ''
  const origin = req.headers.origin
  if (origin) {
    try { if (new URL(origin).host !== host) return res.status(403).json({ error: 'origin not allowed' }) } catch { return res.status(403).json({ error: 'origin not allowed' }) }
  }

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  if (!rateOk(ip)) return res.status(429).json({ error: 'rate limit' })

  const geminiKey = process.env.GEMINI_API_KEY
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!geminiKey && !apiKey) return res.status(500).json({ error: 'server key not configured' })

  let body = req.body || {}
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { return res.status(400).json({ error: 'invalid json' }) } }

  const text = typeof body.text === 'string' ? body.text.slice(0, 4000) : ''
  if (!text.trim()) return res.status(400).json({ error: 'text required' })

  // Caché en memoria (LRU): preguntas repetidas no gastan cuota de Gemini.
  const ckey = embedCacheKey(text)
  const cached = cacheGet(ckey)
  if (cached) {
    res.setHeader('X-Embedding-Cache', 'hit')
    return res.status(200).json({ embedding: cached.embedding, model: cached.model })
  }

  let lastError = 'no provider'
  if (geminiKey) {
    try {
      const out = await embedGemini(text, geminiKey)
      cacheSet(ckey, out)
      res.setHeader('X-Embedding-Cache', 'miss')
      return res.status(200).json(out)
    } catch (e) { lastError = String(e?.message || e) }
  }
  if (apiKey) {
    try { return res.status(200).json(await embedOpenRouter(text, apiKey)) } catch (e) { lastError = String(e?.message || e) }
  }
  return res.status(502).json({ error: lastError })
}
