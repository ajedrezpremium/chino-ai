# Créditos de imágenes · Chiño AI

## Portadas de la landing (`frontend/public/covers/`)

| Slide | Archivo base | Origen | Licencia |
|---|---|---|---|
| 1 · Aleksandr Mostovoi | `mostovoi-{960,1920,2560}.webp` | Imagen original `Mostovoi Celta.jpg` del proyecto; mejora ×4 con EDSR (OpenCV dnn_superres) y reencuadre 16:9 | Uso interno del proyecto (misma procedencia que la imagen original) |
| 2 · Iago Aspas | `aspas-{960,1920,2560}.webp` | Imagen original `Iago Aspas · MITO VIVIENTE.jpg`; mejora ×4 con EDSR y reencuadre 16:9 | Uso interno del proyecto (misma procedencia que la imagen original) |
| 3 · Eurocelta 2.000 · Asalto á UEFA | `europa-2001-{960,1920,2560}.webp` | Obra derivada de **«Balaídos desierto (17001451380)»** de **juantiagues** (Wikimedia Commons): recorte 16:9, grade nocturno y tipografía propia (Eurocelta 2.000 · Asalto á UEFA · XI) | **CC BY-SA 2.0** · <https://creativecommons.org/licenses/by-sa/2.0/> · <https://commons.wikimedia.org/wiki/File:Bala%C3%ADdos_desierto_(17001451380).jpg> |
| 4 · Ascenso a 1ª | `ascenso-{960,1920,2560}.webp` | Imagen original `Celta de Vigo · ASCENSO A 1ª.jpg`; mejora ×4 con EDSR, reencuadre 16:9 y ajuste de contraste | Uso interno del proyecto (misma procedencia que la imagen original) |
| 5 · 2025 Regreso a Europa | `europa-2025-{960,1920,2560}.webp` | Imagen original `2025 El regreso a Europa.webp`; reescalado a 2560×1440 y enfoque suave | Uso interno del proyecto (misma procedencia que la imagen original) |

La portada 3 (`europa-2001-*.webp`) es una obra derivada de la fotografía de juantiagues y se distribuye bajo la misma licencia **CC BY-SA 2.0**. El crédito también aparece incrustado en la esquina inferior izquierda de la imagen.

## Alias de compatibilidad PWA

En `frontend/public/` se mantienen además los 5 nombres antiguos (`Mostovoi Celta.jpg`, `Iago Aspas · MITO VIVIENTE.jpg`, `11deMemoria Celta.jpg`, `Celta de Vigo · ASCENSO A 1ª.jpg`, `2025 El regreso a Europa.webp`) con las versiones mejoradas a 1920×1080. Sirven para que las cachés antiguas del service worker sigan mostrando las portadas mientras se actualizan.
