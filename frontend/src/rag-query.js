// Chiño AI · Expansión de consulta para el RAG (gratis, sin LLM).
// Normaliza la pregunta y la amplía con sinónimos GL/ES/EN del dominio del club,
// para que una pregunta en inglés encuentre hechos escritos en gallego (y al revés).

export const normalizeText = (s) =>
  (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

// clave normalizada → variantes (minúsculas, sin acentos)
export const SYNONYMS = {
  // personas del club
  presidente: ['presidenta', 'directiva', 'junta', 'mouriño', 'chairman', 'board'],
  presidenta: ['presidente', 'directiva', 'junta', 'mouriño', 'chairman', 'board'],
  entrenador: ['adestrador', 'coach', 'tecnico', 'manager', 'giraldez'],
  adestrador: ['entrenador', 'coach', 'tecnico', 'manager', 'giraldez'],
  jugador: ['xogador', 'futbolista', 'player', 'plantilla'],
  xogador: ['jugador', 'futbolista', 'player', 'plantilla'],
  portero: ['porteiro', 'arquero', 'goalkeeper', 'guardameta', 'keeper'],
  porteiro: ['portero', 'arquero', 'goalkeeper', 'guardameta', 'keeper'],
  capitan: ['capitán', 'captain', 'aspas'],
  // estadio e instalaciones
  estadio: ['campo', 'balaidos', 'stadium', 'aforo', 'capacidad', 'gradas'],
  balaidos: ['estadio', 'campo', 'stadium', 'aforo'],
  aforo: ['capacidad', 'espectadores', 'asientos', 'capacity'],
  tour: ['visita', 'museo', 'museum', 'bstadium', 'entradas'],
  museo: ['tour', 'visita', 'museum'],
  // sedes e instalaciones oficiais
  sede: ['sedes', 'asede', 'afouteza', 'celta360', 'instalaciones', 'instalacions', 'oficinas', 'headquarters', 'venues', 'locations', 'address', 'direccion', 'contacto', 'contact'],
  // abonos y entradas
  abono: ['abonado', 'socio', 'carnet', 'renovar', 'renovacion', 'season ticket', 'cuota'],
  abonado: ['abono', 'socio', 'carnet', 'renovar', 'cuota'],
  entrada: ['entradas', 'ticket', 'tickets', 'taquilla', 'localidades'],
  // historia
  historia: ['historico', 'pasado', 'fundacion', 'origen', 'history', 'archive'],
  fundacion: ['fundacion', '1923', 'origen', 'creacion', 'foundation'],
  copa: ['cup', 'final', 'subcampeon', 'trophy', 'trofeo'],
  titulo: ['titulos', 'trofeo', 'trophy', 'campeon'],
  champions: ['uefa', 'europa', 'european', 'intertoto'],
  europa: ['uefa', 'champions', 'europa league', 'intertoto', 'suplemento'],
  // liga y competición
  liga: ['laliga', 'league', 'clasificacion', 'tabla', 'standings', 'puesto', 'posicion'],
  clasificacion: ['tabla', 'puesto', 'posicion', 'standings', 'ranking'],
  descenso: ['descender', 'descendido', 'relegation', 'segunda'],
  ascenso: ['ascender', 'ascendido', 'promotion', 'primera'],
  partido: ['xogo', 'juego', 'match', 'game', 'resultado', 'jornada'],
  // comercial y tienda
  tienda: ['shop', 'camiseta', 'equipacion', 'merchandising', 'store'],
  camiseta: ['equipacion', 'shirt', 'kit', 'tienda'],
  oferta: ['descuento', 'promocion', 'cupon', 'discount', 'promo'],
  cupon: ['cupones', 'descuento', 'codigo', 'coupon'],
  // goles y récords
  goleador: ['goles', 'gol', 'maximo goleador', 'scorer', 'aspas'],
  goles: ['gol', 'goleador', 'marcador', 'goals', 'scorer'],
  // cantera
  cantera: ['canteira', 'academy', 'madroa', 'filial', 'juvenil'],
  // fichajes
  fichaje: ['fichaxe', 'traspaso', 'mercado', 'signing', 'transfer'],
}

// Índice bidireccional: cualquier término del grupo (clave o variante) expande a todo el grupo.
const GROUP_INDEX = new Map()
for (const [key, variants] of Object.entries(SYNONYMS)) {
  const group = [key, ...variants]
  for (const w of group) {
    if (!GROUP_INDEX.has(w)) GROUP_INDEX.set(w, new Set())
    for (const g of group) GROUP_INDEX.get(w).add(g)
  }
}

/** Devuelve { base: palabras de la pregunta, extra: sinónimos añadidos } */
export function expandQuery(userText) {
  const base = (userText || '')
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const extra = new Set()
  for (const w of base) {
    for (const v of GROUP_INDEX.get(normalizeText(w)) || []) extra.add(v)
  }
  return { base, extra: [...extra] }
}
