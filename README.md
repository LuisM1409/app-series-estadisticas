# Chronos Series IA

Aplicación móvil web (PWA responsiva) para análisis de series de tiempo, cálculo de promedios móviles simples y centrados, visualización interactiva y clasificación de componentes temporales conectada a modelos de IA mediante un backend proxy seguro.

## Arquitectura separada

- `src/engine/`: Motor estadístico puro en TypeScript (sin dependencias de UI).
  - `movingAverages.ts`: Promedios Móviles Simples (`PMS` alineados al final y desfasados a pronóstico 1 paso, con `MAD`, `MSE`, `MAPE` y pronóstico `t+1`) y Promedios Móviles Centrados (`PMC` impar directo para `k=3, 5` y doble promedio `2×4`, `2×6` para pares `k=4, 6` con pasos intermedios auditable).
  - `statistics.ts`: Regresión lineal OLS (`R²`), función de autocorrelación (`ACF`), periodograma DFT, fuerza estacional, fuerza cíclica sobre `PMC`, variabilidad residual, detección de valores atípicos (`z-score`) y prediagnóstico cuantitativo.
  - `presets.ts`: Conjuntos de ejemplo realistas (`Monitores gamer 12m`, `Consumo eléctrico 24m`, `Índice industrial 20 trim.`, `Incidencias cloud 14d`).
- `server/`: Proxy backend seguro en Node.js + Express + Zod.
  - `ai/schemas.ts`: Validación estricta de esquemas JSON (`Zod` + `json_schema` / `responseSchema`), detección de datos insuficientes y ambigüedades.
  - `ai/provider.ts`: Adaptador unificado para Google Gemini (`GEMINI_API_KEY`), OpenAI (`OPENAI_API_KEY`), DeepSeek (`DEEPSEEK_API_KEY`) o endpoints OpenAI-compatibles (`AI_BASE_URL` + `AI_API_KEY`).
  - `routes/analyze.ts`: Endpoints `GET /api/health`, `POST /api/analyze/parse` y `POST /api/analyze/classify`.
- `src/components/`: Componentes visuales móviles con soporte oscuro/claro, `GSAP`, `Lenis` y componentes adaptados de React Bits en `src/components/react-bits/`.

## Configuración segura de API Key

1. Copia `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```
2. Configura al menos una clave en `.env` (nunca en variables `VITE_*`):
   - `GEMINI_API_KEY` (recomendado)
   - `OPENAI_API_KEY`
   - `DEEPSEEK_API_KEY`

## Scripts

```bash
# Desarrollo (inicia proxy backend en :3001 y cliente Vite móvil en :5173)
npm run dev

# Pruebas unitarias y de integración del motor y proxy
npm test

# Compilación de producción
npm run build

# Servir API + compilación de producción
NODE_ENV=production npm start
```
