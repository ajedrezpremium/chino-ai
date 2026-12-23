// Chiño AI — endpoint servidor de chat (Vercel Function).
// Claves SOLO en servidor: GROQ_API_KEY, OPENROUTER_API_KEY y GEMINI_API_KEY (nunca VITE_*).
// Cadena unificada con salud por candidato: el mejor disponible en cada
// momento (gpt-4o-mini primero si hay créditos; Groq rápido; Gemini; OpenRouter free de respaldo).
// Al que falla (429/402/5xx/vacío) se le penaliza 30-600s por instancia.
// Subagentes: el prompt del especialista vive aquí en servidor (src/agents.js);
// los de empresa exigen sesión Supabase verificada (+ rol si la columna existe).

import { agentById } from '../src/agents.js'

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const OR_URL = 'https://openrouter.ai/api/v1/chat/completions'
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
const GROQ_MODELS = (process.env.GROQ_MODELS || 'openai/gpt-oss-120b,qwen/qwen3.8-27b')
  .split(',').map((s) => s.trim()).filter(Boolean)
// gemini-3.5-flash-lite actúa de respaldo cuando el cupo diario gratuito de
// gemini-3.5-flash se agota; mantiene la cadena de chat operativa sin coste.
const GEMINI_MODELS = (process.env.GEMINI_MODELS || 'gemini-3.5-flash,gemini-3.5-flash-lite')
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
const MAX_SYSTEM_CHARS = 24000
const EMPRESA_ROLES = new Set(['admin', 'empresa', 'directivo', 'staff', 'fundacion', 'proveedor'])

// ── Candidatos (proveedor, modelo) con estado de salud por instancia ───────
const CANDIDATES = []
{
  let idx = 0
  const add = (provider, model, url, key) => {
    if (model && key) CANDIDATES.push({ provider, model, url, key, idx: idx++, fails: 0, cooldownUntil: 0 })
  }
  if (!OR_CHAIN.length) { // CHAT_MODELS vacío = modo auto: gpt-4o-mini primero si hay créditos (402 rápido si no), luego Groq, luego resto de OpenRouter
    add('openrouter', 'openai/gpt-4o-mini', OR_URL, process.env.OPENROUTER_API_KEY || '')
    for (const m of GROQ_MODELS) add('groq', m, GROQ_URL, process.env.GROQ_API_KEY || '')
    for (const m of GEMINI_MODELS) add('gemini', m, GEMINI_URL, process.env.GEMINI_API_KEY || '')
    for (const m of OR_DEFAULT.slice(1)) add('openrouter', m, OR_URL, process.env.OPENROUTER_API_KEY || '')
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
  c.cooldownUntil = nowMs() + (status === 429 ? 30000 : status === 402 ? 600000 : 30000)
}
function markOk(c) { c.fails = 0; c.cooldownUntil = 0 }

// ── Rate-limit best-effort por IP: 20 req/min y 300 req/día (P0, por instancia) ─
const hits = new Map()
const dailyHits = new Map()
function rateOk(ip) {
  const now = nowMs()
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000)
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 1000) hits.clear()
  const dayKey = `${ip}:${new Date().toISOString().slice(0, 10)}`
  const d = (dailyHits.get(dayKey) || 0) + 1
  dailyHits.set(dayKey, d)
  if (dailyHits.size > 5000) dailyHits.clear()
  const perMinute = Number(process.env.CHINO_AI_RATE_PER_MIN || 20)
  const perDay = Number(process.env.CHINO_AI_RATE_PER_DAY || 300)
  return arr.length <= perMinute && d <= perDay
}

const stripThink = (t) =>
  (t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').trim()

function sanitizeMessages(input) {
  if (!Array.isArray(input)) return null
  const out = []
  let total = 0
  for (const m of input.slice(-40)) {
    if (!m || !ROLES.has(m.role) || typeof m.content !== 'string') continue
    const limit = m.role === 'system' ? MAX_SYSTEM_CHARS : 12000
    const content = m.content.slice(0, limit)
    total += content.length
    if (total > MAX_TOTAL_CHARS) return null
    out.push({ role: m.role, content })
  }
  return out.length ? out : null
}

// Gemini (compat OpenAI) solo respeta el último mensaje system si hay varios:
// al inyectar hechos + addendum perdía los hechos. Unificamos todos los system
// en uno al principio para todos los proveedores.
export function mergeSystemMessages(messages) {
  const systems = []
  const rest = []
  for (const m of messages) {
    if (m.role === 'system') systems.push(m.content)
    else rest.push(m)
  }
  if (!systems.length) return rest
  return [{ role: 'system', content: systems.join('\n\n') }, ...rest]
}

function clamp(n, lo, hi, fallback) {
  const v = Number(n)
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback
}

async function authUserId(token, SB, ANON) {
  if (!token || typeof token !== 'string') return null
  try {
    const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } })
    if (!r.ok) return null
    const user = await r.json().catch(() => null)
    return user?.id || null
  } catch { return null }
}

