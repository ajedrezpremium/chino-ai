# PLAN · 10 MEJORAS PARA LA PRESENTACIÓN DEL MARTES 22 (10:30)

> Demo de Chiño AI ante Dirección General. Hoy es viernes 18; quedan 4 días.
> Base: `QA_PLAN_DEMO.md`, `comercial/demo-5min.md`, `comercial/lanzamiento.md`, `eval/eval_resultados_2026-12-15_prod.md`.
> Regla de oro: **una demo rota quema la reunión para siempre**. Si un punto P0 falla el lunes, se recorta la demo, no se arriesga.

---

## Prioridades de un vistazo

| # | Mejora | Prioridad | Fecha límite | Estado |
|---|---|---|---|---|
| 1 | Blindar el chat en directo (créditos + cadena + salud) | 🔴 P0 | Vie 18 | 🟡 smoke test 10/10 sin 402/429; falta cargar créditos |
| 2 | Cerrar los huecos de conocimiento del test de experto | 🔴 P0 | Sáb 19 | 🟡 prompt CRAVE + SQL listos; falta ejecutar en Supabase y re-eval |
| 3 | Ensayo real cronometrado (3 pasadas) | 🔴 P0 | Dom 20 / Lun 21 | ☐ |
| 4 | Plan B: demo sin depender de internet | 🔴 P0 | Lun 21 | ☐ |
| 5 | Pre-flight técnico del día (lunes y martes 8:30) | 🔴 P0 | Lun 21 / Mar 8:30 | ☐ |
| 6 | Business View con números reales y narrativa | 🟠 P1 | Sáb 19 | ☐ |
| 7 | Dossier de 1 página + QR (leave-behind) | 🟠 P1 | Dom 20 | ☐ |
| 8 | Cerrar la petición al DG (el "ask") y objeciones | 🟠 P1 | Dom 20 | ☐ |
| 9 | Flujo comercial dentro de la demo (abono → oferta → cupón) | 🟠 P1 | Dom 20 | ☐ |
| 10 | QA final 20 tests + go/no-go + congelar código | 🟡 P2 | Lun 21, 17:00 | ☐ |

---

## 🔴 P0 · Bloqueantes

### 1. Blindar el chat en directo (créditos + cadena de modelos + salud)
**Por qué:** el último eval en producción (15 dic) dio 7/17 y varios fallos fueron `HTTP 402` (sin créditos) y `429` (rate limit), no de conocimiento. Eso en directo es fatal.
**Acciones:**
- Cargar créditos OpenRouter (mínimo 10$) y verificar que `gpt-4o-mini` entra como fallback.
- Verificar la cadena multi-modelo de `/api/chat` y la salud por candidato.
- Disparar 10 preguntas seguidas del guion (Mostovoi-1994, abono, tour, líder Liga, Aspas…) sin error.
- Anotar el modelo que responde en cada una (visible en logs).
**Hecho =** 10/10 respuestas sin 402/429/502 y con fuente.

### 2. Cerrar los huecos de conocimiento del test de experto
**Por qué:** de las 17 preguntas "de experto", hay varias que fallan por dato, no por infra:
Aspas >200 goles (dijo 188) · Mouriño desde diciembre 2023 · abono desde 54€ / renovación 11-19 junio ·
suplemento Europa League 20% / pago 3-10 ago · tour en Bstadium, 15€, puertas 14-15 · Balaídos 1928 / ~29.000 ·
mejor puesto 4º (1947-48 y 2002-03) · debut de Aspas 2008.
**Acciones:** cargar/corregir los `knowledge_facts` de esos 8 puntos, re-ejecutar el test y no tocar más conocimiento después del lunes.
**Hecho =** ≥14/17 el lunes (hoy 7/17), y 0 alucinaciones: si no lo sabe, dice "no lo sé".

### 3. Ensayo real cronometrado (3 pasadas)
**Por qué:** el guion de 5 min existe (`comercial/demo-5min.md`) pero sin ensayo se cae en silencios y en pestañas equivocadas.
**Acciones:**
- Ensayar la demo completa de principio a fin, con cronómetro, preguntas exactas tecleadas y transiciones.
- Una pasada en móvil y otra en portátil.
- Dejar en el guion las 5 preguntas "seguras" verificadas (no improvisar preguntas el martes).
**Hecho =** 3 pasadas seguidas en <6 min, sin consultar notas, sin callejones sin salida.

### 4. Plan B: demo sin depender de internet
**Acciones:**
- Vídeo grabado de 3 min con todas las pantallas (chat ES/GL/EN, Gamer, Rankings, Business, Secciones, cupón).
- Capturas de cada pantalla en una carpeta ordenada.
- Build local de respaldo (`npm run preview` en `frontend/` con `.env.local`) por si falla la red.
- Hotspot del móvil cargado y segundo dispositivo preparado.
**Hecho =** poder dar la demo entera desde el plan B sin pedir disculpas.

### 5. Pre-flight técnico (lunes y martes a las 8:30)
**Acciones:**
- Deploy limpio la última vez el lunes por la tarde; **nada de deploys después**.
- Cuenta de demo con rol admin real (Business está limitado por rol) y sin historial de pruebas basura.
- Cupón de demo (CHINO10) reclamable en directo, magic link funcionando, voz masculina/femenina correcta, 3 idiomas, responsive en móvil.
- Chrome actualizado, notificaciones en No molestar, batería y cargador, HDMI/adaptador probado en la sala si es posible.
**Hecho =** checklist de `QA_PLAN_DEMO.md` firmada.

---

## 🟠 P1 · Impacto comercial

