// Chiño AI — endpoint servidor de chat (Vercel Function).
// La clave OPENROUTER_API_KEY vive SOLO en el servidor (nunca en el bundle).
// Cadena: modelo principal no-reasoning → fallbacks free no-reasoning.
// Nunca modelos "reasoning" (Nemotron/R1): vacíos y fugas de <think> en chat.

const envChain = (process.env.CHAT_MODELS || '')
  .split(',').map((s) => s.trim()).filter(Boolean)

const MODEL_CHAIN = envChain.length > 0
  ? envChain
  : [
      'openai/gpt-4o-mini', // entra sola si la clave tiene créditos (402 si no)
      'meta/muse-ember-1.1:free',
      'google/gemma-4-31b-it:free',
      'z-ai/glm-5.3:free',
      'google/gemma-4-26b-a4b-it:free',
      'nvidia/nemotron-3.5-lightning:free',
    ]

const RETRYABLE = new Set([402, 403, 404, 429, 500, 502, 503, 529])
const UPSTREAM = 'https://openrouter.ai/api/v1/chat/completions'
const ROLES = new Set(['system', 'user', 'assistant'])
const MAX_TOTAL_CHARS = 150000
const UPSTREAM_TIMEOUT_MS = 20000

// Rate-limit best-effort por IP (instancia caliente): 30 req/min
const hits = new Map()
function rateOk(ip) {
  const now = Date.now()
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000)
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 1000) hits.clear()
  return arr.length <= 30
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const stripThink = (t) =>
  (t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').trim()

function sanitizeMessages(input) {
  if (!Array.isArray(input)) return null
  const out = []
  let total = 0
  for (const m of input.slice(-40)) {
    if (!m || !ROLES.has(m.role) || typeof m.content !== 'string') continue
    const content = m.content.slice(0, 12000)
    total += content.length
    if (total > MAX_TOTAL_CHARS) return null
    out.push({ role: m.role, content })
  }
  return out.length ? out : null
}

function clamp(n, lo, hi, fallback) {
  const v = Number(n)
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback
}

// Extrae deltas de un buffer SSE de OpenRouter; conserva la cola parcial.
function extractDeltas(buffer, flush) {
  const parts = buffer.split('\n')
  const tail = flush ? '' : parts.pop()
  const deltas = []
  for (const line of parts) {
    const l = line.trim()
    if (!l.startsWith('data:')) continue
    const payload = l.slice(5).trim()
    if (!payload || payload === '[DONE]') continue
    try {
      const json = JSON.parse(payload)
      const raw = json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.text
      const d = Array.isArray(raw)
        ? raw.map((p) => (typeof p === 'string' ? p : (p?.text || ''))).join('')
        : raw
      if (typeof d === 'string' && d) deltas.push(d)
    } catch { /* línea parcial o keep-alive */ }
  }
  return { deltas, tail: tail || '' }
}

async function callUpstream(model, body, apiKey) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    return await fetch(UPSTREAM, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://chinoaiagent.vercel.app',
        'X-Title': 'Chiño AI',
      },
      body: JSON.stringify({ model, ...body }),
      signal: ctrl.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

// Devuelve true si streameó con texto; false si el modelo no dio nada útil.
async function streamUpstream(res, upstream, model) {
  const reader = upstream.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let started = false
  const writeDelta = (d) => res.write(`data: ${JSON.stringify({ delta: d })}\n\n`)
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const { deltas, tail } = extractDeltas(buffer, false)
      buffer = tail
      for (const d of deltas) {
        if (!started) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          })
          started = true
        }
        writeDelta(d)
      }
    }
    buffer += decoder.decode()
    const { deltas } = extractDeltas(buffer, true)
    for (const d of deltas) {
      if (!started) {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        })
        started = true
      }
      writeDelta(d)
    }
  } catch { /* corte de red: si ya empezamos, cerramos con lo que haya */ }
  if (!started) return false
  res.write(`data: ${JSON.stringify({ done: true, model, provider: 'openrouter' })}\n\n`)
  res.end()
  return true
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

  const messages = sanitizeMessages(body.messages)
  if (!messages) return res.status(413).json({ error: 'messages invalid or too large' })

  const temperature = clamp(body.temperature, 0, 1, 0.3)
  const maxTokens = Math.round(clamp(body.maxTokens, 64, 4096, 1200))
  const stream = body.stream === true

  let lastError = 'no model available'
  const deadline = Date.now() + 50000 // presupuesto global < maxDuration (60s)
  for (const model of MODEL_CHAIN) {
    if (Date.now() > deadline) { lastError = 'deadline'; break }
    {
      try {
        const upstream = await callUpstream(model, { messages, temperature, max_tokens: maxTokens, stream }, apiKey)
        if (!upstream.ok) {
          lastError = `API ${upstream.status} (${model})`
          continue
        }
        if (stream) {
          const streamed = await streamUpstream(res, upstream, model)
          if (streamed) return
          lastError = `Empty stream (${model})`
          continue // probar siguiente modelo ANTES de haber escrito nada al cliente
        }
        const data = await upstream.json().catch(() => null)
        const text = stripThink(data?.choices?.[0]?.message?.content || '')
        if (!text) { lastError = `Empty (${model})`; continue }
        return res.status(200).json({ text, model, provider: 'openrouter' })
      } catch (e) {
        lastError = e?.name === 'AbortError' ? `Timeout (${model})` : String(e?.message || e)
        continue
      }
    }
  }
  return res.status(502).json({ error: lastError })
}
