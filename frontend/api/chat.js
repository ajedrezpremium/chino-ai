// Chiño AI — endpoint servidor de chat (Vercel Function).
// Claves SOLO en servidor: GROQ_API_KEY y OPENROUTER_API_KEY (nunca VITE_*).
// Cadena unificada con salud por candidato: el mejor disponible en cada
// momento (Groq rápido primero; OpenRouter como red amplia de respaldo).
// Al que falla (429/402/5xx/vacío) se le penaliza 30-600s por instancia.
// Subagentes: el prompt del especialista vive aquí en servidor (src/agents.js);
// los de empresa exigen sesión Supabase verificada (+ rol si la columna existe).

import { agentById } from '../src/agents.js'

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const OR_URL = 'https://openrouter.ai/api/v1/chat/completions'
const GROQ_MODELS = (process.env.GROQ_MODELS || 'openai/gpt-oss-120b,qwen/qwen3.8-27b')
  .split(',').map((s) => s.trim()).filter(Boolean)
const OR_CHAIN = (process.env.CHAT_MODELS || '')
  .split(',').map((s) => s.trim()).filter(Boolean)
const OR_DEFAULT = [
  'openai/gpt-4o-mini', // entra sola si la clave tiene créditos (402 si no)
  'meta/muse-ember-1.1:free',
  'google/gemma-4-31b-it:free',
  'z-ai/glm-5.3:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-lightning:free',
]
const RETRYABLE = new Set([402, 403, 404, 429, 500, 502, 503, 529])
const UPSTREAM_TIMEOUT_MS = 20000
const DEADLINE_MS = 50000
const ROLES = new Set(['system', 'user', 'assistant'])
const MAX_TOTAL_CHARS = 150000
const EMPRESA_ROLES = new Set(['admin', 'empresa', 'directivo', 'staff', 'fundacion', 'proveedor'])

// ── Candidatos (proveedor, modelo) con estado de salud por instancia ───────
const CANDIDATES = []
{
  let idx = 0
  const add = (provider, model, url, key) => {
    if (model && key) CANDIDATES.push({ provider, model, url, key, idx: idx++, fails: 0, cooldownUntil: 0 })
  }
  if (!OR_CHAIN.length) { // CHAT_MODELS vacío = modo auto (Groq + OpenRouter)
    for (const m of GROQ_MODELS) add('groq', m, GROQ_URL, process.env.GROQ_API_KEY || '')
    for (const m of OR_DEFAULT) add('openrouter', m, OR_URL, process.env.OPENROUTER_API_KEY || '')
  } else {
    for (const m of OR_CHAIN) add('openrouter', m, OR_URL, process.env.OPENROUTER_API_KEY || '')
  }
}
const nowMs = () => Date.now()
function orderedCandidates() {
  return [...CANDIDATES].sort((a, b) =>
    ((a.cooldownUntil > nowMs() ? 1 : 0) - (b.cooldownUntil > nowMs() ? 1 : 0)) ||
    (a.fails - b.fails) || (a.idx - b.idx))
}
function markFail(c, status) {
  c.fails++
  c.cooldownUntil = nowMs() + (status === 429 ? 60000 : status === 402 ? 600000 : 30000)
}
function markOk(c) { c.fails = 0; c.cooldownUntil = 0 }

// ── Rate-limit best-effort por IP: 30 req/min ───────────────────────────────
const hits = new Map()
function rateOk(ip) {
  const now = nowMs()
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000)
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 1000) hits.clear()
  return arr.length <= 30
}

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

// ── Verificación de acceso empresa (sesión Supabase + rol si existe columna) ─
async function verifyEmpresa(token) {
  if (!token || typeof token !== 'string') return false
  const SB = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
  const ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (!SB || !ANON) return false
  try {
    const uRes = await fetch(`${SB}/auth/v1/user`, {
      headers: { apikey: ANON, Authorization: `Bearer ${token}` },
    })
    if (!uRes.ok) return false
    const user = await uRes.json().catch(() => null)
    if (!user?.id) return false
    if (!SERVICE) return true // autenticado; sin service key no se puede leer rol ajeno
    const pRes = await fetch(`${SB}/rest/v1/user_profiles?id=eq.${user.id}&select=role`, {
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
    })
    if (!pRes.ok) return true // columna role aún no creada (ver supabase/roles_empresa.sql)
    const rows = await pRes.json().catch(() => [])
    const role = rows?.[0]?.role
    return EMPRESA_ROLES.has(role)
  } catch {
    return false
  }
}

