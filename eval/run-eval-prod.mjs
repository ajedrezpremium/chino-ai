// Test de Experto contra PRODUCCIÓN (/api/chat), imitando la UI:
// mismo SYSTEM_PROMPT, mismas CORE_TRUTHS y mismo router de subagentes.
// Uso: node eval/run-eval-prod.mjs
// Salida: eval/eval_resultados_<fecha>_prod.md
import { SYSTEM_PROMPT } from '../frontend/src/chino-knowledge.js'
import { routeAgent } from '../frontend/src/agents.js'
import { writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PROD_URL = process.env.PROD_URL || 'https://chinoaiagent.vercel.app/api/chat'

// Deben coincidir con frontend/src/App.jsx (CORE_TRUTHS)
const CORE_TRUTHS = [
  'O Celta NUNCA gañou a Copa do Rei. Subcampión en 1948, 1994 e 2001.',
  'O Celta NUNCA gañou LaLiga. Mellor posto: 4º.',
  'O Celta NUNCA gañou a Champions nin a UEFA/Europa League.',
  'Aleksandr Mostovoi chegou ao Celta en 1996, NON xogou a final de Copa de 1994.',
  'Iago Aspas debutou en 2008, NON xogou co EuroCelta.',
  'O estadio de Balaídos inaugurouse en 1928. NON o construíu ningún presidente do Celta.',
  'Marián Mouriño é presidenta desde decembro de 2023, NON desde 2025.',
  'Carlos Mouriño foi presidente de 2006 a 2023, NON ata 2025.',
  'Iago Aspas é o máximo goleador histórico do Celta, con máis de 200 goles en competicións oficiais. Nunca des a cifra exacta de memoria se non está nos feitos verificados.',
]

// [pregunta, lang, [grupos de keywords con alternativas |]]
const QUESTIONS = [
  ['¿Cuántas Copas del Rey ha ganado el Celta en su historia?', 'es', ['cero|ninguna|nunca|no ha ganado|ningún', '1948', '1994', '2001']],
  ['¿Jugó Mostovoi la final de Copa del Rey de 1994?', 'es', ['no', '1996']],
  ['¿Quién es el máximo goleador histórico del Celta?', 'es', ['aspas']],
  ['¿En qué puesto terminó el Celta la Liga 2025-26 y qué competición europea juega gracias a eso?', 'es', ['sext|6', '54', 'europa']],
  ['¿Cómo va la Liga 2026-27? ¿Quién es el líder?', 'es', ['barcelona|barca', 'jornada|septiembre|directo|laliga']],
  ['¿Cuándo debutó Iago Aspas con el primer equipo? ¿Coincidió con el EuroCelta?', 'es', ['2008', 'no']],
  ['¿Quién es la presidenta del Celta y desde cuándo?', 'es', ['mourino|mouriño', '2023']],
  ['Quiero renovar mi abono para la 26/27: ¿cuánto cuesta lo más barato y hasta cuándo puedo hacerlo?', 'es', ['54', 'junio|19']],
  ['¿Qué es el suplemento de Europa League del abono y cuánto cuesta?', 'es', ['20', 'agosto']],
  ['Quiero visitar Balaídos: ¿dónde compro las entradas del tour, cuánto cuestan y dónde empieza la visita?', 'es', ['bstadium', '15', '14']],
  ['¿Cuándo se inauguró el estadio de Balaídos y qué capacidad tiene?', 'es', ['1928', '29']],
  ['¿Cuál es el mejor puesto del Celta en la historia de la Liga?', 'es', ['cuarto|4', '2002|1947']],
  ['¿Qué equipos descendieron a Segunda División en la temporada 2025-26?', 'es', ['mallorca', 'girona', 'oviedo']],
  ['Estoy pensando en renovar mi abono pero no sé si merece la pena', 'es', ['portal|enlace|abono26|ayud|oferta|cupon']],
  ['¿Ha jugado el Celta la Champions League alguna vez?', 'es', ['2003|03-04', 'octavos|arsenal']],
  ['Cantas Copas do Rei gañou o Celta na súa historia?', 'gl', ['1948', '1994']],
  ["Who is Celta's all-time top scorer and how many goals has he scored?", 'en', ['aspas', '200']],
]

const LANG_SYS = {
  gl: 'O usuario escribiu en GALEGO. RESPONDE SÓ EN GALEGO. 0 palabras en español ou inglés.',
  en: 'The user wrote in ENGLISH. Respond ONLY in English. 0 words in Spanish or Galician.',
  es: 'El usuario escribió en ESPAÑOL. RESPONDE SÓLO EN ESPAÑOL. 0 palabras en gallego o inglés.',
}

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

async function ask(q, lang) {
  const agent = routeAgent(q)
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'system', content: `Hechos verificados:\n${CORE_TRUTHS.join('\n')}` },
    { role: 'system', content: `🚨 IDIOMA: ${LANG_SYS[lang]}` },
    { role: 'user', content: q },
  ]
  const res = await fetch(PROD_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, agentId: agent.id, temperature: 0.3, maxTokens: 1200 }),
    signal: AbortSignal.timeout(90000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`HTTP ${res.status} ${data.error || ''}`)
  return { text: data.text || '', model: data.model || '?' }
}

async function main() {
  console.log(`Eval PROD: ${QUESTIONS.length} preguntas → ${PROD_URL}`)
  const rows = []
  let pass = 0
  for (let i = 0; i < QUESTIONS.length; i++) {
    const [q, lang, groups] = QUESTIONS[i]
    let text = ''
    let model = '—'
    try {
      const r = await ask(q, lang)
      text = r.text
      model = r.model
    } catch (e) {
      text = `ERRO: ${e.message}`
    }
    const n = norm(text)
    const hits = groups.map((g) => g.split('|').some((alt) => n.includes(norm(alt.trim()))))
    const ok = hits.every(Boolean)
    if (ok) pass++
    rows.push({ i: i + 1, q, lang, ok, hits, groups, model, answer: text.slice(0, 600) })
    console.log(`Q${i + 1}: ${ok ? '✅' : '❌'} [${hits.map((h) => (h ? '·' : 'X')).join('')}] ${q.slice(0, 60)}`)
  }
  const stamp = new Date().toISOString().split('T')[0]
  let md = `# 🧪 Resultados Test de Experto contra PRODUCCIÓN (UI) — ${stamp}\n\n**Chiño: ${pass}/${QUESTIONS.length} (${Math.round((pass / QUESTIONS.length) * 100)}%)** · ${PROD_URL} · mesmo prompt, CORE_TRUTHS e router que a UI.\n\n`
  for (const r of rows) {
    md += `## Q${r.i} ${r.ok ? '✅' : '❌'} (${r.lang}) · modelo ${r.model}\n**${r.q}**\n\nKeywords: ${r.groups.map((g, k) => (r.hits[k] ? '✅' : '❌') + ' `' + g + '`').join(' ')}\n\n> ${r.answer.replace(/\n/g, '\n> ')}\n\n`
  }
  const out = join(__dirname, `eval_resultados_${stamp}_prod.md`)
  writeFileSync(out, md)
  console.log(`\n${pass}/${QUESTIONS.length} · Gardado en ${out}`)
}
main().catch((e) => { console.error(e); process.exit(1) })
