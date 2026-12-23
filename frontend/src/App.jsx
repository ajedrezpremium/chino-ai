import React, { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Mic, Send, Volume2, Sparkles, Trophy, BarChart3, Briefcase, Trash2, Medal, LogIn, AlertTriangle, Share2, Check, Twitter, MessageCircle, Star, History } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import ErrorBoundary from './ErrorBoundary'
import { GaliciaFlag, SpainFlag, UKFlag } from './i18n/LanguageSwitcher'
import { SYSTEM_PROMPT } from './chino-knowledge'
import { chatComplete, stripThink } from './ai-models'
import PitchXI from './PitchXI'
import { routeAgent } from './agents'
import { expandQuery, normalizeText } from './rag-query'
import { getCachedEmbedding, setCachedEmbedding } from './embedding-cache'
import LiveResultsBanner from './LiveResultsBanner'
import PushNotif from './PushNotif'
import XpBar, { awardXp } from './XpBar'
import CouponCard from './CouponCard'

const ChinoGamer = lazy(() => import('./ChinoGamer'))
const BusinessView = lazy(() => import('./BusinessView'))
const RankingsView = lazy(() => import('./RankingsView'))
const SectionsView = lazy(() => import('./SectionsView'))
const HistorialView = lazy(() => import('./HistorialView'))
const ProfileView = lazy(() => import('./ProfileView'))
const AcademyView = lazy(() => import('./AcademyView'))
const LandingView = lazy(() => import('./LandingView'))
const AuthModal = lazy(() => import('./AuthModal'))

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || '',
  import.meta.env.VITE_SUPABASE_ANON_KEY || ''
)

// Tinta rosa para a mascota cando fala Chiña (non hai avatar feminino propio).
const avatarTint = (gender) => gender === 'female' ? { filter: 'hue-rotate(120deg) saturate(1.6) brightness(1.25)' } : undefined

// Render mínimo de markdown nas respostas: **negrita** e `código`.
function renderRichText(text) {
  if (!text) return null
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g)
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i} className="bg-slate-900/60 px-1 rounded text-blue-200">{p.slice(1, -1)}</code>
    return <React.Fragment key={i}>{p}</React.Fragment>
  })
}

// Extrae la cita de un hecho verificado:
//   "[Libro: Título · p.12] ..."  → libro con página
//   "[Libro: Título] ..."         → libro sin página (TXT)
//   source_name / source_url      → fuente web
function parseFactCitation(factText, sourceName, sourceUrl) {
  const text = String(factText || '')
  const book = text.match(/^\[Libro:\s*([^\]]+)\]\s*/i)
  if (book) {
    let title = book[1].trim()
    let page = null
    const pg = title.match(/^(.*?)\s*·\s*p\.?\s*(\d+)$/i)
    if (pg) { title = pg[1].trim(); page = parseInt(pg[2], 10) }
    return { kind: 'libro', name: title, page, url: sourceUrl || null }
  }
  const src = text.match(/^\[Fuente:\s*([^\]]+)\]\s*/i)
  if (src) return { kind: 'fuente', name: src[1].trim(), page: null, url: sourceUrl || null }
  if (sourceName) return { kind: 'web', name: sourceName, page: null, url: sourceUrl || null }
  return null
}

const factBody = (factText) => String(factText || '').replace(/^\[(?:Libro|Fuente):[^\]]+\]\s*/i, '').trim()

// Palabras que no sirven para decidir si una respuesta usa una fuente.
const CITE_STOP = new Set(['fue', 'son', 'era', 'ser', 'tiene', 'tienen', 'desde', 'hasta', 'sobre', 'cuando', 'donde', 'porque', 'para', 'como', 'pero', 'mas', 'muy', 'todo', 'toda', 'todos', 'todas', 'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'aquel', 'aquella', 'sus', 'nuestro', 'nuestra', 'libro', 'libros', 'futbol', 'celta', 'vigo', 'real', 'club', 'pregunta', 'preguntas', 'desafio', 'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'were', 'have', 'this', 'that', 'these', 'those', 'from', 'with', 'about', 'into', 'than', 'then', 'also', 'just', 'some', 'more', 'most'])
const looseNorm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const wordSet = (s) => new Set(looseNorm(s).split(/[^a-z0-9ñ]+/).filter(w => w.length >= 4 && !CITE_STOP.has(w)))

// ¿La respuesta del modelo usa realmente el hecho de libro asociado a la fuente?
// Evita mostrar chips de fuentes que el modelo no utilizó (p. ej. en rechazos).
function answerUsesSource(answer, source, question) {
  if (source.kind !== 'libro') return true
  const ans = looseNorm(answer)
  if (source.page && new RegExp(`(?:^|\\s)p\\.?\\s*${source.page}(?:\\s|$)`).test(ans.replace(/[^a-z0-9.]+/g, ' '))) return true
  const ansWords = new Set(ans.split(/[^a-z0-9ñ]+/).filter(Boolean))
  const qWords = wordSet(question)
  let hits = 0
  for (const w of wordSet((source.evidence || []).join(' '))) {
    if (qWords.has(w)) continue
    if (ansWords.has(w) || ansWords.has(w + 's') || ansWords.has(w + 'es')) {
      hits++
      if (hits >= 2) return true
    }
  }
  return false
}

// Sin claves LLM en el cliente: todo pasa por /api/chat y /api/embeddings (servidor)

