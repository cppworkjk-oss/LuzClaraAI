# LuzClara IA, reglas del proyecto

- Textos en español del Perú, de "tú", sin emojis ni signos de exclamación en la interfaz.
- Ninguna cifra de dinero sale de la IA. Todo cálculo vive en `src/lib/calc.js`; la IA solo lee el recibo y redacta.
- Los prompts y esquemas están en `api/_lib/prompts.js`. Toda llamada a Claude pasa por `askClaudeJSON` en `api/_lib/claude.js` (salidas estructuradas, respaldo de servidor, errores en español).
- La API key solo existe en el servidor (`ANTHROPIC_API_KEY`). Nunca en `src/`.
- Si la IA falla, la app debe seguir funcionando con respaldos en código.
- Diseño: tokens de color en `src/index.css` (`@theme`). Tipografía Archivo con anchos variables. El medidor de dígitos es el único elemento llamativo; lo demás se mantiene sobrio.
- Debe verse bien en 360 px de ancho y en escritorio.