### 6. Business View con números reales y narrativa
**Acciones:** entrar con el usuario admin; preparar el embudo (ofertas mostradas → clics → cupones), temas más preguntados, segmentos CRM y export CSV. Una frase por KPI: "esto es una encuesta gratuita a su afición, 24/7".
**Hecho =** panel abierto y cargado en <10 s, con 1 mensaje claro por número.

### 7. Dossier de 1 página + QR (leave-behind)
**Acciones:** una sola hoja: problema, solución, 3 diferenciales (experto verificado · trilingüe · negocio), 3 KPIs, coste ($0-20/mes para 1.000 usuarios), piloto de 30 días y QR a la app. Imprimir 5 copias.
**Hecho =** PDF final el domingo y copias impresas el lunes.

### 8. Cerrar la petición al DG (el "ask") y objeciones
**Acciones:** decidir exactamente qué se pide el martes (piloto de 30 días, responsable de carga de conocimiento, acceso a API de ticketing, tope de presupuesto) y ensayar 3 respuestas a 3 objeciones: alucinaciones (test de experto + "no lo sé"), coste (capa gratuita con fallbacks, céntimos/conversación), datos (infra aislada por club).
**Hecho =** una frase de petición memorizada y las 3 respuestas ensayadas.

### 9. Flujo comercial dentro de la demo (abono → oferta → cupón)
**Acciones:** "quiero renovar mi abono" → guía → tarjeta de oferta → cupón reclamado en directo → mostrar el tracking (UTM) en Business. Verificar que las ofertas salen de `ofertas_celta` y que Secciones no tiene enlaces rotos.
**Hecho =** flujo completo ejecutado 3 veces sin error.

---

## 🟡 P2 · Calidad y decisión

### 10. QA final, go/no-go y congelar código
**Acciones (lunes 21, 17:00):**
- Ejecutar los 20 tests de `QA_PLAN_DEMO.md` en móvil y portátil.
- Re-ejecutar el test de experto.
- **Go/No-Go:** si chat (10/10), test experto (≥14/17), cupón, magic link y Business fallan en algún punto → recortar la demo a lo que funcione, no posponer.
- Congelar código a las 18:00 (solo hotfixes de P0).
- Repartir roles del martes: quién habla, quién maneja la app, quién tiene el plan B.

---

## 📅 Calendario hasta el martes

| Día | Mañana | Tarde |
|---|---|---|
| **Vie 18** | #1 créditos y salud del chat | #2 primero los huecos de conocimiento |
| **Sáb 19** | #2 re-test ≥14/17 | #6 Business con datos reales |
| **Dom 20** | #7 dossier + #8 ask y objeciones | #9 flujo comercial + #3 primer ensayo |
| **Lun 21** | #5 pre-flight, deploy congelado | #10 QA 20 tests, go/no-go 17:00, ensayo final |
| **Mar 22** | 8:30 pre-flight rápido · 9:45 en la sala · 10:15 calentado · **10:30 demo** | — |

## ✅ Go/No-Go del martes (resumen)
- Chat: 10/10 seguidas sin error, con fuente.
- Test de experto: ≥14/17 y 0 alucinaciones.
- Cupón + magic link + Business: funcionando.
- Plan B: vídeo y capturas listos.
- Código congelado desde el lunes 18:00.

Si algún punto P0 falla el lunes 17:00: **se recorta la demo**, se da la versión corta (chat seguro + Gamer + Business) y se deja el resto para el piloto.

---

## 📓 Registro de avance (sábado 19)

### Hecho
- **Smoke test contra producción** (5 preguntas del go/no-go): chat sano, 0 errores 402/429/502. Pero 4/5 respuestas malas sin el prompt de la app.
- **Dato de Mouriño corregido** (2025 → diciembre 2023) en 8 ficheros de conocimiento (`gen_500.py`, `gen_600_facts.py`, `combined_migration.sql`, `all_665_facts_supabase.sql`, `knowledge_facts_best.json`, `facts_para_500.*`, `QA_PLAN_DEMO.md`).
- **Bloque "DATOS OFICIAIS CRAVE"** añadido al SYSTEM_PROMPT de `chino-knowledge.js` con los 8 datos que fallaban.
- **`supabase-fix-facts-demo.sql`** creado (idempotente): corrige Mouriño, invalida los embeddings de las filas tocadas e inserta los hechos que faltan.
- **Retest imitando la app** (con las verdades CRAVE en el system): 4/5 ok (antes 1/5). Mostovoi responde "Non" pero sin "1996" (el keyword del eval es estricto).
- `npm run build` de `frontend/` compila sin errores.
- **Deploy a producción** (Vercel, 19-dic) con el prompt corregido y **eval de producción: 14/17 (82%)** (antes 7/17). Fallos: Q10 y Q16 por `HTTP 402` de `gpt-4o-mini` (sin créditos OpenRouter) y Q13 (descensos 2025-26 sin dato en la BD). Criterio P0 ≥14/17 cumplido.
- Guion de demo blindado (`DEMO_22DIC.md`), eval de producción reproducible (`eval/run-eval-prod.mjs`) y capturas de respaldo en `demo_backup/`.
- Verificado en la BD: cupones CHINO10, ABONO26 y TOURBALAIDOS activos; `ofertas_celta` con tour, museo, abonos, tienda, entradas y suplemento.

### Pendiente (requiere persona / Supabase)
- [ ] Cargar créditos OpenRouter: el modelo preferente `gpt-4o-mini` no responde; está contestando Groq.
- [ ] Ejecutar `supabase-fix-facts-demo.sql` en el SQL Editor de Supabase + backfill de embeddings.
- [ ] Redeploy del frontend con el nuevo prompt.
- [ ] Re-ejecutar el eval completo (17 preguntas) y anotar el resultado.
- [ ] Pregunta "líder de la Liga": hacerla con el subagente deportivo (el chat base sin `agentId` no inyecta la clasificación).
