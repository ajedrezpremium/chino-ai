// Chiño AI — Cadena de proveedores LLM gratuitos de refuerzo (client-side, Vite)
// Adaptado del patrón de VIGO AI ADMINISTRATION (lib/providers.ts + lib/llm.ts).
// Fuente del catálogo: github.com/mnfst/awesome-free-llm-apis
//
// Se usa como refuerzo cuando la cadena principal (ai-models.js) agota sus modelos.
// ⚠️ Las claves VITE_* quedan expuestas en el bundle del navegador: usar solo tiers free.

const PROVIDERS = [
  {
    name: 'groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    keyEnv: 'VITE_GROQ_API_KEY',
    model: 'openai/gpt-oss-120b',
    modelEnv: 'VITE_GROQ_MODEL',
    notes: '30 RPM · 1.000 req/día · 200K tokens/día.',
  },
  {
    name: 'gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    keyEnv: 'VITE_GEMINI_API_KEY',
    model: 'gemini-2.5-flash',
    modelEnv: 'VITE_GEMINI_MODEL',
    notes: 'Free tier de AI Studio (aistudio.google.com).',
  },
  {
    name: 'cohere',
    endpoint: 'https://api.cohere.ai/compatibility/v1/chat/completions',
    keyEnv: 'VITE_COHERE_API_KEY',
    model: 'command-r7b-12-2024',
    modelEnv: 'VITE_COHERE_MODEL',
    notes: '1.000 llamadas/mes · 20 RPM. Uso NO comercial en clave Trial.',
  },
  {
    name: 'cloudflare',
    endpoint: 'https://api.cloudflare.com/client/v4/accounts/{VITE_CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions',
    keyEnv: 'VITE_CLOUDFLARE_API_KEY',
    model: '@cf/openai/gpt-oss-120b',
    modelEnv: 'VITE_CLOUDFLARE_MODEL',
    notes: '10.000 neurons/día. CORS desde navegador no garantizado: si falla, se salta.',
  },
  {
    name: 'ovh',
    endpoint: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    keyEnv: null, // anónimo, sin clave
    model: 'Meta-Llama-3_3-70B-Instruct',
    modelEnv: 'VITE_OVHAI_MODEL',
    notes: 'Anónimo: 2 RPM por IP y modelo. Hosting UE. No-reasoning (gpt-oss devuelve content vacío).',
  },
]

const env = (name) => (import.meta.env && import.meta.env[name]) || ''

function configured(p) {
  if (!p.keyEnv) return true // OVH anónimo
  return Boolean(env(p.keyEnv))
}

function modelOf(p) {
  return (p.modelEnv && env(p.modelEnv)) || p.model
}

function endpointOf(p) {
  return p.endpoint.replace(/\{([A-Z_][A-Z0-9_]*)\}/g, (m, v) => env(v) || m)
}

/** true si hay algún proveedor de refuerzo con clave (OVH anónimo no cuenta) */
export function freeLlmConfigured() {
  return PROVIDERS.some((p) => p.keyEnv && configured(p))
}

const TIMEOUT_MS = 45000

async function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ])
}

/** Cadena de refuerzo: primer proveedor que responde gana */
export async function chatWithFallback(messages, { temperature = 0.3, maxTokens = 1200 } = {}) {
  const errors = []

  for (const p of PROVIDERS) {
    if (!configured(p)) continue
    const model = modelOf(p)
    const headers = { 'Content-Type': 'application/json' }
    if (p.keyEnv && env(p.keyEnv)) headers.Authorization = `Bearer ${env(p.keyEnv)}`

    try {
      const res = await withTimeout(
        fetch(endpointOf(p), {
          method: 'POST',
          headers,
          body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
        }),
        TIMEOUT_MS
      )
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`${p.name} ${res.status}: ${body.slice(0, 160)}`)
      }
      const data = await res.json()
      const text = data?.choices?.[0]?.message?.content?.trim()
      if (!text) throw new Error(`${p.name}: respuesta vacía`)
      console.info(`[chiño:free-llm] proveedor ${p.name} (${model})`)
      return { text, model, provider: p.name }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      errors.push(`${p.name}: ${msg}`)
      console.warn(`[chiño:free-llm] ${p.name} fallou:`, msg)
    }
  }

  throw new Error(`Todos os provedores de refuerzo fallaron → ${errors.join(' | ')}`)
}
