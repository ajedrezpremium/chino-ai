import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import gl from './locales/gl.json'
import es from './locales/es.json'
import en from './locales/en.json'

const LANGS = ['gl', 'es', 'en']
const STORAGE_KEY = 'chino_lang'
const normalize = (lng) => {
  const code = String(lng || '').slice(0, 2).toLowerCase()
  return LANGS.includes(code) ? code : 'es'
}
const readSaved = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return normalize(saved)
  } catch {}
  return null
}

const savedLang = readSaved()

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { gl: { translation: gl }, es: { translation: es }, en: { translation: en } },
    lng: savedLang || 'es',
    fallbackLng: 'es',
    defaultNS: 'translation',
    interpolation: { escapeValue: false },
    supportedLngs: LANGS,
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    detection: {
      order: ['localStorage'],
      lookupLocalStorage: STORAGE_KEY,
      caches: ['localStorage'],
    },
  })

// Persistencia real en toda la web/chat: cada cambio de idioma se guarda en
// localStorage (chino_lang) y se refleja en <html lang>, venga de portada,
// header o perfil. Así no se vuelve a preguntar tras recargar o navegar.
const applyLangMeta = (lng) => {
  const code = normalize(lng)
  try { localStorage.setItem(STORAGE_KEY, code) } catch {}
  try { document.documentElement.lang = code } catch {}
}
applyLangMeta(savedLang || i18n.language)

i18n.on('languageChanged', (lng) => applyLangMeta(lng))

// Sincroniza el idioma entre pestañas abiertas.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return
    const code = normalize(e.newValue)
    if (code !== normalize(i18n.language)) i18n.changeLanguage(code)
  })
}

export default i18n
