// Tests unitarios (deterministas, sin LLM ni red) del pipeline RAG.
// Uso: node --test eval/rag-unit.test.mjs  (o npm run eval:unit)
import test from 'node:test'
import assert from 'node:assert/strict'
import { expandQuery, normalizeText } from '../frontend/src/rag-query.js'
import {
  parseFactCitation, factBody, answerUsesSource, rankFacts, selectSources, createFactRetriever,
} from '../frontend/src/rag-context.js'
import { mergeSystemMessages } from '../frontend/api/chat.js'

test('normalizeText quita acentos y mayúsculas', () => {
  assert.equal(normalizeText('Balaídos · Mouriño'), 'balaidos · mourino')
})

test('expandQuery cubre GL/ES/EN de forma bidireccional', () => {
  const es = expandQuery('¿Quién es la presidenta del Celta?')
  assert.ok(es.extra.includes('chairman'))
  assert.ok(es.extra.includes('mouriño'))

  const en = expandQuery('stadium capacity')
  assert.ok(en.extra.includes('balaidos'))
  assert.ok(en.extra.includes('aforo'))

  const gl = expandQuery('A canteira do Celta')
  assert.ok(gl.extra.includes('cantera'))
  assert.ok(gl.extra.includes('academy'))

  const abono = expandQuery('renovar el abono')
  assert.ok(abono.extra.includes('season ticket'))
})

test('parseFactCitation detecta libro con página, libro sin página, fuente y web', () => {
  assert.deepEqual(
    parseFactCitation('[Libro: Las 100 mejores historias del fútbol · p.10] Foulke...'),
    { kind: 'libro', name: 'Las 100 mejores historias del fútbol', page: 10, url: null }
  )
  assert.deepEqual(
    parseFactCitation('[Libro: O Desafío Celeste] texto'),
    { kind: 'libro', name: 'O Desafío Celeste', page: null, url: null }
  )
  assert.deepEqual(
    parseFactCitation('[Fuente: Moiceleste] O Celta...', null, 'https://example.test'),
    { kind: 'fuente', name: 'Moiceleste', page: null, url: 'https://example.test' }
  )
  assert.deepEqual(
    parseFactCitation('O Celta...', 'RC Celta', 'https://rccelta.es'),
    { kind: 'web', name: 'RC Celta', page: null, url: 'https://rccelta.es' }
  )
  assert.equal(parseFactCitation('sin fonte'), null)
})

test('factBody quita o prefixo de cita', () => {
  assert.equal(factBody('[Libro: Las 100 mejores historias del fútbol · p.10] Foulke era porteiro'), 'Foulke era porteiro')
  assert.equal(factBody('[Fuente: RC Celta] Balaídos ten 29.000 prazas'), 'Balaídos ten 29.000 prazas')
  assert.equal(factBody('Texto limpo'), 'Texto limpo')
})

test('answerUsesSource só acepta libros se a resposta usa o dato', () => {
  const src = {
    kind: 'libro', name: 'Las 100 mejores historias del fútbol', page: 10,
    evidence: ['William Foulke, portero de 150 kilos, colgó del larguero y lo rompió.'],
  }
  assert.equal(answerUsesSource('Segundo o libro, Foulke era un porteiro famoso (p. 10).', src, 'Quen foi Foulke?'), true)
  assert.equal(answerUsesSource('Foulke era portero y colgó del larguero.', src, 'Quen foi Foulke?'), true)
  assert.equal(answerUsesSource('No tengo esa información en mis datos verificados.', src, 'Quen foi Foulke?'), false)
  assert.equal(answerUsesSource('Respuesta cualquiera', { kind: 'web', name: 'RC Celta' }, 'pregunta'), true)
})

test('rankFacts prioriza solapamento léxico y limita a maxN', () => {
  const entries = [
    { text: 'O estadio de Balaídos inaugurouse en 1928.', citation: null },
    { text: 'O Celta gañou a Copa Intertoto en 2000.', citation: null },
    { text: 'Balaídos ten capacidade para 29.000 espectadores.', citation: null },
    { text: 'Marián Mouriño é presidenta desde 2023.', citation: null },
  ]
  const selected = rankFacts(entries, 'Cando se inaugurou Balaídos e cantos espectadores caben?', [], 2)
  assert.equal(selected.length, 2)
  assert.ok(selected[0].text.includes('Balaídos'))
  assert.ok(selected.some((e) => e.text.includes('29.000')))
})

test('selectSources elixe fontes de libro relevantes e limita a 3', () => {
  const entries = [
    { text: 'Foulke era portero y colgó del larguero.', citation: { kind: 'libro', name: 'Las 100 mejores historias del fútbol', page: 10, url: null } },
    { text: 'El Mundial de 1950 no tuvo final.', citation: { kind: 'libro', name: 'Las 100 mejores historias del fútbol', page: 23, url: null } },
    { text: 'Marián Mouriño es presidenta desde 2023.', citation: { kind: 'web', name: 'RC Celta', page: null, url: 'https://rccelta.es' } },
  ]
  const sources = selectSources(entries, '¿Quién fue Foulke?')
  assert.equal(sources.length, 1)
  assert.equal(sources[0].kind, 'libro')
  assert.equal(sources[0].page, 10)
  assert.equal(sources[0].evidence.length, 1)
})

test('mergeSystemMessages conserva todos os system nun só (fallback Gemini)', () => {
  const merged = mergeSystemMessages([
    { role: 'system', content: 'Prompt principal' },
    { role: 'user', content: 'Pregunta' },
    { role: 'system', content: 'Hechos verificados: Balaídos 1928' },
    { role: 'system', content: 'Addendum do subagente' },
  ])
  assert.equal(merged.length, 2)
  assert.equal(merged[0].role, 'system')
  assert.ok(merged[0].content.includes('Prompt principal'))
  assert.ok(merged[0].content.includes('Balaídos 1928'))
  assert.ok(merged[0].content.includes('Addendum do subagente'))
  assert.deepEqual(merged[1], { role: 'user', content: 'Pregunta' })
})

test('createFactRetriever fusiona vector + keyword, deduplica e formatea fontes', async () => {
  const rows = [
    { fact_text: '[Libro: Las 100 mejores historias del fútbol · p.10] Foulke era porteiro.', source_name: null, source_url: null },
    { fact_text: 'O estadio de Balaídos inaugurouse en 1928.', source_name: 'RC Celta', source_url: 'https://rccelta.es' },
  ]
  const queryBuilder = (table) => {
    const q = {
      select() { return q }, eq() { return q }, in() { return q }, or() { return q },
      limit: async () => ({ data: table === 'knowledge_facts' ? rows : [] }),
    }
    return q
  }
  const supabase = {
    rpc: async () => ({ data: [rows[0]] }),
    from: queryBuilder,
  }
  const retriever = createFactRetriever({
    supabase,
    getEmbedding: async () => [0.1, 0.2, 0.3],
  })
  const facts = await retriever('Quen foi Foulke?')
  assert.ok(facts.texts.length >= 1)
  assert.ok(facts.texts.some((t) => t.startsWith('Foulke era porteiro.')))
  assert.ok(facts.texts.some((t) => t.includes('(Fuente: Las 100 mejores historias del fútbol, p. 10)')))
  assert.equal(facts.sources[0].kind, 'libro')
  assert.equal(facts.sources[0].page, 10)
})
