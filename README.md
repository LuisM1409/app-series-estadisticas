# Chronos Series IA

Aplicación móvil web (PWA responsiva) para análisis de series de tiempo, cálculo de promedios móviles simples y centrados, visualización interactiva y clasificación de componentes temporales.

El flujo principal de IA usa el backend desplegado en Render:

`https://app-series-estadisticas.onrender.com`

## Flujos disponibles

- **IA en la nube**: el navegador envía el enunciado al backend de Render. La API key permanece únicamente en el servidor.
- **Manual offline**: el usuario pega valores numéricos separados por comas, espacios o saltos de línea. Los cálculos, tablas, gráficas y diagnóstico heurístico se ejecutan localmente sin llamar a la IA.
- **Exportación Word (.docx)**: desde **Gráficas** se genera localmente un reporte con la tabla PMC activa, las gráficas capturadas, la clasificación coloreada por serie y un resumen interpretativo. En web descarga el archivo y en Android lo comparte mediante Capacitor.

## Arquitectura

- `src/engine/`: motor estadístico puro en TypeScript.
  - `movingAverages.ts`: PMS alineado al final y a pronóstico 1 paso, PMC impar y PMC par con un único promedio simple alineado a la fila histórica, `MAD`, `MSE` y `MAPE`.
  - `statistics.ts`: regresión OLS, ACF, periodograma, fuerza estacional/cíclica, residuales y clasificación heurística local.
  - `manualSeries.ts`: parser de entrada manual y generación determinista de etiquetas.
- `src/services/api.ts`: cliente HTTP del backend en Render, timeout de 60 segundos con `AbortController` y errores normalizados.
- `src/services/docxReport.ts`, `chartCapture.ts`, `reportDelivery.ts`: generación del reporte Word, captura PNG de las gráficas y entrega mediante descarga web o compartir de Capacitor.
- `src/components/summary/ManualEntryPanel.tsx`: formulario offline con selección de órdenes de promedios móviles.
- `server/`: proxy Express + Zod. Endpoints `GET /api/health`, `POST /api/analyze/parse` y `POST /api/analyze/classify`.

## Configuración

Copia `.env.example` a `.env` y configura el backend:

```bash
cp .env.example .env
```

Variables relevantes:

- `VITE_API_BASE_URL=https://app-series-estadisticas.onrender.com`: URL pública usada por el cliente.
- `DEEPSEEK_API_KEY`, `OPENAI_API_KEY` o `GEMINI_API_KEY`: clave privada del proveedor, solo en el servidor.

La clave de IA nunca debe usar el prefijo `VITE_` ni incluirse en código de React, PWA, Android o iOS.

## Comportamiento de red

- Las peticiones a Render tienen un límite de 60 segundos.
- Mientras el servidor gratuito despierta se muestra: **“El servidor gratuito está despertando, espera unos segundos...”**.
- Si hay timeout o falla de red, el aviso permite **Reintentar** o cambiar a **Manual offline**.
- El diagnóstico local sigue disponible aunque Render o el proveedor de IA fallen.

## Scripts

```bash
# Cliente Vite en :5173 y backend local opcional en :3001
npm run dev

# Solo backend local
npm run dev:server

# Pruebas del motor, parser manual y proxy
npm test

# Compilación de producción
npm run build
```

## Android con Capacitor

El proyecto nativo se genera en `android/` y usa `dist/` como `webDir`.

```bash
# Generar web y copiar assets/configuración a Android
npm run build
npx cap sync android

# Abrir el proyecto en Android Studio
npx cap open android
```

Si modificas código React, vuelve a ejecutar `npm run build` y `npx cap sync android` antes de compilar en Android Studio.

## Prueba rápida

1. Ejecuta `npm run dev`.
2. Abre la aplicación y verifica el badge de salud del servidor.
3. En **IA en la nube**, pega un enunciado y pulsa **Extraer datos con IA**.
4. En **Manual offline**, pega por ejemplo `142, 151, 168, 159, 176, 184`, selecciona los órdenes y pulsa **Calcular offline (sin IA)**.
5. Revisa las pestañas **Tablas** y **Gráficas**. Ambas rutas usan el mismo motor determinista.
6. En **Gráficas**, pulsa **Exportar DOCX** para generar el reporte Word con tabla PMC, gráficas y clasificación.

Comprobación directa del backend:

```bash
curl https://app-series-estadisticas.onrender.com/api/health
```

Respuesta esperada cuando el servidor y la clave están disponibles:

```json
{ok:true,aiConfigured:true,provider:deepseek,model:deepseek-chat}
```