// ── SSE: extrae deltas de texto (string o array de partes), ignora reasoning ─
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

async function callUpstream(cand, body) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cand.key}`,
  }
  if (cand.provider === 'groq') {
    headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
  } else {
    headers['HTTP-Referer'] = 'https://chinoaiagent.vercel.app'
    headers['X-Title'] = 'Chiño AI'
  }
  try {
    return await fetch(cand.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: cand.model, ...body }),
      signal: ctrl.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

// true si streameó con texto; false si el modelo no dio nada útil aún.
async function streamUpstream(res, upstream, cand) {
  const reader = upstream.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let started = false
  const writeDelta = (d) => res.write(`data: ${JSON.stringify({ delta: d })}\n\n`)
  const start = () => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    })
    started = true
  }
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const { deltas, tail } = extractDeltas(buffer, false)
      buffer = tail
      for (const d of deltas) {
        if (!started) start()
        writeDelta(d)
      }
    }
    buffer += decoder.decode()
    const { deltas } = extractDeltas(buffer, true)
    for (const d of deltas) {
      if (!started) start()
      writeDelta(d)
    }
  } catch { /* corte de red: si ya empezamos, cerramos con lo que haya */ }
  if (!started) return false
  res.write(`data: ${JSON.stringify({ done: true, model: cand.model, provider: cand.provider })}\n\n`)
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

  if (!CANDIDATES.length) return res.status(500).json({ error: 'no provider keys configured' })

  let body = req.body || {}
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { return res.status(400).json({ error: 'invalid json' }) } }

  const messages = sanitizeMessages(body.messages)
  if (!messages) return res.status(413).json({ error: 'messages invalid or too large' })

  // Subagente (servidor): el addendum lo inyecta el servidor, no el cliente.
  // Empresa exige sesión verificada (+ rol si la columna existe).
  const agent = typeof body.agentId === 'string' ? agentById(body.agentId) : null
  if (agent) {
    const allowed = agent.audience !== 'empresa' || (await verifyEmpresa(body.accessToken))
    if (allowed) {
      const at = messages.length - 1 // antes del último mensaje del usuario
      messages.splice(Math.max(at, 0), 0, { role: 'system', content: agent.addendum })
    }
  }

  const temperature = clamp(body.temperature, 0, 1, 0.3)
  const maxTokens = Math.round(clamp(body.maxTokens, 64, 4096, 1200))
  const stream = body.stream === true

  let lastError = 'no model available'
  const deadline = nowMs() + DEADLINE_MS
  for (const cand of orderedCandidates()) {
    if (nowMs() > deadline) { lastError = 'deadline'; break }
    try {
      const upstream = await callUpstream(cand, { messages, temperature, max_tokens: maxTokens, stream })
      if (!upstream.ok) {
        lastError = `API ${upstream.status} (${cand.provider}/${cand.model})`
        if (RETRYABLE.has(upstream.status)) markFail(cand, upstream.status)
        continue
      }
      if (stream) {
        const streamed = await streamUpstream(res, upstream, cand)
        if (streamed) { markOk(cand); return }
        lastError = `Empty stream (${cand.provider}/${cand.model})`
        markFail(cand, 502)
        continue
      }
      const data = await upstream.json().catch(() => null)
      const text = stripThink(data?.choices?.[0]?.message?.content || '')
      if (!text) {
        lastError = `Empty (${cand.provider}/${cand.model})`
        markFail(cand, 502)
        continue
      }
      markOk(cand)
      return res.status(200).json({ text, model: cand.model, provider: cand.provider })
    } catch (e) {
      lastError = e?.name === 'AbortError' ? `Timeout (${cand.provider}/${cand.model})` : String(e?.message || e)
      markFail(cand, 502)
      continue
    }
  }
  return res.status(502).json({ error: lastError })
}
