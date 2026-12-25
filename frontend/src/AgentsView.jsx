import React from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import {
  History, BarChart3, Users, Ticket, ShoppingBag, Trophy,
  Briefcase, Activity, HeartHandshake, Package, Handshake, Landmark,
  Lock, ArrowRight, ShieldCheck,
} from 'lucide-react'
import { SUBAGENTS } from './agents'

const ICONS = {
  historiador: History,
  competicion: BarChart3,
  plantilla: Users,
  servicio: Ticket,
  comercial: ShoppingBag,
  mentor: Trophy,
  direccion: Briefcase,
  deportivo_interno: Activity,
  personas: HeartHandshake,
  proveedores: Package,
  patrocinios: Handshake,
  fundacion: Landmark,
}

export default function AgentsView({ empresaAccess = false, onAsk }) {
  const { t } = useTranslation()
  const pub = SUBAGENTS.filter(a => a.audience === 'publico')
  const emp = SUBAGENTS.filter(a => a.audience === 'empresa')
  const stepsRaw = t('agents.core_steps', { returnObjects: true })
  const steps = Array.isArray(stepsRaw) ? stepsRaw : []

  const renderCard = (a, i, internal) => {
    const Icon = ICONS[a.id] || Users
    const example = t(`agents.items.${a.id}.example`, '')
    const locked = internal && !empresaAccess
    return (
      <motion.div key={a.id}
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
        className={`rounded-2xl border p-4 flex flex-col gap-2 ${
          internal
            ? 'bg-gradient-to-br from-violet-950/60 to-slate-900/80 border-violet-500/25'
            : 'bg-slate-800/80 border-slate-700'
        }`}>
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-white ${
            internal ? 'bg-gradient-to-br from-violet-500 to-violet-700' : 'bg-gradient-to-br from-blue-500 to-blue-700'
          }`}>
            <Icon size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-white text-sm leading-tight">{t(`agents.items.${a.id}.name`, a.name)}</h3>
            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{t(`agents.items.${a.id}.desc`, '')}</p>
          </div>
        </div>
        {example && (
          <p className="text-[11px] text-slate-400/90 italic border-l-2 border-blue-500/40 pl-2 leading-snug">
            “{example}”
          </p>
        )}
        <div className="mt-auto pt-1">
          {locked ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-300/90 bg-violet-500/10 border border-violet-500/25 rounded-full px-2.5 py-1">
              <Lock size={10} /> {t('agents.lock')}
            </span>
          ) : (
            <button type="button" onClick={() => onAsk?.(example)}
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-3 py-1.5 rounded-full text-white transition-colors ${
                internal ? 'bg-violet-600 hover:bg-violet-500' : 'bg-blue-600 hover:bg-blue-500'
              }`}>
              {t('agents.try')} <ArrowRight size={12} />
            </button>
          )}
        </div>
      </motion.div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto z-10 pb-4">
      <div className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur-md p-4 border-b border-blue-500/20">
        <div className="flex items-center gap-2 mb-1">
          <Users size={20} className="text-blue-400" />
          <h2 className="text-xl font-black text-white">{t('agents.title')}</h2>
        </div>
        <p className="text-xs text-slate-400">{t('agents.subtitle')}</p>
      </div>

      <div className="p-4 max-w-5xl mx-auto space-y-6">
        <p className="text-sm text-slate-300 leading-relaxed">{t('agents.intro')}</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { value: SUBAGENTS.length, label: t('agents.stats.total') },
            { value: pub.length, label: t('agents.stats.public') },
            { value: emp.length, label: t('agents.stats.internal') },
            { value: 1, label: t('agents.stats.core') },
          ].map((s, i) => (
            <div key={i} className="rounded-xl bg-slate-800/70 border border-slate-700 px-3 py-2 text-center">
              <p className="text-lg font-black text-blue-300 leading-none">{s.value}</p>
              <p className="text-[10px] text-slate-400 mt-1 leading-tight">{s.label}</p>
            </div>
          ))}
        </div>

        <section>
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">{t('agents.public_title')}</h3>
            <span className="text-[10px] text-slate-400">{t('agents.public_sub')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pub.map((a, i) => renderCard(a, i, false))}
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h3 className="text-sm font-black text-violet-200 uppercase tracking-wider">{t('agents.internal_title')}</h3>
            <span className="text-[10px] text-slate-400">{t('agents.internal_sub')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {emp.map((a, i) => renderCard(a, i, true))}
          </div>
          <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">{t('agents.internal_note')}</p>
        </section>

        <section className="rounded-2xl bg-slate-800/60 border border-blue-500/20 p-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2 mb-3">
            <ShieldCheck size={16} className="text-blue-400" /> {t('agents.core_title')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {steps.map((s, i) => (
              <div key={i} className="rounded-xl bg-slate-900/60 border border-slate-700/70 px-3 py-2">
                <span className="text-[10px] font-black text-blue-400">{String(i + 1).padStart(2, '0')}</span>
                <p className="text-[11px] text-slate-300 leading-snug mt-0.5">{s}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2.5">
            <p className="text-[11px] font-black text-emerald-300">{t('agents.guardrail_title')}</p>
            <p className="text-[11px] text-slate-300 leading-snug mt-0.5">{t('agents.guardrail_desc')}</p>
          </div>
        </section>

      </div>
    </div>
  )
}
