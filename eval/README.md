# Evaluación automática del RAG

Pipeline de evaluación de Chiño AI contra producción. Usa exactamente el mismo
camino que la UI:

1. Recuperación híbrida real en Supabase (`frontend/src/rag-context.js`): vectorial
   con embeddings Gemini (`/api/embeddings`) + keyword + categoría.
2. Expansión de consulta GL/ES/EN (`frontend/src/rag-query.js`) y rerank local MMR.
3. `CORE_TRUTHS` + hechos recuperados + prompt de fuentes + router de subagentes.
4. Llamada a `/api/chat` y comprobación de los chips de fuente con
   `answerUsesSource` (igual que la UI).

## Comandos

```bash
# Tests unitarios deterministas (sin red ni LLM)
npm run eval:unit

# Evaluación completa contra producción
npm run eval:prod

# Un subconjunto (útil para depurar)
EVAL_ONLY=Q8,Q9,R1 npm run eval:prod
```

En Windows PowerShell:

```powershell
$env:EVAL_ONLY='Q8,Q9,R1'; npm run eval:prod
```

Salidas en `eval/`:

- `eval_resultados_<fecha>_prod.md` · informe legible
- `eval_resultados_<fecha>_prod.json` · resultados completos y respuestas

Con `EVAL_ONLY` se guardan como `*_prod_partial.*` para no pisar el informe
completo.

## Cobertura

- **Test de Experto (17)**: mismas preguntas que el test histórico. Objetivo
  `≥16/17` (`EVAL_MIN_CORE`, por defecto 16). La nota es por keywords para
  mantener la comparabilidad con el 14/17 anterior. En Q11 se aceptan las dos
  cifras verificadas de capacidad de Balaídos (24.870 actual y ~29.000
  histórica) porque el KB contiene ambas.
- **RAG ampliado (7)**: citas de libros con página (`Las 100 mejores historias
  del fútbol`, pp. 10/23), fuentes recuperadas y usadas, pregunta general de
  fútbol fuera del Celta, rechazo anti-alucinación sin inventar teléfonos,
  gallego/inglés, Europa League 2017 y palmarés internacional. Objetivo
  `≥6/7` (`EVAL_MIN_RAG`, por defecto 6) y todas las comprobaciones cuentan.
- **Unitarios (9)**: expansión de consulta GL/ES/EN, parser de citas, uso real
  de fuentes, rerank/MMR, selección de fuentes, fusión vector+keyword y
  unificación de mensajes system para el fallback de Gemini.
- **Reintentos de respuesta**: si la recuperación de contexto y fuentes fue
  correcta pero la respuesta generada falla una comprobación (variabilidad o
  corte de los modelos gratuitos), el caso se reintenta hasta 2 veces
  (`EVAL_CASE_RETRIES=2`); los reintentos quedan anotados en el informe. Los
  fallos de recuperación no se reintentan.

Los fallos de contexto recuperado se muestran aparte (`Recuperación de
contexto`) para distinguir un problema de retrieval de uno del modelo.

## Configuración

- Locales: lee `frontend/.env.local` (`VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY`) si no hay variables de entorno.
- CI: workflow `.github/workflows/eval-rag.yml` (semanal + manual). Usa
  `SUPABASE_SECRET_APY_KEY` de los secrets del repo para leer `knowledge_facts`.
- Endpoints: `PROD_URL` (por defecto
  `https://chinoaiagent.vercel.app/api/chat`), `EMBEDDINGS_URL` (se deriva de
  `PROD_URL`).
- Límites: `EVAL_MIN_CORE=16`, `EVAL_MIN_RAG=6`, `EVAL_DELAY_MS=65000`
  (65 s entre casos: como máximo una petición de ~3,5k tokens en cualquier
  ventana de 60 s, por debajo de los 8.000 tokens/min de Groq gratis; la
  suite completa tarda ~27 min), `EVAL_ATTEMPTS=4`,
  `EVAL_CASE_RETRIES=2`. El runner reintenta 429/5xx con espera para respetar
  el rate limit de `/api/chat`. En ejecuciones parciales (`EVAL_ONLY`) solo
  falla si algún caso seleccionado falla y el informe se guarda como
  `*_prod_partial.*`.
