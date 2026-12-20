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
- [ ] Rotada la contraseña de la BD de Supabase
- [ ] Rotada la clave OpenRouter + actualizada en Vercel + redeploy
- [ ] 2FA activo en GitHub/Vercel/Supabase
- [ ] Límites de gasto puestos en OpenRouter/Groq/Google
- [ ] Trigger anti-cambio de rol aplicado (o decidido posponer)
- [ ] Cuenta admin de Business probada