// Perfil del celtista (Fase 3): si hay sesión verificada y el usuario completó
// su perfil, se inyecta como contexto para personalizar (nunca al revés: sin
// sesión válida no se lee ni se inyecta nada).
async function buildProfileContext(token) {
  const SB = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
  const ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  if (!SB || !ANON) return null
  const uid = await authUserId(token, SB, ANON)
  if (!uid) return null
  const rows = await fetchSB(`user_profiles?id=eq.${uid}&select=es_abonado,abonado_desde,pena,localidad,sigue_femenino,sigue_b&limit=1`)
  const p = Array.isArray(rows) ? rows[0] : null
  if (!p) return null
  const parts = []
  if (p.es_abonado) parts.push(`abonado del RC Celta${p.abonado_desde ? ' desde ' + p.abonado_desde : ''}`)
  if (p.pena) parts.push(`peña: ${String(p.pena).slice(0, 80)}`)
  if (p.localidad) parts.push(`localidad: ${String(p.localidad).slice(0, 80)}`)
  const sig = []
  if (p.sigue_femenino) sig.push('As Celtas (femenino)')
  if (p.sigue_b) sig.push('Celta B/Gran Peña')
  if (sig.length) parts.push(`sigue también a ${sig.join(' y ')}`)
  return parts.length
    ? `PERFIL DEL USUARIO (sesión verificada; tenlo en cuenta con naturalidad, sin recitarlo): ${parts.join(' · ')}`
    : null
}

