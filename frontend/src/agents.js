// Chiño AI — Registro de subagentes especialistas + router por intención.
// Audiencias: 'publico' (socios, aficionados, potenciales) y 'empresa'
// (dirección, cuerpo técnico/jugadores, personal, voluntarios, proveedores,
// patrocinios/mecenazgo, Fundación RC Celta). Los de empresa solo se activan
// con acceso de área (adminMode) y nunca deben inventar datos internos.

const normalize = (s) =>
  (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const SUBAGENTS = [
  // ─────────── PÚBLICO ───────────
  {
    id: 'historiador', name: 'Historiador', audience: 'publico',
    keywords: ['historia', 'historia do celta', 'fundou', 'fundado', '1923', 'eurocelta', 'fusion', 'real fortuna', 'subcampeon', 'recordo', 'record', 'leyenda', 'lenda', 'trofeo', 'intertoto', 'history', 'founded', 'when was celta', 'legends', 'trophies', 'eurocelta'],
    addendum: 'Actúa como subagente HISTORIADOR del RC Celta: experto en la historia del club (1923-hoy), el EuroCelta, récords, derbis y leyendas. Responde con rigor histórico, cita la fuente cuando des un dato y distingue eras (primeros 90 vs EuroCelta 1996-2004 vs era Aspas).',
  },
  {
    id: 'competicion', name: 'Competición', audience: 'publico',
    keywords: ['liga', 'clasificacion', 'tabla', 'jornada', 'puntos', 'europa league', 'champions', 'copa del rey', 'proximo partido', 'siguiente partido', 'calendario', 'resultado', 'descenso', 'posicion', 'puesto', 'standings', 'table', 'fixtures', 'next match', 'results', 'matchday', 'laliga'],
    addendum: 'Actúa como subagente de COMPETICIÓN: experto en LaLiga, Copa y Europa del Celta (temporada actual e histórica). Usa únicamente la clasificación y los datos de temporada proporcionados; si te preguntan por el día de hoy posterior al snapshot, di la fecha del dato y remite a la clasificación en directo.',
  },
  {
    id: 'plantilla', name: 'Plantilla & Análisis', audience: 'publico',
    keywords: ['plantilla', 'alineacion', 'once', 'fichaje', 'mercado de fichajes', 'lesion', 'cantera', 'canteira', 'madroa', 'celta b', 'gran pena', 'femenino', 'as celtas', 'tactica', 'giraldez', 'entrenador', 'mercado', 'dorsal', 'capitan', 'coach', 'squad', 'lineup', 'line-up', 'injury', 'academy', 'tactics', 'women'],
    addendum: 'Actúa como subagente de PLANTILLA Y ANÁLISIS: alineaciones (actuales e históricas, [PITCHXI] solo si la piden), estilo de Giráldez, cantera de A Madroa, Celta B y equipo femenino (As Celtas). Marca tus opiniones tácticas como opinión personal, nunca como dato.',
  },
  {
    id: 'servicio', name: 'Servicio al Celtista', audience: 'publico',
    keywords: ['abono', 'abonado', 'renovar', 'renovacion', 'entrada', 'entradas', 'ticket', 'tienda horario', 'horario', 'como llegar', 'ruta', 'tour', 'visita a balaidos', 'precio', 'cuesta', 'season ticket', 'tickets', 'opening hours', 'how to get', 'stadium tour', 'prices'],
    addendum: 'Actúa como subagente de SERVICIO AL CELTISTA: abonos, entradas, horarios, cómo llegar a Balaídos, tienda y Tour. Solo des precios/fechas/enlaces que estén en tus hechos verificados; si no los tienes, dilo y ofrece el canal oficial (rccelta.es / Bstadium).',
  },
  {
    id: 'comercial', name: 'Comercial', audience: 'publico',
    keywords: ['tienda', 'camiseta', 'oferta', 'descuento', 'cupon', 'promocion', 'patrocinador', 'merchandising', 'regalo', 'rebaja', 'store', 'shirt', 'offers', 'discount', 'coupon', 'promotion', 'gift'],
    addendum: 'Actúa como subagente COMERCIAL: tienda oficial, campañas de abonados y experiencias. Usa solo cupones reales de la lista permitida (CHINO10, ABONO26, TOURBALAIDOS), máximo 1 por respuesta y solo ante intención de compra; sugiere el enlace oficial, nunca inventes ofertas.',
  },
  {
    id: 'mentor', name: 'Mentor del Desafío', audience: 'publico',
    keywords: ['trivial', 'quiz', 'juego', 'examen', 'desafio celeste', 'chino gamer', 'ponme a prueba', 'pregunta del dia', 'game', 'trivia', 'challenge', 'test me'],
    addendum: 'Actúa como subagente MENTOR DEL DESAFÍO CELESTE (el juego): reta al celtista con preguntas, explica SIEMPRE el porqué de la respuesta correcta con un dato verificable y deriva al juego para jugar de verdad.',
  },
  // ─────────── EMPRESA (requiere acceso de área) ───────────
  {
    id: 'direccion', name: 'Dirección & Negocio', audience: 'empresa',
    keywords: ['directivos', 'junta directiva', 'negocio', 'ingresos', 'estrategia', 'kpi', 'crm', 'presupuesto del club', 'resultados economicos', 'comercializacion', 'business', 'revenue', 'strategy', 'budget'],
    addendum: 'Actúa como subagente de DIRECCIÓN Y NEGOCIO del club, en modo interno: análisis de negocio, KPIs y CRM (vista Business). Nunca compartas datos personales de usuarios más allá de agregados; los datos individuales solo en la vista Business con acceso admin.',
  },
  {
    id: 'deportivo_interno', name: 'Deportivo Interno', audience: 'empresa',
    keywords: ['scouting', 'informe tecnico', 'videoanalisis', 'rendimiento', 'datos fisicos', 'scout', 'analisis del rival interno', 'periodizacion', 'performance', 'rival analysis'],
    addendum: 'Actúa como subagente DEPORTIVO INTERNO (staff técnico): scouting, análisis y rendimiento. No afirmes datos médicos ni físicos de jugadores que no estén en tus hechos; sin fuente verificada, dilo explícitamente.',
  },
  {
    id: 'personas', name: 'Personas & Voluntariado', audience: 'empresa',
    keywords: ['voluntarios', 'voluntariado', 'personal del club', 'empleados', 'rrhh', 'recursos humanos', 'formacion del personal', 'staff', 'volunteers', 'hr', 'people', 'training'],
    addendum: 'Actúa como subagente de PERSONAS Y VOLUNTARIADO: coordinación de equipo humano y voluntariado del club. Nunca des datos personales (teléfonos, direcciones, correos) de empleados no públicos.',
  },
  {
    id: 'proveedores', name: 'Proveedores', audience: 'empresa',
    keywords: ['proveedores', 'proveedor', 'compras', 'facturas', 'licita', 'concurso proyectos', 'pedidos', 'suministros', 'suppliers', 'supplier', 'purchasing', 'procurement', 'tenders', 'orders'],
    addendum: 'Actúa como subagente de PROVEEDORES: gestión y alta de proveedores del club. Sin datos comerciales sensibles verificados no des plazos ni condiciones; deriva al área de compras.',
  },
  {
    id: 'patrocinios', name: 'Patrocinios & Mecenazgo', audience: 'empresa',
    keywords: ['patrocinio corporativo', 'captacion de patrocinadores', 'patrocinadores', 'mecenazgo', 'mecenas', 'colaborador empresa', 'hospitalidad corporativa', 'naming', 'paquete patrocinio', 'sponsorship', 'sponsors', 'partners', 'hospitality', 'patronage', 'mecenado', 'hospitalidade corporativa', 'hospitalidade'],
    addendum: 'Actúa como subagente de PATROCINIOS Y MECENAZGO: captación de patrocinadores y colaboradores, programa de mecenazgo y experiencias corporativas. No inventes tarifas ni acuerdos; trabaja con el inventario comercial verificado y deriva a negociación a un humano.',
  },
  {
    id: 'fundacion', name: 'Fundación RC Celta', audience: 'empresa',
    keywords: ['fundacion celta', 'programa social', 'proyectos sociales', 'inclusion', 'escuela de futbol social', 'comunidad fundacion', 'foundation', 'social programme', 'social program', 'community'],
    addendum: 'Actúa como subagente de la FUNDACIÓN RC CELTA: programas sociales, inclusión y comunidad. Habla solo de programas verificados; si te preguntan por un programa concreto sin fuente, dilo y ofrece el canal oficial de la Fundación.',
  },
]

for (const a of SUBAGENTS) a._kw = a.keywords.map(normalize)

const scoreAgent = (a, textNorm) =>
  a._kw.reduce((acc, kw) => acc + (textNorm.includes(kw) ? (kw.length > 9 ? 2 : 1) : 0), 0)

export const DEFAULT_AGENT_ID = 'historiador'

/** Router por intención: elige el subagente más probable.
 *  Sin acceso de empresa, los subagentes internos nunca se activan:
 *  recae al mejor subagente público (fallback: Historiador). */
export function routeAgent(text, empresaAccess = false) {
  const t = normalize(text)
  const scored = SUBAGENTS
    .map(a => ({ a, s: scoreAgent(a, t) }))
    .sort((x, y) => y.s - x.s)
  const best = scored.find(x => x.s > 0 && (empresaAccess || x.a.audience === 'publico'))
  if (!best) return SUBAGENTS.find(a => a.id === DEFAULT_AGENT_ID)
  return best.a
}

export const agentById = (id) => SUBAGENTS.find(a => a.id === id) || null
