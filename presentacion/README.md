# Presentación Chiño AI · Pitch e infografías

Edición 24 de diciembre de 2026, actualizada tras la demo y la evaluación completa.

## Archivos

- `pitch-deck.html` — deck de 14 diapositivas (1280×720, listo para imprimir a PDF).
- `pitch-deck.pdf` — exportación PDF del deck.
- `infografia-flujo-abonado.html` / `.png` — infografía 01: flujo del abonado (administrativo, técnico y comercial), gamificación y datos de comunidad (23.000 socios, 13.000 lista de espera, +10M seguidores RRSS).
- `infografia-equipo-agentes.html` / `.png` — infografía 02: núcleo RAG compartido, router de intención, 6 agentes públicos y 6 de empresa en coordinación.
- `index.html` — galería de acceso a todos los recursos.

## Regenerar exportaciones (Windows + Chrome)

```powershell
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$base = (Get-Location).Path
$root = Join-Path $base 'presentacion'
& $chrome --headless=new --disable-gpu --no-pdf-header-footer "--print-to-pdf=$root\pitch-deck.pdf" "file:///$($root.Replace('\','/'))/pitch-deck.html"
& $chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1600,1000 "--screenshot=$root\infografia-flujo-abonado.png" "file:///$($root.Replace('\','/'))/infografia-flujo-abonado.html"
& $chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1600,1000 "--screenshot=$root\infografia-equipo-agentes.png" "file:///$($root.Replace('\','/'))/infografia-equipo-agentes.html"
```

## Datos y fuentes usados

- 23.000 socios, 13.000 en lista de espera y +10M seguidores RRSS: datos destacados para el pitch.
- 1.419 hechos verificados con embeddings en Supabase (`knowledge_facts`, comprobado el 24-dic-2026).
- Test de Experto 17/17, RAG ampliado 7/7, recuperación de contexto 6/6, tests unitarios 9/9, 24/24 respuestas con `gemini-3.5-flash-lite` y 0 errores de embeddings: `eval/eval_resultados_2026-12-23_prod.md`.
- Gamificación: 10 preguntas / 15 s (`frontend/src/ChinoGamer.jsx`), niveles Aficionado → Lenda y 25 recompensas (`frontend/src/XpBar.jsx`, `frontend/src/RewardsView.jsx`).
- Agentes: router por intención y 6 subagentes públicos + 6 de empresa (`frontend/src/agents.js`).
- Cupones permitidos: `CHINO10`, `ABONO26`, `TOURBALAIDOS`.
