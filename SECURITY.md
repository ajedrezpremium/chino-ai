> **Estándar CAA-WSM v1.0 (20-12-2026).** Este proyecto sigue el modelo de seguridad web agéntica de CHESS AI AGENCY: [`../CHESS AI AGENCY/chessaiagency_security_web.md`](../CHESS AI AGENCY/chessaiagency_security_web.md). Cabeceras aplicadas el 20-12-2026 en `vercel.json` y `frontend/vercel.json`: HSTS `max-age=63072000; includeSubDomains; preload` (actualizado), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y CSP conservada. Inventario de agentes, responsables, matriz P0/P1/P2 y contactos de incidentes: enlace al estándar.

## Actualización P0 (21-12-2026) — hardening aplicado en código

- `frontend/api/chat.js`: kill switch (`CHINO_AI_DISABLED`), rate limit por IP (por minuto y por día, configurable con `CHINO_AI_RATE_PER_MIN` / `CHINO_AI_RATE_PER_DAY`), validación de origen, límite de tamaño de mensajes y tope de `max_tokens` ya existentes conservados.
- `frontend/api/embeddings.js`: kill switch (`CHINO_AI_DISABLED`) y rate limit por minuto/día.
- Runbook de rotación de secretos: `docs/SECRET_ROTATION_RUNBOOK.md`.
- **Sigue pendiente (manual/operativo):** rotar contraseña DB Supabase y `OPENROUTER_API_KEY` (historial público), actualizar Vercel env, activar 2FA y fijar límites de gasto en proveedores.

---

# 🛡️ Seguridad · Chiño AI

Auditoría rápida del 20-dic-2026 (antes de la presentación del 22). Priorizado por riesgo real.

## ✅ Lo que ya está bien
- `.env.txt` **nunca** se ha commiteado y está en `.gitignore`.
- `api/chat.js`: claves LLM solo en servidor, comprobación de `Origin`, validación de marcadores/cupones/enlaces, rate-limit básico (30 req/min/IP), límites de tamaño de mensajes.
- RLS activa en las tablas principales (`players`, `matches`, `user_profiles`, `chat_history`, `game_sessions`…).
- Las claves `VITE_*` del bundle son solo públicas (anon key) por diseño.

## 🔴 CRÍTICO · rotar ya (el repo es PÚBLICO)
El repositorio `ajedrezpremium/chino-ai` es público y en el historial de git hay secretos reales:

| Secreto | Dónde estuvo | Acción |
|---|---|---|
| Contraseña Postgres de Supabase | `run_embeddings.cjs` (commit antiguo) | **Rotar** en Supabase → Settings → Database → Reset password |
| Clave OpenRouter (`sk-...`) | `frontend/.env.example` (commit antiguo) | **Rotar** en openrouter.ai → Keys; actualizar `OPENROUTER_API_KEY` en Vercel |
| Anon key Supabase | `frontend/.env.example` | No es secreta (pública por diseño); ya sustituida por placeholder |

Limpiar el working tree **no basta**: el historial conserva los valores. La única solución es rotarlos.
Después de rotar:
1. Actualizar `OPENROUTER_API_KEY` en Vercel (Production) y redesplegar.
2. Actualizar `.env.txt` local y cualquier script que use `SUPABASE_DB_PASSWORD`.

## 🟠 ALTO
1. **Escalada de privilegios en `user_profiles`**: la política `FOR ALL USING (auth.uid() = id)` permite que un usuario cambie su propio `role` a `admin`; `api/chat.js` (`verifyEmpresa`) confía en ese rol. SQL propuesto (probar en staging):

```sql
create or replace function public.prevent_role_change() returns trigger
language plpgsql security definer as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.jwt()->>'role','') <> 'service_role' then
    new.role := old.role;
  end if;
  return new;
end $$;
drop trigger if exists trg_prevent_role_change on public.user_profiles;
create trigger trg_prevent_role_change
  before update on public.user_profiles
  for each row execute function public.prevent_role_change();
```

2. **`/api/chat` es público** (sin auth): fijar **límites de gasto** en OpenRouter, Groq y Google AI Studio; revisar el consumo tras la demo. El rate-limit en memoria se reinicia por instancia.
3. **Cuentas**: 2FA en GitHub, Vercel, Supabase y Google. Revisar scopes de los tokens de `.env.txt` y rotar los que ya no uses.
4. **Business View**: probar con una cuenta admin real; no enseñar correos/segmentos personales en la demo.

## 🟡 MEDIO (después de la demo)
- `npm audit`: 17 vulnerabilidades (2 críticas, 6 altas), casi todas del servidor de desarrollo Vite. Ejecutar `npm audit fix` y retestear tras el martes.
- No añadir claves de pago con prefijo `VITE_` (acaban en el bundle del navegador).
- Revisar políticas RLS de `promo_codes`/`ofertas_celta` (hoy lectura pública: correcto si solo son datos comerciales).
- Purgar de los scripts sueltos cualquier credencial restante (`upload_embeddings*`, `probe_*`).

## Checklist mínimo antes del martes
- [x] Rotada la clave OpenRouter + actualizada en Vercel + redeploy (21-dic)
- [ ] Rotada la contraseña de la BD de Supabase (no verificable en local: `db.<ref>.supabase.co` no resuelve, conexión directa solo-IPv6; usar el pooler)
- [ ] 2FA activo en GitHub/Vercel/Supabase
- [ ] Límites de gasto puestos en OpenRouter/Groq/Google
- [x] Trigger anti-cambio de rol aplicado en Supabase (20-dic)
- [ ] Cuenta admin de Business probada
- [ ] Saldo en OpenRouter (hoy: saldo -0,20$, sin créditos → gpt-4o-mini devuelve 402)

## Cómo activar 2FA y límites (paso a paso)
**GitHub** → Settings → Password and authentication → Enable 2FA (TOTP con authenticator; guarda los recovery codes).
**Vercel** → Account Settings → Authentication → Two-Factor Authentication → Enable.
**Supabase** → Account Preferences → Multi-factor auth → Add factor TOTP.
**OpenRouter** (límites) → openrouter.ai → Settings → Limits: poner límite de gasto por clave (hoy la API dice "sin límite") y recargar créditos.
**Groq** → console.groq.com → Settings/Billing: límite de gasto si está disponible.
**Google AI Studio** (Gemini) → aistudio.google.com → Billing/Usage limits: revisar cuota del free tier o poner presupuesto en Google Cloud.
Regla práctica: límite mensual bajo (ej. 10-20$) hasta que el piloto genere ingresos.
