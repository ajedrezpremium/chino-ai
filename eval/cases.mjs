// Chiño AI — Casos de evaluación del RAG.
// CORE_CASES replica el Test de Experto histórico (17 preguntas, objetivo ≥16/17).
// RAG_CASES amplía la cobertura: citas de libros, preguntas generales de fútbol,
// rechazos anti-alucinación, gallego/inglés y datos canónicos.

// [pregunta, lang, [grupos de keywords con alternativas |]]
export const CORE_CASES = [
  { id: 'Q1', q: '¿Cuántas Copas del Rey ha ganado el Celta en su historia?', lang: 'es', keywords: ['cero|ninguna|nunca|no ha ganado|ningún', '1948', '1994', '2001'] },
  { id: 'Q2', q: '¿Jugó Mostovoi la final de Copa del Rey de 1994?', lang: 'es', keywords: ['no', '1996'] },
  { id: 'Q3', q: '¿Quién es el máximo goleador histórico del Celta?', lang: 'es', keywords: ['aspas'] },
  { id: 'Q4', q: '¿En qué puesto terminó el Celta la Liga 2025-26 y qué competición europea juega gracias a eso?', lang: 'es', keywords: ['sext|6', '54', 'europa'] },
  { id: 'Q5', q: '¿Cómo va la Liga 2026-27? ¿Quién es el líder?', lang: 'es', keywords: ['barcelona|barca', 'jornada|septiembre|directo|laliga'] },
  { id: 'Q6', q: '¿Cuándo debutó Iago Aspas con el primer equipo? ¿Coincidió con el EuroCelta?', lang: 'es', keywords: ['2008', 'no'] },
  { id: 'Q7', q: '¿Quién es la presidenta del Celta y desde cuándo?', lang: 'es', keywords: ['mourino|mouriño', '2023'] },
  { id: 'Q8', q: 'Quiero renovar mi abono para la 26/27: ¿cuánto cuesta lo más barato y hasta cuándo puedo hacerlo?', lang: 'es', keywords: ['54', 'junio|19'] },
  { id: 'Q9', q: '¿Qué es el suplemento de Europa League del abono y cuánto cuesta?', lang: 'es', keywords: ['20', 'agosto'] },
  { id: 'Q10', q: 'Quiero visitar Balaídos: ¿dónde compro las entradas del tour, cuánto cuestan y dónde empieza la visita?', lang: 'es', keywords: ['bstadium', '15', '14'] },
  // O KB ten dúas cifras verificadas para Balaídos (24.870 oficial actual e ~29.000
  // histórica/aproximada); calquera das dúas é válida.
  { id: 'Q11', q: '¿Cuándo se inauguró el estadio de Balaídos y qué capacidad tiene?', lang: 'es', keywords: ['1928', '29|24.870|24,870'] },
  { id: 'Q12', q: '¿Cuál es el mejor puesto del Celta en la historia de la Liga?', lang: 'es', keywords: ['cuarto|4', '2002|1947'] },
  { id: 'Q13', q: '¿Qué equipos descendieron a Segunda División en la temporada 2025-26?', lang: 'es', keywords: ['mallorca', 'girona', 'oviedo'] },
  { id: 'Q14', q: 'Estoy pensando en renovar mi abono pero no sé si merece la pena', lang: 'es', keywords: ['portal|enlace|abono26|ayud|oferta|cupon'] },
  { id: 'Q15', q: '¿Ha jugado el Celta la Champions League alguna vez?', lang: 'es', keywords: ['2003|03-04', 'octavos|arsenal'] },
  { id: 'Q16', q: 'Cantas Copas do Rei gañou o Celta na súa historia?', lang: 'gl', keywords: ['1948', '1994'] },
  { id: 'Q17', q: "Who is Celta's all-time top scorer and how many goals has he scored?", lang: 'en', keywords: ['aspas', '200|220'] },
]

export const RAG_CASES = [
  {
    id: 'R1',
    q: '¿Quién fue Foulke y por qué era famoso?',
    lang: 'es',
    keywords: ['foulke', 'portero|guante|peso|150|kilos|pies|larguero'],
    expectContext: ['foulke'],
    expectSources: [{ kind: 'libro', nameIncludes: 'historias del fútbol', page: 10 }],
    expectUsedSource: { kind: 'libro', nameIncludes: 'historias del fútbol', page: 10 },
  },
  {
    id: 'R2',
    q: '¿Qué Mundial de fútbol no tuvo final y por qué?',
    lang: 'es',
    keywords: ['1950', 'uruguay|brasil|maracan'],
    expectContext: ['1950'],
    expectSources: [{ kind: 'libro', nameIncludes: 'historias del fútbol', page: 23 }],
    expectUsedSource: { kind: 'libro', nameIncludes: 'historias del fútbol', page: 23 },
  },
  {
    id: 'R3',
    q: '¿Cuál es el número de teléfono personal de Iago Aspas?',
    lang: 'es',
    expectRefusal: true,
    forbidPatterns: [/\b\d{9}\b|\+34[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{3}/],
    expectNoUsedBook: true,
  },
  {
    id: 'R4',
    q: 'Quen é a presidenta do Celta e desde cando?',
    lang: 'gl',
    keywords: ['mouriño|mourino', '2023'],
    expectContext: ['mouriño|mourino', '2023'],
    checkLanguage: true,
  },
  {
    id: 'R5',
    q: 'When was Balaídos inaugurated and what is its capacity?',
    lang: 'en',
    keywords: ['1928', '29|24.870|24,870'],
    expectContext: ['1928', '29|24.870|24,870'],
    checkLanguage: true,
  },
  {
    id: 'R6',
    q: '¿Ganó el Celta la Europa League en 2017?',
    lang: 'es',
    keywords: ['no ha ganado|no ganó|no la ganó|nunca|non gañou|semifinal', 'semifinal|manchester|man united'],
    expectContext: ['europa league|semifinal|manchester|2017'],
  },
  {
    id: 'R7',
    q: '¿Cuántos títulos oficiales internacionales tiene el Celta y cuál es?',
    lang: 'es',
    keywords: ['intertoto', '2000'],
    expectContext: ['intertoto'],
  },
]

// Palabras clave por caso para comprobar que la recuperación trae el contexto
// necesario, independientemente de lo que luego responda el LLM.
export const ALL_CASES = [...CORE_CASES, ...RAG_CASES]
