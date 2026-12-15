import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { ShoppingBag, Ticket, Star, MapPin, Building2, CreditCard, ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'

// Fallback estático (histórico) si la BD canónica ofertas_celta no responde.
const sections = [
  {
    id: 'store',
    title: 'Tenda Oficial',
    icon: <ShoppingBag size={32} />,
    color: 'from-blue-600 to-blue-800',
    desc: 'Camisetas, bufandas, roupa oficial e agasallos do RC Celta',
    items: [
      { key: 'store_0', price: '85€', badge: 'NOVA' },
      { key: 'store_1', price: '75€', badge: 'NOVA' },
      { key: 'store_2', price: '25€', badge: null },
      { key: 'store_3', price: '120€', badge: null },
    ],
    link: 'https://shop.rccelta.es',
    linkLabel: 'IR Á TENDA'
  },
  {
    id: 'season',
    title: 'Plan de Abonados',
    icon: <Ticket size={32} />,
    color: 'from-yellow-500 to-amber-700',
    desc: 'Sé parte do Celta. Disfruta de Balaídos toda a tempada',
    items: [
      { key: 'season_0', priceKey: 'season_0_price', badge: null },
      { key: 'season_1', priceKey: 'season_1_price', badge: 'SOCIO' },
      { key: 'season_2', price: '900€', badge: 'AFORRO' },
      { key: 'season_3', price: '150€', badge: 'MOZO' },
    ],
    link: 'https://rccelta.es/celtismo/celtistas',
    linkLabel: 'VER PLANES'
  },
  {
    id: 'sponsors',
    title: 'Patrocinadores',
    icon: <Star size={32} />,
    color: 'from-green-600 to-green-800',
    desc: 'Empresas que fan grande o RC Celta',
    items: [
      { key: 'sponsors_0', priceKey: 'sponsors_0_price', badge: 'OFICIAL' },
      { key: 'sponsors_1', priceKey: 'sponsors_1_price', badge: 'OFICIAL' },
      { key: 'sponsors_2', priceKey: 'sponsors_2_price', badge: 'OFICIAL' },
      { key: 'sponsors_3', priceKey: 'sponsors_3_price', badge: null },
    ],
    link: 'https://rccelta.es/club/patrocinadores',
    linkLabel: 'VER TODOS'
  },
  {
    id: 'tour',
    title: 'Visita Balaídos',
    icon: <MapPin size={32} />,
    color: 'from-purple-600 to-purple-800',
    desc: 'Visita guiada ao templo celeste: vestiarios, césped, museo',
    items: [
      { key: 'tour_0', price: '12€', badge: null },
      { key: 'tour_1', price: '25€', badge: 'VIP' },
      { key: 'tour_2', price: '50€', badge: 'EXCLUSIVO' },
      { key: 'tour_3', price: '8€/pax', badge: 'GRUPO' },
    ],
    link: 'https://rccelta.es/entradas',
    linkLabel: 'RESERVAR TOUR'
  },
  {
    id: 'museum',
    title: 'Museo do Celta',
    icon: <Building2 size={32} />,
    color: 'from-red-600 to-red-800',
    desc: 'A historia viva do club. Trofeos, camisetas históricas, Mostovoi, Aspas...',
    items: [
      { key: 'museum_0', price: '8€', badge: null },
      { key: 'museum_1', price: '5€', badge: null },
      { key: 'museum_2', priceKey: 'museum_2_price', badge: 'GRATIS' },
      { key: 'museum_3', price: '15€', badge: 'GUIADA' },
    ],
    link: 'https://rccelta.es/el-club/historia',
    linkLabel: 'DESCUBRIR'
  },
  {
    id: 'membership',
    title: 'Facerte Socio',
    icon: <CreditCard size={32} />,
    color: 'from-cyan-600 to-cyan-800',
    desc: 'Únete á familia celeste. Vota, participa, sé parte do club',
    items: [
      { key: 'membership_0', price: '180€/ano', badge: 'RECOMENDADO' },
      { key: 'membership_1', price: '90€/ano', badge: null },
      { key: 'membership_2', price: '50€/ano', badge: null },
      { key: 'membership_3', price: '120€/ano', badge: 'ONLINE' },
    ],
    link: 'https://rccelta.es/celtismo/celtistas',
    linkLabel: 'FACERTE SOCIO'
  },
]

const colorMap = {
  'NOVA': 'bg-blue-600',
  'SOCIO': 'bg-yellow-600',
  'AFORRO': 'bg-green-600',
  'MOZO': 'bg-purple-600',
  'OFICIAL': 'bg-green-600',
  'VIP': 'bg-purple-600',
  'EXCLUSIVO': 'bg-red-600',
  'GRUPO': 'bg-orange-600',
  'GRATIS': 'bg-emerald-600',
  'GUIADA': 'bg-blue-600',
  'RECOMENDADO': 'bg-yellow-600',
  'ONLINE': 'bg-cyan-600',
}

// BD canónica (ofertas_celta): tipo → metadatos visuales de la sección estática equivalente
const TIPO_META = {
  tour: { id: 'tour', icon: <MapPin size={32} />, color: 'from-purple-600 to-purple-800' },
  museo: { id: 'museum', icon: <Building2 size={32} />, color: 'from-red-600 to-red-800' },
  abono: { id: 'season', icon: <Ticket size={32} />, color: 'from-yellow-500 to-amber-700' },
  tienda: { id: 'store', icon: <ShoppingBag size={32} />, color: 'from-blue-600 to-blue-800' },
  entradas: { id: 'season', icon: <CreditCard size={32} />, color: 'from-cyan-600 to-cyan-800' },
}
const TIPO_ORDER = ['tour', 'museo', 'abono', 'tienda', 'entradas']

export default function SectionsView({ supabase, onClose }) {
  const { t } = useTranslation()
  const [ofertas, setOfertas] = useState([])

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.from('ofertas_celta').select('tipo,titulo,descripcion,precio_texto,url').order('titulo', { ascending: true }).limit(20)
      .then(({ data }) => { if (alive && data?.length) setOfertas(data) })
      .catch(() => {})
    return () => { alive = false }
  }, [supabase])

  const dbGroups = TIPO_ORDER
    .map(tipo => ({ tipo, meta: TIPO_META[tipo], items: ofertas.filter(o => o.tipo === tipo) }))
    .filter(g => g.items.length)

  return (
    <div className="flex-1 overflow-y-auto z-10 pb-4">
      <div className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur-md p-4 border-b border-blue-500/20">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-xl font-black text-white">🌐 {t('sections.title')}</h2>
          {onClose && (
            <button onClick={onClose} className="p-2 bg-slate-800 rounded-lg hover:bg-slate-700">
              <ExternalLink size={16} className="text-slate-400" />
            </button>
          )}
        </div>
        <p className="text-xs text-slate-400">{t('sections.subtitle')}</p>
      </div>

      <div className="p-4 space-y-6">
        {dbGroups.length > 0 ? (
          <>
            {dbGroups.map((g, gi) => (
              <motion.div key={g.tipo} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * 0.08 }}
                className="bg-slate-800/80 border border-slate-700 rounded-2xl overflow-hidden">
                <div className={`bg-gradient-to-r ${g.meta.color} p-4 flex items-center gap-3`}>
                  <div className="text-white">{g.meta.icon}</div>
                  <div className="flex-1">
                    <h3 className="font-bold text-lg text-white">{t(`sections.${g.meta.id}_title`)}</h3>
                    <p className="text-sm text-white/80">{t(`sections.${g.meta.id}_desc`)}</p>
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  {g.items.map((o, ii) => o.url ? (
                    <a key={ii} href={o.url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 bg-slate-900/50 hover:bg-slate-700/60 rounded-xl px-4 py-3 transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{o.titulo}</p>
                        {o.descripcion && <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{o.descripcion}</p>}
                      </div>
                      <span className="text-sm font-bold text-blue-400 whitespace-nowrap flex items-center gap-1">
                        {o.precio_texto || ''} <ExternalLink size={12} className="text-slate-500" />
                      </span>
                    </a>
                  ) : (
                    <div key={ii} className="flex items-center justify-between gap-3 bg-slate-900/50 rounded-xl px-4 py-3">
                      <p className="text-sm font-bold text-white">{o.titulo}</p>
                      <span className="text-sm font-bold text-blue-400 whitespace-nowrap">{o.precio_texto || ''}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </>
        ) : sections.map((section, si) => (
          <motion.div key={section.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: si * 0.08 }}
            className="bg-slate-800/80 border border-slate-700 rounded-2xl overflow-hidden">
            <div className={`bg-gradient-to-r ${section.color} p-4 flex items-center gap-3`}>
              <div className="text-white">{section.icon}</div>
              <div className="flex-1">
                <h3 className="font-bold text-lg text-white">{t(`sections.${section.id}_title`)}</h3>
                <p className="text-sm text-white/80">{t(`sections.${section.id}_desc`)}</p>
              </div>
            </div>
            <div className="p-4 space-y-2">
              {section.items.map((item, ii) => (
                <div key={ii} className="flex items-center justify-between bg-slate-900/50 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white">{t(`sections.${item.key}`)}</span>
                    {item.badge && (
                      <span className={`text-[9px] ${colorMap[item.badge] || 'bg-blue-600'} text-white px-1.5 py-0.5 rounded-full font-bold`}>{item.badge}</span>
                    )}
                  </div>
                  <span className="text-sm font-bold text-blue-400">{item.priceKey ? t(`sections.${item.priceKey}`) : item.price}</span>
                </div>
              ))}
            </div>
            <a href={section.link} target="_blank" rel="noopener noreferrer"
              className="block text-center bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 transition-colors text-sm">
              <ExternalLink size={14} className="inline mr-2" />{t(`sections.${section.id}_link`)}
            </a>
          </motion.div>
        ))}
        <p className="text-center text-[10px] text-slate-600 pt-2 pb-20">
          {t('sections.footer')}
        </p>
      </div>
    </div>
  )
}
