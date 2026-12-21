# 🎬 DEMO 22-DIC · 10:30h · Guion blindado

> Regla de oro: **solo se pregunta lo que está en esta lista**. Nada improvisado en directo.
> Base: pruebas reales del 19-dic contra producción (con el prompt de la app).

---

## ✅ Preguntas SEGURAS (usar estas)

| # | Pregunta (teclear tal cual) | Respuesta esperada | Pantalla |
|---|---|---|---|
| 1 | ¿Jugó Mostovoi la final de Copa del Rey de 1994? | **No.** Llegó al Celta en 1996 | Chat |
| 2 | Quiero renovar mi abono para la 26/27: ¿cuánto cuesta lo más barato y hasta cuándo puedo hacerlo? | Desde **54€** · renovación **11-19 junio** · Portal do Celtista | Chat → cupón ABONO26 |
| 3 | Quiero visitar Balaídos: ¿dónde compro las entradas del tour, cuánto cuestan y dónde empieza la visita? | **Bstadium.es** · 15€ adulto · Área Celtista, **puertas 14-15** | Chat → cupón TOURBALAIDOS |
| 4 | ¿Quién es la presidenta del Celta y desde cuándo? | Marián Mouriño, **diciembre 2023** | Chat |
| 5 | ¿Quién es el máximo goleador histórico del Celta? | **Iago Aspas, más de 200 goles** | Chat |
| 6 | ¿Cómo va la Liga? ¿Quién es el líder? *(usar solo si se ve la página de Liga responder)* | Clasificación actual | Chat con subagente Competición |

## 🚫 NO preguntar en directo
- Cifra exacta de goles de Aspas (el modelo dubida: di "más de 200" y punto).
- Datos fuera de la lista anterior (plantilla actual, precios de entradas sueltos, noticias de hoy).
- Nada de "¿cuántos abonos hay?" ni cifras de negocio que no estén en Business View.
- Si una respuesta sale mal: **no repetir**. Decir "Chiño, corríxete con las fuentes" y pasar de pantalla.

## ⏱️ Guion 5 minutos (mapea `comercial/demo-5min.md`)

- **0:00 Gancho (30s):** "3 preguntas a nuestro agente; la segunda hunde a un chatbot genérico."
- **0:30 Pregunta trampa (60s):** #1 Mostovoi → "un genérico duda o inventa; este cita fuentes porque solo responde con hechos verificados (1.300+ y test automático de 17 preguntas)."
- **1:30 Venta real (90s):** #2 abono → cupón **ABONO26** reclamado en directo.
- **3:00 Panel directivo (60s):** pestaña **Biz** (cuenta admin): embudo ofertas → clics → cupones · temas más preguntados · CRM export CSV.
- **4:00 Fidelización (45s):** Academia (niveles, rachas) + push.
- **4:45 Cierre (15s):** "Piloto de 30 días en su web. A los 30 días decide con estos mismos números. ¿Empezamos?"

## 🛟 Plan B (si falla algo)
1. Si el chat no responde → abrir directamente Gamer, Rankings y Business (siguen funcionando sin LLM).
2. Si la red falla → vídeo/capturas de `demo_backup/` (grabadas con antelación) + build local.
3. Si Business pide login → usar la captura y explicar con el dossier.

## 📓 Resultado del ensayo (21-dic)
Probado en la app real con la cuenta admin:
- ✅ **Chat**: Mostovoi ("No, llegó en 1996"), abono (54€ + junio + botón "Renovar abono 26/27" + **tarjeta del cupón ABONO26 con Reclamar** + fuentes), tour (Bstadium/15€/puertas 14-15), presidenta (diciembre 2023), goleador, Liga (Barça líder, Celta 16º).
- ✅ **Gamer**: partida jugable con temporizador, opciones y +5 XP.
- ✅ **Ranking, Secciones y Biz** (admin): métricas reales, CRM con CSV y los 3 cupones activos.
- ⚠️ **Riesgos vistos**:
  1. Los `**asteriscos**` de markdown se ven literales en el chat (queda algo feo).
  2. Una respuesta (tour) mezcló gallego con español.
  3. Tras cada deploy, el service worker puede servir chunks viejos (Biz dio 404): **limpiar caché o usar incógnito antes de la demo**.
  4. No dar cifra exacta de goles de Aspas: el chat dice "más de 220", el Gamer 210+ y el Ranking 210.
  5. El historial del chat admin tiene mensajes de prueba: **borrar historial** o usar cuenta limpia antes de la demo.

## ✅ Checklist 10 minutos antes (10:20)
- [ ] Abrir la app y calentar el chat con 1 pregunta segura.
- [ ] Pestañas abiertas: Chat · Gamer · Rankings · Biz.
- [ ] Voz de Chiño (masculina) y de Chiña (femenina) probadas.
- [ ] Micrófono del móvil probado.
- [ ] Modo avión del banco de material / notificaciones en No molestar.
- [ ] Batería cargada + cargador + hotspot.
- [ ] Copias impresas del dossier repartidas.
