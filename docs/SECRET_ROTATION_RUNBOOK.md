# Runbook — Rotación de secretos (Chiño AI) · P0

> **Estado:** CRÍTICO pendiente. Este repo fue público y su historial contiene secretos reales (ver `SECURITY.md`). Limpiar el working tree **no basta**.

## 1. Contención inmediata (antes de rotar)

- Poner `CHINO_AI_DISABLED=true` en Vercel (Production + Preview) para activar el kill switch de `frontend/api/chat.js` y `frontend/api/embeddings.js`.
- Revisar consumo/facturación en OpenRouter, Groq y Google AI Studio; fijar límites de gasto.
- Revisar logs de Supabase (Auth/DB) por accesos anómalos.

## 2. Rotar credenciales (orden)

| Secreto | Dónde rotar | Dónde actualizar |
|---|---|---|
| Contraseña Postgres de Supabase | Supabase → Settings → Database → Reset password | `.env.txt` local, scripts de ingesta/migración que usen `SUPABASE_DB_PASSWORD`/connection string. **No commitear.** |
| `OPENROUTER_API_KEY` | openrouter.ai → Keys → regenerar | Vercel env `OPENROUTER_API_KEY` (Production/Preview/Development) + `.env.txt` local. Redesplegar. |
| `GROQ_API_KEY` (si estaba expuesta) | console.groq.com | Vercel env + local |
| `GEMINI_API_KEY` (si estaba expuesta) | Google AI Studio | Vercel env + local |
| `SUPABASE_SERVICE_ROLE_KEY` (si se sospecha expuesta) | Supabase → Settings → API → regenerate | Vercel env + scripts server-side locales |
| Tokens GitHub/Vercel/Supabase personales | Cada proveedor | Gestor de contraseñas |

## 3. Desplegar y verificar

1. Actualizar variables en Vercel (todas los entornos).
2. Redesplegar.
3. Verificar que `/api/chat` responde con el nuevo key (smoke test).
4. Quitar `CHINO_AI_DISABLED` solo tras confirmar.
5. Confirmar que la clave antigua deja de funcionar.

## 4. Higiene posterior

- Mantener `.env*` fuera de git (ya está en `.gitignore`); nunca usar prefijo `VITE_` para secretos.
- Activar 2FA en GitHub, Vercel, Supabase, OpenRouter, Groq, Google.
- Revisar historial git: considerar BFG/rewrite **solo** si se coordina con todo el equipo (rompe clones/forks); la rotación es la medida efectiva.
- Añadir escaneo de secretos en CI (gitleaks).
- Registrar fecha de rotación y responsable aquí:

| Fecha | Secreto | Responsable | Verificado |
|---|---|---|---|
| _pendiente_ | DB password Supabase |  | [ ] |
| _pendiente_ | OPENROUTER_API_KEY |  | [ ] |
| _pendiente_ | (otros) |  | [ ] |
