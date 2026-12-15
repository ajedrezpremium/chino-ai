// Chiño AI — endpoint servidor de embeddings (Vercel Function).
// La clave vive solo en el servidor. Modelo por defecto: text-embedding-3-small
// vía OpenRouter con su id completo 'openai/text-embedding-3-small'.

const MODEL = process.env.EMBED_MODEL || 'openai/text-embedding-3-small'
const UPSTREAM = 'https://openrouter.ai/api/v1/embeddings'

const hits = new Map()
function rateOk(ip) {
  const now = Date.now()
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000)
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 1000) hits.clear()
  return arr.length <= 60
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })

  const host = req.headers.host || ''
  const origin = req.headers.origin
  if (origin) {
    try { if (new URL(origin).host !== host) return res.status(403).json({ error: 'origin not allowed' }) } catch { return res.status(403).json({ error: 'origin not allowed' }) }
  }

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  if (!rateOk(ip)) return res.status(429).json({ error: 'rate limit' })

  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) return res.status(500).json({ error: 'server key not configured' })

  let body = req.body || {}
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { return res.status(400).json({ error: 'invalid json' }) } }

  const text = typeof body.text === 'string' ? body.text.slice(0, 4000) : ''
  if (!text.trim()) return res.status(400).json({ error: 'text required' })

  try {
    const upstream = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: MODEL, input: text }),
    })
    if (!upstream.ok) return res.status(502).json({ error: `embeddings API ${upstream.status}` })
    const data = await upstream.json().catch(() => null)
    const embedding = data?.data?.[0]?.embedding
    if (!Array.isArray(embedding) || !embedding.length) return res.status(502).json({ error: 'empty embedding' })
    return res.status(200).json({ embedding, model: MODEL })
  } catch (e) {
    return res.status(502).json({ error: String(e?.message || e) })
  }
}
