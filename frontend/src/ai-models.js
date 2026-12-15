// Chiño AI — Cliente LLM. Primario: endpoint servidor /api/chat (la clave
// OPENROUTER_API_KEY nunca toca el bundle). Streaming SSE si hay onDelta.
// Fallbacks (solo dev local con claves VITE_*): cadena directa OpenRouter y
// proveedores gratuitos de free-llm.js.

import { chatWithFallback } from './free-llm'

const OR_KEY = () => import.meta.env.VITE_OPENROUTER_API_KEY || ''
const OA_KEY = () => import.meta.env.VITE_OPENAI_API_KEY || ''

export const EMBED_MODEL = import.meta.env.VITE_EMBED_MODEL || 'openai/text-embedding-3-small'

// Cadena legacy (dev local / contingencia). En producción manda /api/chat.
const ENV_CHAIN = (import.meta.env.VITE_CHAT_MODELS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const FREE_CHAIN = [
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'z-ai/glm-5.3:free',
  'meta/muse-ember-1.1:free',
  'nvidia/nemotron-3-super-120b-a12b:free',
]
const PAID_FALLBACK = ['openai/gpt-4o-mini']
export const CHAT_CHAIN = ENV_CHAIN.length > 0 ? ENV_CHAIN : [...FREE_CHAIN, ...PAID_FALLBACK]

const RETRYABLE = new Set([402, 403, 404, 429, 500, 502, 503, 529])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export const stripThink = (t) =>
  (t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').trim()

function endpointFor(model) {
  if (model.includes('/') || OR_KEY()) {
    return {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OR_KEY()}`,
        'HTTP-Referer': 'https://chinoaiagent.vercel.app',
        'X-Title': 'Chiño AI',
      },
    }
  }
  return {
    url: 'https://api.openai.com/v1/chat/completions',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OA_KEY()}` },
  }
}

// ── Primario: backend propio ────────────────────────────────────────────────
async function backendChat(messages, { temperature, maxTokens, stream, onDelta, agentId, accessToken }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, temperature, maxTokens, stream: !!stream, agentId: agentId || null, accessToken: accessToken || null }),
  })
  const ct = res.headers.get('content-type') || ''
  if (!res.ok) throw new Error(`backend /api/chat ${res.status}`)

  if (stream) {
    if (!ct.includes('text/event-stream') || !res.body) throw new Error('backend sin streaming (¿dev local?)')
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let text = ''
    let model = null
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const parts = buffer.split('\n')
      buffer = parts.pop() || ''
      for (const line of parts) {
        const l = line.trim()
        if (!l.startsWith('data:')) continue
        try {
          const json = JSON.parse(l.slice(5).trim())
          if (json.error) throw new Error(json.error)
          if (typeof json.delta === 'string' && json.delta) {
            text += json.delta
            if (onDelta) onDelta(json.delta)
          }
          if (json.done) model = json.model || model
        } catch (e) {
          if (e instanceof SyntaxError) continue
          throw e
        }
      }
    }
    text = stripThink(text)
    if (!text) throw new Error('backend: respuesta vacía')
    return { text, model: model || 'backend', provider: 'api' }
  }

  if (!ct.includes('application/json')) throw new Error('backend sin JSON (¿dev local?)')
  const data = await res.json().catch(() => null)
  const text = stripThink(data?.text || '')
  if (!text) throw new Error('backend: respuesta vacía')
  return { text, model: data.model || 'backend', provider: data.provider || 'api' }
}

// ── Fallback legacy directo (dev local con claves VITE_*) ──────────────────
async function legacyChat(messages, { temperature = 0.3, maxTokens = 1200, tag = 'chat' } = {}) {
  const needsBigBudget = (model) => /nemotron|reasoning|thinking|deepseek-r1|qwq/i.test(model)
  let lastError = null
  for (const model of CHAT_CHAIN) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { url, headers } = endpointFor(model)
        const budget = needsBigBudget(model) ? Math.max(maxTokens, 2500) : maxTokens
        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ model, messages, temperature, max_tokens: budget }),
        })
        if (res.status === 429 && attempt === 0) {
          lastError = new Error(`API 429 (${model})`)
          await sleep(3000)
          continue
        }
        if (!res.ok) {
          if (RETRYABLE.has(res.status)) { lastError = new Error(`API ${res.status} (${model})`); break }
          throw new Error(`API ${res.status} (${model})`)
        }
        const data = await res.json()
        const text = stripThink(data.choices?.[0]?.message?.content || '')
        if (!text) { lastError = new Error(`Empty (${model})`); break }
        console.info(`[chiño:${tag}] modelo ${model}`)
        return { text, model }
      } catch (e) {
        lastError = e
        break
      }
    }
  }
  throw lastError || new Error('No model available')
}

export async function chatComplete(messages, { temperature = 0.3, maxTokens = 1200, tag = 'chat', onDelta, agentId, accessToken } = {}) {
  // 1) Backend propio (producción). Con onDelta => streaming token a token.
  try {
    return await backendChat(messages, { temperature, maxTokens, stream: !!onDelta, onDelta, agentId, accessToken })
  } catch (backendErr) {
    console.warn(`[chiño:${tag}] backend no disponible (${backendErr?.message}); fallback legacy`)
  }
  // 2) Legacy directo si hay clave en este entorno (dev local).
  if (OR_KEY() || OA_KEY()) {
    try {
      return await legacyChat(messages, { temperature, maxTokens, tag })
    } catch (legacyErr) {
      console.warn(`[chiño:${tag}] legacy falló (${legacyErr?.message}); refuerzo gratuito`)
    }
  }
  // 3) Refuerzo gratuito multi-proveedor (Groq → Gemini → Cohere → Cloudflare → OVH)
  const fb = await chatWithFallback(messages, { temperature, maxTokens })
  return { text: stripThink(fb.text), model: fb.model, provider: fb.provider }
}