export default function App() {
  const { t, i18n } = useTranslation()
  const [messages, setMessages] = useState([
    { role: 'agent', text: t('chat.welcome_male') }
  ])
  const initialMsg = (gender) => gender === 'male' ? t('chat.welcome_male') : t('chat.welcome_female')
  const [input, setInput] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [currentTab, setCurrentTab] = useState('chat')
  const [rankingTab, setRankingTab] = useState('players')
  const [userRole, setUserRole] = useState('aficionado')
  const empresaAccess = ['admin', 'empresa', 'directivo', 'staff', 'fundacion', 'proveedor'].includes(userRole)
  const [showLanding, setShowLanding] = useState(() => sessionStorage.getItem('chino_landing') !== 'true')
  const [user, setUser] = useState(null)
  const [showAuth, setShowAuth] = useState(false)

  const [legends, setLegends] = useState([])
  const [correctionFor, setCorrectionFor] = useState(null)
  const [shareOpen, setShareOpen] = useState(null)
  const [copiedIdx, setCopiedIdx] = useState(null)
  const [reactions, setReactions] = useState({})
  const [reactionOpen, setReactionOpen] = useState(null)
  const [correctionText, setCorrectionText] = useState('')
  const [voices, setVoices] = useState([])
  const [showVoicePicker, setShowVoicePicker] = useState(false)
  const [showLangDropdown, setShowLangDropdown] = useState(false)
  const [selectedVoiceURI, setSelectedVoiceURI] = useState(() => localStorage.getItem('chino_voice') || '')
  const messagesEndRef = useRef(null)

  const [summaryCache, setSummaryCache] = useState([])
  const [messageCount, setMessageCount] = useState(0)
  const [theme, setTheme] = useState(() => localStorage.getItem('chino_theme') || 'dark')
  const [levelUpMsg, setLevelUpMsg] = useState(null)
  const [xpToast, setXpToast] = useState(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('chino_theme', theme)
  }, [theme])

  // Rol real desde user_profiles (BD): gobierna la vista Business y los
  // subagentes de empresa. Sin sesión o sin rol, 'aficionado' (fail-closed).
  useEffect(() => {
    if (!user?.id) { setUserRole('aficionado'); return }
    let alive = true
    supabase.from('user_profiles').select('role').eq('id', user.id).single()
      .then(({ data }) => { if (alive) setUserRole(data?.role || 'aficionado') })
      .catch(() => { if (alive) setUserRole('aficionado') })
    return () => { alive = false }
  }, [user?.id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    fetchLegends()
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices()
      window.speechSynthesis.addEventListener('voiceschanged', () => {}, { once: true })
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) setUser(session.user)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    const loadVoices = () => {
      const v = window.speechSynthesis.getVoices()
      if (v.length > 0) setVoices(v)
    }
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices, { once: true })
    return () => subscription?.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user?.id) return
    const username = user.user_metadata?.username || user.email?.split('@')[0] || t('rankings.fan_default')
    supabase.from('user_profiles').upsert({
      id: user.id,
      username,
      display_name: username
    }).then().catch(() => {})
  }, [user?.id])

  const fetchLegends = async () => {
    const { data } = await supabase.from('legends').select('*').limit(5)
    if (data) setLegends(data)
  }

  const getEmbedding = async (text) => {
    // 1) Caché local LRU (localStorage): misma pregunta → sin red ni cuota Gemini.
    const cached = getCachedEmbedding(text)
    if (cached) return cached.embedding
    // 2) Endpoint servidor /api/embeddings (clave solo en Vercel). Si falla, null:
    //    el RAG por palabras clave sigue funcionando sin la vía vectorial.
    try {
      const res = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      })
      if (!res.ok) return null
      const data = await res.json().catch(() => null)
      const embedding = data?.embedding || null
      if (embedding) setCachedEmbedding(text, embedding, data?.model)
      return embedding
    } catch { return null }
  }

  const fetchRelevantFacts = async (userText) => {
    // Triple fusión en paralelo: vectorial (sinónimos) + full-text (termos exactos)
    // + categoría (contexto). Devuelve textos (con fuente si existe) y fuentes para la UI.
    const seen = new Set()
    const merged = []
    const pushFacts = (arr) => {
      for (const f of arr || []) {
        const ft = typeof f === 'string' ? f : f.fact_text
        if (!ft || seen.has(ft)) continue
        seen.add(ft)
        const sourceName = f?.source_name || null
        const sourceUrl = f?.source_url || null
        merged.push({
          text: factBody(ft) || ft,
          sourceName,
          sourceUrl,
          citation: parseFactCitation(ft, sourceName, sourceUrl),
        })
      }
    }
    const vectorJob = (async () => {
      try {
        const embedding = await getEmbedding(userText)
        if (embedding) {
          const { data } = await supabase.rpc('match_knowledge', {
            query_embedding: embedding,
            match_threshold: 0.6,
            match_count: 25
          })
          pushFacts(data)
        }
      } catch {}
    })()

    // Keyword + full-text + categoría (sempre se executa para fusionar)
    const CAT_MAP = {
      economia:['presupuesto','presuposto','salario','dinero','ingreso','gasto','venta','traspaso','deuda','millon','limite','financi'],
      estadio:['estadio','balaidos','aforo','capacidad','remodel','grada','afouteza','tour','visita','museo'],
      adestradores:['entrenador','adestrador','coach','tecnico','director'],
      presidentes:['presidente','presidenta','directiva','mouriño','ges'],
      europa:['europa','uefa','champions','europa league','intertoto','suplemento'],
      historia:['fundacion','historia','fusion','1923','origen','orixe','copa','subcampeon'],
      plantilla:['plantilla','xogador','jugador','fichaxe','fichaje','contrato','cesion','mercado','canteira','cantera'],
      xogadores:['porteiro','portero','goleador','zamora','gol','goles','mejor','mellor','partidos','aspas','mostovoi'],
      liga:['liga','clasificacion','tabla','posicion','puesto','puntos','lider','jornada','descenso','ascenso'],
      servicios:['abono','abonado','renovar','renovacion','carnet','entrada','entradas','taquilla','precio','cuesta','cuestan','horario','portal','tienda']
    }
    const expanded = expandQuery(userText)
    const t = normalizeText(userText + ' ' + expanded.extra.join(' '))
    const cats = Object.entries(CAT_MAP).filter(([_,kw]) => kw.some(k => t.includes(k))).map(([c]) => c)
    const stopWords = new Set(['que','el','la','los','las','un','una','del','en','por','con','para','es','se','su','al','lo','como','mas','pero','sus','le','ya','este','entre','todo','esta','sin','era','muy','cual','quien','a','e','i','o','u','the','of','and','to','in','is','it','for','on','with','as','at','from','or','an','but','not','you','all','can','had','her','was','one','our','out','has','are','have','been','would','could','should','what','when','where','why','how','which','that','this','these','those','do','does','did'])
    const words = expanded.base.filter(w => w.length > 2 && !stopWords.has(normalizeText(w)))
    const keywordTerms = [...new Set([...words, ...expanded.extra])].slice(0, 6)

    const keywordJob = (async () => {
      try {
        let query = supabase.from('knowledge_facts').select('fact_text, source_name, source_url').eq('verified', true)
        if (cats.length) query = query.in('category', cats)
        // ilike por término expandido (o fts de PostgREST non admite "websearch" e devolvía 400)
        if (keywordTerms.length) query = query.or(keywordTerms.map(w => `fact_text.ilike.%${w}%`).join(','))
        const { data } = await query.limit(25)
        pushFacts(data)
      } catch {}
      // Feitos da categoría detectada: alta sinal, sempre se inclúen
      if (cats.length) {
        try {
          const { data: fb } = await supabase.from('knowledge_facts').select('fact_text, source_name, source_url').eq('verified', true).in('category', cats).limit(25)
          pushFacts(fb)
        } catch {}
      }
    })()

    await Promise.all([vectorJob, keywordJob])

    if (merged.length === 0) {
      try {
        const { data: anyFacts } = await supabase.from('knowledge_facts').select('fact_text, source_name, source_url').eq('verified', true).limit(20)
        pushFacts(anyFacts)
      } catch {}
    }

    // ── Rerank local (gratis, sin LLM): solapamento léxico coa pregunta + MMR ──
    // Evita mandar 60 feitos ruidosos: elixe os máis relevantes e diversos.
    const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const tokensOf = (s) => new Set(norm(s).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !stopWords.has(w)))
    const qTokens = tokensOf(userText + ' ' + expanded.extra.join(' '))
    const scoreItem = (e) => {
      const toks = tokensOf(e.text)
      let overlap = 0
      for (const w of qTokens) if (toks.has(w)) overlap++
      return { ...e, toks, overlap }
    }
    const rerank = (entries, maxN = 12) => {
      const pool = [...entries].sort((a, b) => b.overlap - a.overlap)
      const chosen = []
      while (chosen.length < maxN && pool.length) {
        let best = 0, bestVal = -Infinity
        pool.forEach((c, i) => {
          let maxSim = 0
          for (const s of chosen) {
            let inter = 0
            for (const w of c.toks) if (s.toks.has(w)) inter++
            maxSim = Math.max(maxSim, inter / Math.max(1, Math.min(c.toks.size, s.toks.size)))
          }
          const val = c.overlap - 0.8 * maxSim
          if (val > bestVal) { bestVal = val; best = i }
        })
        chosen.push(pool.splice(best, 1)[0])
      }
      return chosen
    }
    const scored = merged.map(scoreItem)
    const selected = scored.length > 12 ? rerank(scored) : scored

    // Fuentes citadas: solo hechos con fuente que compartan términos
    // distintivos (≥4 letras, no genéricos) con la pregunta.
    const qCiteTokens = [...tokensOf(userText)].filter(w => w.length >= 4 && !CITE_STOP.has(w))
    const citeHits = (text) => {
      let n = 0
      for (const w of tokensOf(text)) if (qCiteTokens.includes(w)) n++
      return n
    }
    const sourcePool = selected
      .filter(e => e.citation)
      .map(e => ({ e, hits: citeHits(e.text) }))
      .filter(x => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
    const minHits = sourcePool.length ? Math.ceil(sourcePool[0].hits * 0.5) : 0
    const sourceMap = new Map()
    for (const { e, hits } of sourcePool) {
      if (hits < minHits) break
      const c = e.citation
      const key = c.kind === 'libro'
        ? `libro:${c.name}:${c.page || ''}`
        : (c.url || `src:${c.name}`)
      let src = sourceMap.get(key)
      if (!src) {
        if (sourceMap.size >= 3) break
        src = { ...c, evidence: [] }
        sourceMap.set(key, src)
      }
      src.evidence.push(e.text)
    }
    const sources = [...sourceMap.values()]

    return {
      texts: selected.map(e => {
        const c = e.citation
        if (!c) return e.text
        const ref = `${c.name}${c.page ? ', p. ' + c.page : ''}${c.url ? ', ' + c.url : ''}`
        return `${e.text} (Fuente: ${ref})`
      }),
      sources,
    }
  }
  const [agentGender, setAgentGender] = useState('male')
  const detectLang = (text) => {
    const lower = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const glWords = ['non', 'unha', 'xogador', 'xogar', 'xoga', 'xogan', 'xogou', 'mellor', 'cousa', 'quen', 'galego', 'celeste', 'siareiro', 'adestrador', 'porteiro', 'canteiran', 'tempada', 'afeccion', 'tua', 'mina', 'desta', 'nese', 'aquel', 'eles', 'nos', 'vos', 'grazas', 'tamen', 'moi', 'ti', 'che', 'lle', 'derbi', 'hoxe', 'mais', 'polo', 'pola', 'cando', 'onde', 'asi', 'xa', 'aqui', 'sempre']
    const esWords = ['no', 'una', 'jugador', 'jugar', 'mejor', 'cosa', 'quien', 'espanol', 'portero', 'canterano', 'temporada', 'aficion', 'futbol', 'hola', 'gracias', 'tambien', 'mucho', 'tu', 'te', 'le', 'ella', 'ellas', 'ellos', 'usted', 'nosotros', 'deportivo']
    const glCount = glWords.filter(w => lower.includes(w)).length
    const esCount = esWords.filter(w => lower.includes(w)).length
    if (glCount > esCount) return 'gl'
    if (esCount > glCount) return 'es'
    if (/\b(the|is|was|are|were|have|has|been|will|would|could|should|who|what|when|where|why|how|which|that|this|these|those|do|does|did|can|shall|might|may|must|hello|hi|thanks|thank|football|player|team|club|match|game|goal|season|league|cup|europe|world|best|never|always|please|sorry|welcome)\b/i.test(lower)) return 'en'
    return 'es'
  }
  const normalizeVoiceName = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const MALE_VOICE_RE = /pablo|raul|jorge|david|masculin|mark|daniel|james|john|paul|mike|tom|alex|oliver|harry|george|sam|diego|antonio|miguel|angel|jose|francisco|carlos|alejandro|fernando|sergio|javier|manuel|juan|vicente|enrique|ramon|pedro|luis|alfred|hector|omar|ricardo|eduardo|felipe|andres|mario|jesus/i
  const FEMALE_VOICE_RE = /helena|zira|laura|elena|sabina|dalia|femenin|mujer|samantha|karen|susan|julia|emma|olivia|ava|sophia|mia|charlotte|victoria|monica|paulina|carmen|ana|maria|isabel|dolores|teresa|rosa|cristina|patricia|silvia|beatriz|andrea|claudia|paula|marta|irene|alba|lucia|noelia|valentina|camila|gabriela|daniela|carolina|maite|siri|kyoko|yuna|moira|tessa|alicia|maren|nora|selma|katja|heidi|sarah|fiona|emily|chloe|grace|zoe|ruby|olive|paisley|reagan|jamie|quinn|jordan|avery|charlie/i
  const voiceMatchesGender = (v, gender) => {
    if (!v) return false
    const n = normalizeVoiceName(v.name)
    return gender === 'male' ? MALE_VOICE_RE.test(n) : FEMALE_VOICE_RE.test(n)
  }
  const pickVoice = (voices, gender) => {
    const normalize = normalizeVoiceName
    const male = MALE_VOICE_RE
    const female = FEMALE_VOICE_RE
    const name = (v) => normalize(v.name)
    const notOpposite = (v) => gender === 'male' ? !female.test(name(v)) : !male.test(name(v))
    if (gender === 'male') {
      return voices.find(v => male.test(name(v)))
        || voices.find(v => !female.test(name(v)))
        || voices[0]
    }
    return voices.find(v => female.test(name(v)))
      || voices.find(v => !male.test(name(v)))
      || voices[0]
  }
  const speak = (text, gender, retry = 0) => {
    try {
    if (!('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    const g = gender || agentGender
    const allVoices = window.speechSynthesis.getVoices()
    if (allVoices.length === 0 && retry < 5) {
      return setTimeout(() => speak(text, gender, retry + 1), 300)
    }
    if (selectedVoiceURI) {
      const saved = allVoices.find(v => v.voiceURI === selectedVoiceURI)
      if (saved && voiceMatchesGender(saved, g)) { u.voice = saved; u.lang = saved.lang; u.rate = g === 'male' ? 1.0 : 1.1; window.speechSynthesis.speak(u); return }
    }
    const lang = detectLang(text)
    const uiCode = (i18n.language || '').startsWith('gl') ? 'gl' : (i18n.language || '').startsWith('en') ? 'en' : 'es'
    const baseVoices = lang === 'en'
      ? allVoices.filter(v => v.lang.startsWith('en'))
      : allVoices.filter(v => v.lang.startsWith('es') || v.lang.startsWith('gl'))
    const langVoices = [...baseVoices.filter(v => v.lang.startsWith(uiCode)), ...baseVoices.filter(v => !v.lang.startsWith(uiCode))]
    u.voice = pickVoice(langVoices, g) || langVoices[0] || allVoices.find(v => v.lang.startsWith(lang === 'en' ? 'en' : 'es')) || allVoices[0]
    u.lang = u.voice?.lang || 'es-ES'
    u.rate = g === 'male' ? 1.0 : 1.1
    window.speechSynthesis.speak(u)
    } catch {}
  }

  const startListening = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert(t('chat.chrome_voice'))
      return
    }
    const r = new window.webkitSpeechRecognition()
    r.lang = (i18n.language || '').startsWith('gl') ? 'gl-ES' : (i18n.language || '').startsWith('en') ? 'en-US' : 'es-ES'
    r.interimResults = false
    setIsRecording(true)
    r.start()
    r.onresult = (e) => {
      const t = e.results[0][0].transcript
      setInput(t)
      setIsRecording(false)
      handleSend(t)
    }
    r.onerror = () => setIsRecording(false)
    r.onend = () => setIsRecording(false)
  }

  const saveMessage = async (role, text, hasAction = false) => {
    if (!user?.id) return
    try {
      const { error } = await supabase.from('chat_history').insert({ user_id: user.id, role, message: text, has_action: hasAction })
      if (error) throw error
    } catch {
      try { await supabase.from('chat_history').insert({ user_id: user.id, role, message: text }) } catch {}
    }
  }

  // Atribución de ventas: UTM automático + rexistro de clics (fire-and-forget, nunca rompe o chat)
  const withUtm = (url, campaign) => {
    try {
      const u = new URL(url)
      u.searchParams.set('utm_source', 'chino_ai')
      u.searchParams.set('utm_medium', 'chat')
      u.searchParams.set('utm_campaign', campaign || 'general')
      return u.toString()
    } catch { return url }
  }
  const trackClick = (kind, label, url) => {
    try {
      supabase.from('link_clicks').insert({
        user_id: user?.id || null,
        label: (label || '').slice(0, 200),
        url: (url || '').slice(0, 500),
        kind
      }).then().catch(() => {})
    } catch {}
  }

  const loadChatHistory = async () => {
    if (!user?.id) return
    const { data } = await supabase.from('chat_history').select('message, role').order('created_at', { ascending: true }).limit(50)
    if (data?.length) {
      setMessages(data.map(m => ({ role: m.role === 'user' ? 'user' : 'agent', text: m.message })))
      setMessageCount(Math.floor(data.filter(m => m.role === 'agent').length / 2))
    }
  }

  useEffect(() => {
    loadChatHistory()
    loadSummaries()
  }, [user?.id])

  const loadSummaries = async () => {
    if (!user?.id) return
    const { data } = await supabase.from('conversation_summaries')
      .select('summary_text')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(3)
    if (data?.length) setSummaryCache(data.map(s => s.summary_text))
  }

  const generateSummary = async (recentMessages) => {
    const text = recentMessages.map(m => `${m.role === 'user' ? 'Usuario' : 'Chiño'}: ${m.text}`).join('\n').slice(-3000)
    try {
      const { text: summary } = await chatComplete(
        [{ role: 'system', content: 'Resume esta conversación sobre el Celta de Vigo en 2-3 frases en español. Sé conciso.' },
          { role: 'user', content: text }],
        { temperature: 0.3, maxTokens: 300, tag: 'resumen' }
      )
      return summary || null
    } catch { return null }
  }

  const storeSummary = async (summaryText) => {
    if (!user?.id || !summaryText) return
    await supabase.from('conversation_summaries').insert({
      user_id: user.id,
      summary_text: summaryText,
      message_count: messageCount
    }).catch(() => {})
    setSummaryCache(prev => [summaryText, ...prev].slice(0, 3))
  }

  const handleShare = async (msgIdx) => {
    const text = messages[msgIdx]?.text
    if (!text) return
    const shareText = `🤖 Chiño AI · RC Celta\n\n${text}\n\nhttps://chinoaiagent.vercel.app`

    if (navigator.share) {
      try { await navigator.share({ title: 'Chiño AI', text: shareText }) } catch {}
      return
    }
    setShareOpen(shareOpen === msgIdx ? null : msgIdx)
  }

  const shareAction = (type, text) => {
    const shareText = `🤖 Chiño AI · RC Celta\n\n${text}\n\nhttps://chinoaiagent.vercel.app`
    const url = encodeURIComponent('https://chinoaiagent.vercel.app')
    const msg = encodeURIComponent(shareText)
    if (type === 'twitter') window.open(`https://twitter.com/intent/tweet?text=${msg}`, '_blank', 'noopener')
    else if (type === 'whatsapp') window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener')
    else if (type === 'copy') {
      navigator.clipboard.writeText(shareText).then(() => {
        setCopiedIdx(shareOpen)
        setTimeout(() => setCopiedIdx(null), 2000)
      })
    }
    setShareOpen(null)
  }

  const clearConversation = async () => {
    if (!window.confirm('¿Borrar toda la conversación?')) return
    setMessages([])
    setMessageCount(0)
    setReactions({})
    if (user?.id) {
      try { await supabase.from('chat_history').delete().eq('user_id', user.id) } catch {}
    }
  }

  const handleCorrection = async (msgIdx) => {
    const original = messages[msgIdx]?.text
    if (!original || !correctionText.trim() || !user?.id) return
    await supabase.from('corrections').insert({
      user_id: user.id,
      original_message: original,
      correction_text: correctionText.trim()
    }).catch(() => {})
    setCorrectionFor(null)
    setCorrectionText('')
  }

  const handleSend = async (textOverride = null) => {
    const userText = textOverride || input
    if (!userText.trim()) return

    setMessages(prev => [...prev, { role: 'user', text: userText }])
    saveMessage('user', userText)
    setInput('')
    setIsLoading(true)
    let streamIdx = null

    try {
      {
        // Fetch entity-aware facts (con fuentes para prompt y UI)
        let facts = await fetchRelevantFacts(userText)
        if (facts.texts.length === 0) facts = await fetchRelevantFacts('') // fallback to any facts
        const factsStr = facts.texts.join('\n')
        const factSources = facts.sources || []
        // Always include core anti-hallucination facts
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
        const finalFactsStr = factsStr ? CORE_TRUTHS.join('\n') + '\n---\n' + factsStr : CORE_TRUTHS.join('\n')

        // Fetch recent corrections for auto-learning
        let correctionsStr = ''
        try {
          const { data: recentCorrections } = await supabase
            .from('corrections')
            .select('original_message, correction_text')
            .order('created_at', { ascending: false })
            .limit(30)
          if (recentCorrections?.length > 0) {
            correctionsStr = recentCorrections.map(c =>
              `- Usuario corrixiu: "${c.original_message.substring(0, 100)}" → "${c.correction_text.substring(0, 100)}"`
            ).join('\n')
          }
        } catch {}

        const memoryStr = summaryCache.length > 0
          ? `Resumen de conversaciones anteriores (recuérdalas):\n${summaryCache.join('\n---\n')}`
          : ''

        // Router de subagentes: el orquestador elige especialista (empresa solo con acceso)
        const routedAgent = routeAgent(userText, empresaAccess)
        // Memoria conversacional: últimos turnos de esta sesión (antes: amnesia total)
        const historyMsgs = messages.slice(-12).filter(m => m.text).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))

        const apiMessages = [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'system', content: `Hechos verificados:\n${finalFactsStr}\n\nCita de fuentes: si usas un dato procedente de un libro, menciona en la respuesta el título y la página tal como aparecen en el hecho (ej.: «Las 100 mejores historias del fútbol, p. 21»). No inventes fuentes ni páginas. Los hechos verificados incluyen datos de libros de historia del fútbol: si alguno responde a la pregunta (aunque no sea exclusivamente sobre el Celta), úsalo y respóndela con ese dato.` },
          // Sin snapshot estático de Liga: la clasificación vigente la inyecta el
          // servidor desde liga_standings (herramienta de Competición).
          // El addendum del subagente lo inyecta el SERVIDOR según agentId (empresa exige sesión verificada)
          ...(correctionsStr ? [{ role: 'system', content: `Correcciones recientes de usuarios (aprende de ellas):\n${correctionsStr}` }] : []),
          ...(memoryStr ? [{ role: 'system', content: memoryStr }] : []),
          { role: 'system', content: `🚨 IDIOMA: ${detectLang(userText) === 'gl' ? 'O usuario escribiu en GALEGO. RESPONDE SÓ EN GALEGO. 0 palabras en español ou inglés. REVISA a túa resposta e elimina calquera palabra noutro idioma.' : detectLang(userText) === 'en' ? 'The user wrote in ENGLISH. Respond ONLY in English. 0 words in Spanish or Galician. CHECK your response and remove any non-English words.' : 'El usuario escribió en ESPAÑOL. RESPONDE SÓ EN ESPAÑOL. 0 palabras en gallego o inglés. REVISA tu respuesta y elimina cualquier palabra en otro idioma.'}` },
          ...historyMsgs,
          { role: 'user', content: userText }
        ]

        let raw = t('chat.fallback')
        // Streaming: burbuja provisional que se rellena token a token
        let streamRaw = ''
        setMessages(prev => { streamIdx = prev.length; return [...prev, { role: 'agent', text: '', agentId: routedAgent.id, agentName: routedAgent.name, streaming: true }] })
        const pushStream = (delta) => {
          streamRaw += delta
          const shown = stripThink(streamRaw)
          setMessages(prev => prev.map((m, i) => (i === streamIdx ? { ...m, text: shown } : m)))
        }
        const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: {} }))
        try {
          const { text } = await chatComplete(apiMessages, { temperature: 0.3, maxTokens: 1200, tag: 'chat', onDelta: pushStream, agentId: routedAgent.id, accessToken: sessionData?.session?.access_token || null })
          raw = text || t('chat.fallback')
        } catch (e) {
          console.error('Chiño AI API error:', e?.message)
          throw e
        }
        const showPitch = raw.includes('[PITCHXI]')
        const hasOferta = raw.match(/\[OFERTA:\s*([^\]]+)\]\(([^)]+)\)/g)
        const hasEnlace = raw.match(/\[ENLACE:\s*([^\]]+)\]\(([^)]+)\)/g)
        const hasCupon = raw.match(/\[CUPON:\s*([A-Z0-9_-]+)\]/gi)
        const actions = []
        if (hasOferta) hasOferta.forEach(m => { const [_,t,u] = m.match(/\[OFERTA:\s*([^\]]+)\]\(([^)]+)\)/); actions.push({ type: 'oferta', label: t, url: withUtm(u, 'oferta') }) })
        if (hasEnlace) hasEnlace.forEach(m => { const [_,t,u] = m.match(/\[ENLACE:\s*([^\]]+)\]\(([^)]+)\)/); actions.push({ type: 'enlace', label: t, url: withUtm(u, 'enlace') }) })
        const coupons = []
        if (hasCupon) hasCupon.forEach(m => { const c = m.match(/\[CUPON:\s*([A-Z0-9_-]+)\]/i); if (c?.[1]) coupons.push(c[1].toUpperCase()) })
        const aiText = raw.replace(/\[OFERTA:[^\]]+\]\([^)]+\)/g, '').replace(/\[ENLACE:[^\]]+\]\([^)]+\)/g, '').replace(/\[CUPON:\s*[A-Z0-9_-]+\]/gi, '').replace('[PITCHXI]', '').trim()
        const hasCommercial = actions.length > 0 || coupons.length > 0
        const usedSources = factSources
          .filter(s => answerUsesSource(aiText, s, userText))
          .map(({ evidence, ...s }) => s)
        const finalMsg = { role: 'agent', text: aiText, showPitch, agentId: routedAgent.id, agentName: routedAgent.name, sources: usedSources.length ? usedSources : undefined, actions: actions.length ? actions : undefined, coupons: coupons.length ? [...new Set(coupons)] : undefined }
        if (streamIdx !== null) setMessages(prev => prev.map((m, i) => (i === streamIdx ? finalMsg : m)))
        else setMessages(prev => [...prev, finalMsg])
        saveMessage('agent', aiText, hasCommercial)
        // TTS automático solo en respuestas cortas (saludos/datos sueltos);
        // las largas se escuchan con el botón, no se leen enteras por sorpresa
        if (aiText.length <= 220) speak(aiText, agentGender)
        awardXp(supabase, user?.id, 'chat_message').then(r => {
          if (r) {
            setXpToast({ gain: r.gain, streak: r.streakBonus })
            setTimeout(() => setXpToast(null), 2500)
          }
        }).catch(() => {})

        const newCount = messageCount + 1
        setMessageCount(newCount)
        if (newCount % 10 === 0 && user?.id) {
          const recentConversation = (messages.length > 10 ? messages.slice(-10) : messages)
            .concat([{ role: 'user', text: userText }, { role: 'agent', text: aiText }])
          generateSummary(recentConversation).then(s => { if (s) storeSummary(s) })
        }
      }
    } catch {
      if (streamIdx !== null) setMessages(prev => prev.filter((_, i) => i !== streamIdx))
      setMessages(prev => [...prev, { role: 'agent', text: t('chat.error') }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleEnterApp = () => {
    setShowLanding(false)
    sessionStorage.setItem('chino_landing', 'true')
  }

  const handleGoLanding = () => {
    sessionStorage.removeItem('chino_landing')
    setShowLanding(true)
  }

  return (
    <ErrorBoundary>
    <AnimatePresence mode="wait">
      {showLanding ? (
        <Suspense fallback={<div className="min-h-screen bg-slate-900 flex items-center justify-center"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>}>
        <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
          <LandingView legends={legends} agentGender={agentGender} onEnter={handleEnterApp} />
        </motion.div>
        </Suspense>
      ) : (
        <Suspense fallback={<div className="min-h-screen bg-slate-900 flex items-center justify-center"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>}>
        <motion.div key="app" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
          className="min-h-screen bg-slate-900 text-white flex flex-col relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900 via-slate-900 to-black opacity-90 z-0" />

        <header className="z-10 p-4 bg-slate-800/80 backdrop-blur-md border-b border-blue-500/30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full overflow-hidden shadow-lg flex-shrink-0 cursor-pointer ${agentGender === 'male' ? 'shadow-blue-500/50 bg-blue-600' : 'shadow-pink-500/50 bg-pink-600'}`} onClick={handleGoLanding} title={agentGender === 'male' ? t('app.avatar_male') : t('app.avatar_female')}>
            <img src="/chino-avatar.webp" alt={agentGender === 'male' ? t('app.avatar_male') : t('app.avatar_female')} style={avatarTint(agentGender)} className="w-full h-full object-cover" />
          </div>
          <div className="cursor-pointer" onClick={handleGoLanding} title={t('app.back_landing')}>
            <h1 className="font-bold text-lg leading-tight">{t('app.title')}</h1>
            <p className={`text-xs ${agentGender === 'male' ? 'text-blue-300' : 'text-pink-300'}`}>{agentGender === 'male' ? t('app.subtitle') : t('app.subtitle_female')}</p>
          </div>
          <button
            onClick={() => (empresaAccess ? setCurrentTab('biz') : setShowAuth(true))}
            title="CRM · Business Intelligence"
            className="ml-1 text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-600/30 hover:from-amber-400 hover:to-orange-500 transition-all">
            PRO
          </button>
        </div>
        <div className="flex items-center gap-1 tab-scroll">
          <button onClick={() => setCurrentTab('chat')}
            className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'chat' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
            <Sparkles size={11} className="inline mr-0.5" />{t('header.chat')}
          </button>
          <button onClick={() => setCurrentTab('gamer')}
            className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'gamer' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
            <Trophy size={11} className="inline mr-0.5" />{t('header.gamer')}
          </button>
          <button onClick={() => setCurrentTab('rankings')}
            className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'rankings' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
            <Medal size={11} className="inline mr-0.5" />{t('header.ranking')}
          </button>
          <button onClick={() => setCurrentTab('historial')}
            className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'historial' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
            <History size={11} className="inline mr-0.5" />{t('header.historial')}
          </button>
          <button onClick={() => setCurrentTab('academy')}
            className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'academy' ? 'bg-yellow-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
            <Star size={11} className="inline mr-0.5" />Academia
          </button>
          <button onClick={() => setCurrentTab('sections')}
            className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'sections' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
            <Sparkles size={11} className="inline mr-0.5" />{t('header.seccions')}
          </button>
          {empresaAccess && (
            <button onClick={() => setCurrentTab('biz')} title="CRM · Business Intelligence"
              className={`text-[11px] px-2.5 py-1.5 rounded-full transition-colors ${currentTab === 'biz' ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
              <Briefcase size={11} className="inline mr-0.5" />CRM
            </button>
          )}
          <div className="w-px h-6 bg-slate-600 mx-1" />
          <button onClick={() => setAgentGender(g => {
              const newG = g === 'male' ? 'female' : 'male'
              setMessages([{ role: 'agent', text: newG === 'male' ? t('chat.switch_male') : t('chat.switch_female') }])
              return newG
            })}
            className={`text-xs px-1.5 py-1.5 rounded-full transition-colors font-bold ${agentGender === 'male' ? 'bg-blue-600 text-white' : 'bg-pink-600 text-white'}`}>
            {agentGender === 'male' ? '👨' : '👩'}
          </button>
          <div className="w-px h-6 bg-slate-600 mx-1" />
          <div className="relative">
            <button onClick={() => setShowVoicePicker(!showVoicePicker)}
              className={`p-1.5 rounded-full transition-colors ${selectedVoiceURI ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-400'}`}>
              <Volume2 size={13} />
            </button>
            {showVoicePicker && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 max-h-64 overflow-y-auto">
                <div className="p-2 border-b border-slate-700">
                  <p className="text-[10px] text-slate-400 font-bold">{t('voice.manual')}</p>
                </div>
                <button onClick={() => { setSelectedVoiceURI(''); setShowVoicePicker(false); localStorage.removeItem('chino_voice') }}
                  className={`w-full text-left text-xs px-3 py-2 hover:bg-slate-700 transition-colors ${!selectedVoiceURI ? 'text-blue-400 bg-slate-700/50' : 'text-slate-300'}`}>
                  {t('voice.auto_detect')}
                </button>
                {voices.filter(v => v.lang.startsWith('es') || v.lang.startsWith('gl') || v.lang.startsWith('en')).map(v => (
                  <button key={v.voiceURI} onClick={() => { setSelectedVoiceURI(v.voiceURI); setShowVoicePicker(false); localStorage.setItem('chino_voice', v.voiceURI) }}
                    className={`w-full text-left text-xs px-3 py-2 hover:bg-slate-700 transition-colors flex items-center gap-2 ${selectedVoiceURI === v.voiceURI ? 'text-blue-400 bg-slate-700/50' : 'text-slate-300'}`}>
                    <span>{v.lang.startsWith('es') ? '🇪🇸' : v.lang.startsWith('gl') ? '🇪🇸' : '🇬🇧'}</span>
                    <span className="flex-1 truncate">{v.name}</span>
                    <span className="text-[9px] text-slate-500">{v.lang}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <PushNotif supabase={supabase} user={user} />
          {user && <XpBar supabase={supabase} user={user} compact onLevelUp={(lvl, title) => {
            setLevelUpMsg({ level: lvl, title: title || t(`academy.levels.${lvl}`, `Level ${lvl}`) })
            setTimeout(() => setLevelUpMsg(null), 5000)
          }} onAcademy={() => setCurrentTab('academy')} />}
          <div className="relative">
            <button onClick={() => setShowLangDropdown(d => !d)}
              className="p-1 rounded-full bg-slate-800 hover:bg-slate-700 transition-colors text-xs">
              {i18n.language?.startsWith('gl') ? <GaliciaFlag className="w-[18px] h-[12px] inline-block align-middle" /> : i18n.language?.startsWith('en') ? <UKFlag className="w-[18px] h-[12px] inline-block align-middle" /> : <SpainFlag className="w-[18px] h-[12px] inline-block align-middle" />}
            </button>
            {showLangDropdown && (
              <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden min-w-[130px]">
                {[
                  { code: 'gl', label: 'Galego', flag: <GaliciaFlag className="w-[18px] h-[14px] inline-block align-middle" /> },
                  { code: 'es', label: 'Español', flag: <SpainFlag className="w-[18px] h-[12px] inline-block align-middle" /> },
                  { code: 'en', label: 'English', flag: <UKFlag className="w-[18px] h-[12px] inline-block align-middle" /> },
                ].map(l => {
                  const active = i18n.language?.startsWith(l.code)
                  return (
                    <button key={l.code} onClick={() => { i18n.changeLanguage(l.code); setShowLangDropdown(false) }}
                      className={`w-full text-left text-xs px-3 py-2 flex items-center gap-2 hover:bg-slate-700 transition-colors ${active ? 'text-blue-400 bg-slate-700/50' : 'text-slate-300'}`}>
                      <span className="flex items-center">{l.flag}</span>
                      <span className="flex-1">{l.label}</span>
                      {active && <span className="text-blue-400">✓</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          {user ? (
            <button onClick={() => setCurrentTab('profile')} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-colors ${currentTab === 'profile' ? 'bg-blue-600' : 'bg-slate-800 hover:bg-slate-700'}`}>
              <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center text-[10px] font-bold text-white">
                {user.email?.charAt(0).toUpperCase() || '?'}
              </div>
              <span className="text-[10px] text-slate-300 max-w-[60px] truncate">{user.email?.split('@')[0]}</span>
            </button>
          ) : (
            <button onClick={() => setShowAuth(true)}
              className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 rounded-full px-2.5 py-1.5 transition-colors">
              <LogIn size={11} className="text-white" />
              <span className="text-[10px] font-bold text-white">{t('header.entrar')}</span>
            </button>
          )}
          <AnimatePresence>
            {levelUpMsg && (
              <motion.div initial={{ opacity: 0, y: -10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.9 }}
                className="absolute right-0 top-full mt-2 bg-gradient-to-r from-yellow-500 to-amber-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xl z-50 whitespace-nowrap border border-yellow-400/30">
                🏆 ¡Nivel {levelUpMsg.level}! — {levelUpMsg.title}
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {xpToast && (
              <motion.div initial={{ opacity: 0, x: 20, scale: 0.8 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 20, scale: 0.8 }}
                className="fixed bottom-24 right-4 z-50 bg-gradient-to-r from-green-600 to-emerald-500 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-xl border border-green-400/30">
                +{xpToast.gain} XP{xpToast.streak > 0 ? ` (🔥 +${xpToast.streak})` : ''}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {currentTab === 'profile' ? (
        <ProfileView supabase={supabase} user={user} agentGender={agentGender} setAgentGender={setAgentGender} speak={speak} theme={theme} setTheme={setTheme} onClose={(goto) => setCurrentTab(goto || 'chat')} />
      ) : currentTab === 'rankings' ? (
        <RankingsView key={`rankings-${rankingTab}`} supabase={supabase} user={user} initialTab={rankingTab} onClose={() => { setRankingTab('players'); setCurrentTab('chat') }} />
      ) : currentTab === 'historial' ? (
        <HistorialView supabase={supabase} onClose={() => setCurrentTab('chat')} />
      ) : currentTab === 'sections' ? (
        <SectionsView supabase={supabase} onClose={() => setCurrentTab('chat')} />
      ) : currentTab === 'biz' ? (
        <BusinessView supabase={supabase} onClose={() => setCurrentTab('chat')} />
      ) : currentTab === 'academy' ? (
        <AcademyView supabase={supabase} user={user} onClose={() => setCurrentTab('chat')} onNavigate={(t) => { setRankingTab(t === 'rewards' ? 'rewards' : 'players'); setCurrentTab('rankings') }} />
      ) : currentTab === 'gamer' ? (
        <ChinoGamer supabase={supabase} user={user} speak={speak} />
      ) : (
        <>
          <main className="flex-1 overflow-y-auto p-4 z-10 space-y-4 pb-40">
            <AnimatePresence>
              {messages.map((msg, idx) => {
                const prev = messages[idx - 1]
                const sameSender = prev && prev.role === msg.role
                const showAvatar = msg.role === 'agent' && !sameSender
                const now = new Date()
                const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
                const reacted = reactions[idx]
                return (
                <motion.div key={idx} initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                  className={`flex items-end gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {showAvatar && (
                    <div className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 shadow-lg ring-2 ${agentGender === 'male' ? 'bg-blue-600 shadow-blue-500/30 ring-blue-400/30' : 'bg-pink-600 shadow-pink-500/30 ring-pink-400/30'}`}>
                      <img src="/chino-avatar.webp" alt={agentGender === 'male' ? t('app.avatar_male') : t('app.avatar_female')} title={agentGender === 'male' ? t('app.avatar_male') : t('app.avatar_female')} style={avatarTint(agentGender)} className="w-full h-full object-cover" />
                    </div>
                  )}
                  {!showAvatar && msg.role === 'agent' && <div className="w-8 flex-shrink-0" />}
                  <div className={`max-w-[80%] ${sameSender ? 'mt-1' : ''}`}>
                    <div className={`p-3 ${msg.role === 'user'
                      ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-2xl rounded-br-sm shadow-lg shadow-blue-600/20'
                      : 'bg-slate-800/90 border border-blue-500/20 text-gray-100 rounded-2xl rounded-bl-sm shadow-lg shadow-black/20'}`}>
                      {!sameSender && msg.role === 'user' && (
                        <p className="text-[10px] text-blue-200/70 mb-1 font-medium">{user?.email?.split('@')[0] || t('app.avatar_female')}</p>
                      )}
                      {msg.role === 'agent' && msg.agentName && (
                        <p className="text-[9px] font-bold text-blue-300/80 mb-1 uppercase tracking-wider">⚽ {msg.agentName}</p>
                      )}
                      <p className="text-sm md:text-base leading-relaxed whitespace-pre-wrap">{renderRichText(msg.text)}</p>
                      {msg.role === 'agent' && msg.sources?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {msg.sources.map((s, i) => {
                            const isBook = s.kind === 'libro'
                            const label = `${isBook ? '📖' : '📄'} ${t('chat.source', 'Fuente')}: ${s.name}${isBook && s.page ? ` · p. ${s.page}` : ''}`
                            const chipCls = 'inline-flex items-center max-w-full text-left break-words text-[10px] text-blue-200 bg-slate-900/70 border border-slate-700 rounded-full px-2.5 py-0.5 leading-relaxed'
                            return s.url ? (
                              <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" title={label} className={`${chipCls} hover:border-blue-400 hover:text-blue-100 transition-colors`}>{label}</a>
                            ) : (
                              <span key={i} title={label} className={chipCls}>{label}</span>
                            )
                          })}
                        </div>
                      )}
                      {msg.role === 'agent' && msg.showPitch && <PitchXI />}
                      {msg.role === 'agent' && msg.actions?.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {msg.actions.map((a, i) => (
                            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer"
                              onClick={() => trackClick(a.type, a.label, a.url)}
                              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl transition-all ${a.type === 'oferta' ? 'bg-gradient-to-r from-yellow-600 to-orange-600 text-white shadow-lg shadow-orange-600/30 hover:shadow-orange-600/50' : 'bg-blue-600 hover:bg-blue-500 text-white shadow'}`}>
                              {a.type === 'oferta' ? '🎁' : '🔗'} {a.label}
                            </a>
                          ))}
                        </div>
                      )}
                      {msg.role === 'agent' && msg.coupons?.length > 0 && (
                        <div className="flex flex-col gap-2 mt-2">
                          {msg.coupons.map((code) => (
                            <CouponCard key={code} code={code} supabase={supabase} user={user} onClaim={() => trackClick('cupon', code, `cupon:${code}`)} />
                          ))}
                        </div>
                      )}
                      {msg.role === 'agent' && (
                        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-700/50">
                          <button onClick={() => speak(msg.text, agentGender)} className="text-blue-400 hover:text-blue-300 flex items-center gap-1 text-xs transition-colors">
                            <Volume2 size={12} /> {t('header.escutar')}
                          </button>
                          {user && (
                            <button onClick={() => setCorrectionFor(correctionFor === idx ? null : idx)}
                              className="text-slate-500 hover:text-yellow-400 flex items-center gap-1 text-xs transition-colors">
                              <AlertTriangle size={10} /> {t('header.corrixir')}
                            </button>
                          )}
                          <div className="relative">
                            <button onClick={() => handleShare(idx)}
                              className="text-slate-500 hover:text-green-400 flex items-center gap-1 text-xs transition-colors">
                              <Share2 size={10} /> {t('header.share')}
                            </button>
                            {shareOpen === idx && (
                              <div className="absolute bottom-full left-0 mb-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden min-w-[140px]">
                                <button onClick={() => shareAction('twitter', msg.text)}
                                  className="w-full text-left text-xs px-3 py-2 flex items-center gap-2 hover:bg-slate-700 text-slate-300">
                                  <Twitter size={12} className="text-blue-400" /> {t('header.share_twitter')}
                                </button>
                                <button onClick={() => shareAction('whatsapp', msg.text)}
                                  className="w-full text-left text-xs px-3 py-2 flex items-center gap-2 hover:bg-slate-700 text-slate-300">
                                  <MessageCircle size={12} className="text-green-400" /> {t('header.share_whatsapp')}
                                </button>
                                <button onClick={() => shareAction('copy', msg.text)}
                                  className="w-full text-left text-xs px-3 py-2 flex items-center gap-2 hover:bg-slate-700 text-slate-300">
                                  {copiedIdx === idx ? <Check size={12} className="text-green-400" /> : <Share2 size={12} />} {copiedIdx === idx ? t('header.share_copied') : t('header.share_copy')}
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="relative ml-auto">
                            <button onClick={() => setReactionOpen(reactionOpen === idx ? null : idx)}
                              className="text-slate-500 hover:text-yellow-400 flex items-center gap-1 text-xs transition-colors">
                              <span className="text-sm">{reacted || '🙂'}</span>
                            </button>
                            {reactionOpen === idx && (
                              <div className="absolute bottom-full right-0 mb-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 px-2 py-1.5 flex gap-1">
                                {['👍', '❤️', '😂', '😮', '🔥', '😢'].map(emoji => (
                                  <button key={emoji} onClick={() => {
                                    setReactions(prev => ({ ...prev, [idx]: prev[idx] === emoji ? null : emoji }))
                                    setReactionOpen(null)
                                  }}
                                    className={`text-lg hover:scale-125 transition-transform ${reacted === emoji ? 'scale-110 ring-1 ring-blue-400 rounded' : ''}`}>
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {correctionFor === idx && (
                        <div className="mt-2 pt-2 border-t border-slate-700">
                          <textarea value={correctionText} onChange={e => setCorrectionText(e.target.value)}
                            placeholder={t('chat.correction_placeholder')}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-yellow-500 mb-1" rows={2} />
                          <div className="flex gap-1 justify-end">
                            <button onClick={() => { setCorrectionFor(null); setCorrectionText('') }}
                              className="text-[10px] text-slate-500 px-2 py-1 rounded hover:bg-slate-700">{t('chat.cancel')}</button>
                            <button onClick={() => handleCorrection(idx)}
                              className="text-[10px] bg-yellow-600 text-white px-3 py-1 rounded hover:bg-yellow-500 disabled:opacity-50 font-bold"
                              disabled={!correctionText.trim()}>{t('chat.send')}</button>
                          </div>
                        </div>
                      )}
                    </div>
                    <p className={`text-[9px] text-slate-600 mt-0.5 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>{time}</p>
                  </div>
                </motion.div>
              )})}
            </AnimatePresence>

            {isLoading && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-end gap-2">
                <div className={`w-8 h-8 rounded-full overflow-hidden flex-shrink-0 shadow-lg ring-2 ${agentGender === 'male' ? 'bg-blue-600 shadow-blue-500/30 ring-blue-400/30' : 'bg-pink-600 shadow-pink-500/30 ring-pink-400/30'}`}>
                  <img src="/chino-avatar.webp" alt={agentGender === 'male' ? t('app.avatar_male') : t('app.avatar_female')} title={agentGender === 'male' ? t('app.avatar_male') : t('app.avatar_female')} style={avatarTint(agentGender)} className="w-full h-full object-cover" />
                </div>
                <div className="bg-slate-800/90 border border-blue-500/20 rounded-2xl rounded-bl-sm shadow-lg shadow-black/20 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                    <span className="text-[10px] text-slate-500 font-medium">{t('chat.typing')}</span>
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} />
          </main>

          {currentTab === 'chat' && (
            <div className="z-10 px-4 pb-1 bg-slate-900/90 backdrop-blur-md">
              <LiveResultsBanner supabase={supabase} />
            </div>
          )}
          <footer className="z-10 p-4 bg-slate-900/90 backdrop-blur-md border-t border-blue-500/30 fixed bottom-0 w-full">
            <div className="flex items-center gap-2 max-w-2xl mx-auto">
              {messages.length > 0 && (
                <button onClick={clearConversation} title="Borrar conversación"
                  className="p-3 rounded-full bg-slate-700 hover:bg-red-600/80 transition-all">
                  <Trash2 size={18} />
                </button>
              )}
              <button onClick={startListening}
                className={`p-3 rounded-full transition-all ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-slate-700 hover:bg-slate-600'}`}>
                <Mic size={22} />
              </button>
              <input type="text" value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder={t('chat.placeholder')}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-full px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors text-sm" />
              <button onClick={() => handleSend()} disabled={!input.trim() || isLoading}
                className="p-3 bg-blue-600 rounded-full hover:bg-blue-500 disabled:opacity-50 transition-colors shadow-lg shadow-blue-600/30">
                <Send size={20} />
              </button>
            </div>
            <p className="text-center text-[10px] text-slate-500 mt-2">{t('app.footer')}</p>
          </footer>
        </>
      )}

      <AnimatePresence>
        {showAuth && <Suspense fallback={null}><AuthModal supabase={supabase} onClose={() => setShowAuth(false)} /></Suspense>}
      </AnimatePresence>


      </motion.div>
        </Suspense>
    )}
    </AnimatePresence>
    </ErrorBoundary>
  )
}