// ── Verificación de acceso empresa (sesión Supabase + rol si existe columna) ─
async function verifyEmpresa(token) {
  if (!token || typeof token !== 'string') return false
  const SB = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
  const ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (!SB || !ANON) return false
  try {
    const uid = await authUserId(token, SB, ANON)
    if (!uid) return false
    const user = { id: uid }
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

// ── Herramientas tipadas (Fase 2): datos canónicos desde BD ─────────────────
// El servidor consulta match_history / liga_standings / ofertas_celta y
// inyecta el resultado como contexto. El LLM ya no inventa partidos, tablas
// ni precios: responde desde estos datos (o dice que no los tiene).
function sbBase() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  return url && key ? { url, key } : null
}
async function fetchSB(path) {
  const sb = sbBase()
  if (!sb) return null
  try {
    const r = await fetch(`${sb.url}/rest/v1/${path}`, { headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` } })
    if (!r.ok) return null
    return await r.json().catch(() => null)
  } catch { return null }
}
function seasonActual(d = new Date()) {
  const y = d.getUTCFullYear()
  const start = d.getUTCMonth() >= 7 ? y : y - 1
  return `${start}-${String(start + 1).slice(-2)}`
}
const fmtMatch = (m) =>
  `${m.date} · ${m.competition} · ${m.home ? 'Celta vs ' : ''}${m.opponent}${m.home ? '' : ' vs Celta'}${m.result ? ' (' + m.result + ')' : ''}${m.venue ? ' · ' + m.venue : ''}`

async function buildToolContext(agentId) {
  try {
    const today = new Date().toISOString().slice(0, 10)
    const lines = []
    if (agentId === 'competicion' || agentId === 'plantilla') {
      const curSeason = seasonActual()
      const prevStart = parseInt(curSeason.slice(0, 4), 10) - 1
      const prevSeason = `${prevStart}-${String(prevStart + 1).slice(-2)}`
      const [next, recent, table, prevTable] = await Promise.all([
        fetchSB(`match_history?select=date,competition,opponent,home,venue&result=is.null&date=gte.${today}&order=date.asc&limit=3`),
        fetchSB(`match_history?select=date,competition,opponent,home,result&date=lte.${today}&order=date.desc&limit=5`),
        fetchSB(`liga_standings?select=pos,team,points,played,zone&season=eq.${curSeason}&order=pos.asc&limit=20`),
        fetchSB(`liga_standings?select=pos,team,points,played,zone&season=eq.${prevSeason}&order=pos.asc&limit=20`),
      ])
      const nextRows = Array.isArray(next) ? next : []
      const recentRows = (Array.isArray(recent) ? recent : []).filter((m) => m.result)
      if (nextRows.length) lines.push('Próximos partidos del Celta:', ...nextRows.map((m) => `- ${fmtMatch(m)}`))
      if (recentRows.length) lines.push('Últimos resultados:', ...recentRows.slice(0, 3).map((m) => `- ${fmtMatch(m)}`))
      if (Array.isArray(table) && table.length) {
        const celta = table.find((t) => t.team === 'RC Celta')
        const leader = table[0]
        if (celta) lines.push(`Clasificación ${curSeason}: Celta ${celta.pos}º con ${celta.points} pts en ${celta.played} partidos. Líder: ${leader.team} (${leader.points} pts).`)
      }
      if (Array.isArray(prevTable) && prevTable.length) {
        const pc = prevTable.find((t) => t.team === 'RC Celta')
        if (pc) lines.push(`Temporada pasada (${prevSeason}, final): Celta ${pc.pos}º con ${pc.points} pts.`)
      }
    }
    if (agentId === 'servicio') {
      const ofertas = await fetchSB(`ofertas_celta?select=titulo,precio_texto,descripcion,url&or=(vigente_hasta.is.null,vigente_hasta.gte.${today})&order=titulo.asc&limit=10`)
      if (Array.isArray(ofertas) && ofertas.length) {
        lines.push('Ofertas/servicios vigentes verificados:', ...ofertas.map((o) => `- ${o.titulo}: ${o.precio_texto || ''}${o.descripcion ? ' — ' + String(o.descripcion).slice(0, 320) : ''} (${o.url || 'sin enlace'})`))
      }
    }
    return lines.length
      ? `DATOS CANÓNICOS (herramientas del servidor: úsalos tal cual, con sus fechas; no inventes otros datos de partidos, clasificación ni precios):\n${lines.join('\n')}`
      : null
  } catch {
    return null
  }
}

// Validación server-side de marcadores (solo respuesta no-stream; en stream el
// cliente limpia al finalizar): cupones que no existen en promo_codes y
// enlaces fuera de dominios oficiales se retiran antes de entregar el texto.
async function validateMarkers(text) {
  if (!text.includes('[CUPON:') && !text.includes('[OFERTA:') && !text.includes('[ENLACE:')) return text
  let codes = new Set()
  if (text.includes('[CUPON:')) {
    const rows = await fetchSB('promo_codes?select=code&active=eq.true&limit=100')
    if (Array.isArray(rows)) codes = new Set(rows.map((r) => String(r.code).toUpperCase()))
  }
  const domainOk = (u) => {
    try {
      const h = new URL(u.trim()).hostname
      return /(^|\.)rccelta\.es$/.test(h) || /(^|\.)bstadium\.es$/.test(h)
    } catch { return false }
  }
  return text
    .replace(/\[CUPON:\s*([A-Za-z0-9_-]+)\]/gi, (m, c) => (codes.has(String(c).toUpperCase()) ? m : ''))
    .replace(/\[(OFERTA|ENLACE):\s*([^\]]+)\]\(([^)]+)\)/gi, (m, _t, _txt, u) => (domainOk(u) ? m : ''))
}

function isDisabled() {
  const v = String(process.env.CHINO_AI_DISABLED || '').toLowerCase().trim()
  return v === '1' || v === 'true' || v === 'yes' || v === 'on'
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })

  if (isDisabled()) {
    return res.status(503).json({ error: 'service_disabled', message: 'Chiño AI está temporalmente desactivado por mantenimiento de seguridad.' })
  }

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
  // Data de hoxe: evita respostas tipo "o meu coñecemento remata en 2024".
  messages.unshift({ role: 'system', content: `Data de hoxe: ${new Date().toISOString().slice(0, 10)} (UTC).` })

  // Contexto canónico (herramientas) + subagente (servidor): el addendum lo
  // inyecta el servidor, no el cliente. Empresa exige sesión verificada.
  const agent = typeof body.agentId === 'string' ? agentById(body.agentId) : null
  const toolCtx = agent ? await buildToolContext(agent.id) : null
  const profileCtx = await buildProfileContext(body.accessToken)
  const inserts = []
  if (profileCtx) inserts.push({ role: 'system', content: profileCtx })
  if (toolCtx) inserts.push({ role: 'system', content: toolCtx })
  if (agent) {
    const allowed = agent.audience !== 'empresa' || (await verifyEmpresa(body.accessToken))
    if (allowed) inserts.push({ role: 'system', content: agent.addendum })
  }
  if (inserts.length) messages.splice(Math.max(messages.length - 1, 0), 0, ...inserts)
  const finalMessages = mergeSystemMessages(messages)

  const temperature = clamp(body.temperature, 0, 1, 0.3)
  const maxTokens = Math.round(clamp(body.maxTokens, 64, 4096, 1200))
  const stream = body.stream === true

  let lastError = 'no model available'
  const deadline = nowMs() + DEADLINE_MS
  for (const cand of orderedCandidates()) {
    if (nowMs() > deadline) { lastError = 'deadline'; break }
    try {
      const upstream = await callUpstream(cand, { messages: finalMessages, temperature, max_tokens: maxTokens, stream })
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
      return res.status(200).json({ text: await validateMarkers(text), model: cand.model, provider: cand.provider })
    } catch (e) {
      lastError = e?.name === 'AbortError' ? `Timeout (${cand.provider}/${cand.model})` : String(e?.message || e)
      markFail(cand, 502)
      continue
    }
  }
  return res.status(502).json({ error: lastError })
}
