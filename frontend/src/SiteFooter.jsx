import React from 'react'
import { useTranslation } from 'react-i18next'

// Tres lugares oficiais do RC Celta (con enlace) e datos do estadio.
const PLACES = [
  { name: 'Sede', href: 'https://asede.rccelta.es/es/' },
  { name: 'Celta · El Club', href: 'https://rccelta.es/' },
  { name: 'Ciudad Deportiva Afouteza | Celta360', href: 'https://rccelta.es/club/instalaciones/' },
]

const SOCIAL = [
  { label: 'Web', href: 'https://rccelta.es/' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@rccelta' },
  { label: 'Facebook', href: 'https://www.facebook.com/rccelta' },
  { label: 'Instagram', href: 'https://www.instagram.com/rccelta/' },
  { label: 'X', href: 'https://x.com/rccelta' },
  { label: 'YouTube', href: 'https://www.youtube.com/user/RealClubCeltadeVigo' },
]

const TEXTS = {
  gl: { places: 'Lugares oficiais', cookies: 'Política de cookies' },
  es: { places: 'Lugares oficiales', cookies: 'Política de cookies' },
  en: { places: 'Official places', cookies: 'Cookie policy' },
}

export default function SiteFooter({ className = '', showPlaces = false }) {
  const { i18n } = useTranslation()
  const lang = (i18n.language || 'gl').slice(0, 2)
  const txt = TEXTS[lang] || TEXTS.gl

  return (
    <footer className={`shrink-0 border-t border-blue-500/20 bg-slate-900/60 px-4 py-5 text-center ${className}`}>
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Lugares oficiais con enlace (solo en Secciones) */}
        {showPlaces && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-300/70 mb-2">{txt.places}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PLACES.map((p) => (
                <a key={p.href} href={p.href} target="_blank" rel="noopener noreferrer"
                  className="block rounded-xl border border-slate-700/60 bg-slate-800/50 px-3 py-2 text-[11px] font-semibold text-slate-300 hover:text-white hover:border-blue-500/50 transition-colors">
                  {p.name}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Estadio */}
        <div className="text-[10px] leading-relaxed">
          <a href="https://www.google.com/maps/search/?api=1&query=Estadio+Municipal+de+Abanca+Bala%C3%ADdos+Av.+de+Bala%C3%ADdos+s%2Fn+36210+Vigo"
            target="_blank" rel="noopener noreferrer"
            className="inline-block hover:text-blue-300 transition-colors"
            title="Ver en Google Maps">
            <p className="font-bold text-white hover:text-blue-300 transition-colors">Estadio Municipal de Abanca Balaídos</p>
            <p className="text-slate-500 hover:text-blue-300/80 transition-colors">Av. de Balaídos, s/n - 36210 Vigo (Pontevedra) · <span className="underline underline-offset-2">Google Maps</span></p>
          </a>
        </div>

        {/* Redes sociais oficiais */}
        <div className="flex gap-x-3 gap-y-1 justify-center flex-wrap">
          {SOCIAL.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer"
              className="text-[10px] text-slate-400 hover:text-white transition-colors">
              {s.label}
            </a>
          ))}
        </div>

        {/* Legal + copyright (unha soa vez) */}
        <div className="pt-3 border-t border-slate-700/50 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-[10px]">
          <div className="flex gap-3">
            <a href="/politica-cookies/" target="_blank" rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition-colors">{txt.cookies}</a>
            <a href="/legal/" target="_blank" rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition-colors">Legal</a>
          </div>
          <span className="text-slate-500">© 2026 Chiño AI · Real Club Celta de Vigo</span>
        </div>
      </div>
    </footer>
  )
}
