# LuzClara IA

Analizador de recibos de luz y agua para el Perú. Subes la foto del recibo, dices qué tipo de lugar es y la app te muestra qué aparato se lleva tu plata, cómo se compara con tus meses anteriores y tres acciones concretas para pagar menos.

Al entrar creas tu cuenta en la misma pantalla (nombre, correo y contraseña) o pruebas sin cuenta. La cuenta vive solo en el navegador: no hay servidor ni base de datos. La contraseña se guarda como huella PBKDF2 con sal, nunca en texto, y cada análisis queda en «Tus recibos» para volver a abrirlo. En modo incógnito la cuenta se borra al cerrar la ventana.

## Cómo funciona

```
Foto del recibo ──► /api/extract ──► Claude (visión, JSON estricto)
                                        │
                     datos editables ◄──┘  consumo, total, precio, tarifa, FOSE, historial
                            │
Tipo de lugar ──► /api/suggest ──► Claude ──► lista de aparatos (editable)
Nombre aparato ─► /api/watts ───► Claude ──► potencia estimada
                            │
                 src/lib/calc.js  (todo el cálculo en código)
                 kWh teórico = W × h/día × días / 1000
                 ajuste proporcional a lo facturado
                 soles por aparato + cargos fijos e impuestos
                 variación vs. promedio y semáforo
                 top 3 de ahorro en soles
                            │
                            ▼
              /api/diagnose ──► Claude ──► solo redacta el texto
```

La IA lee y redacta. Las cifras de dinero las calcula el código, así no hay números inventados. Si la foto es ilegible, la IA devuelve `legible: false` y la app pide otra foto en vez de adivinar.

Si la IA no responde (sin API key, sin internet, límite de uso), la app sigue funcionando: los recibos de ejemplo no necesitan la IA, la sugerencia de aparatos usa una lista base por palabras clave y el diagnóstico se arma en código con las mismas cifras.

## Stack

- React 19 + Vite, Tailwind CSS 4, Recharts, Lucide
- Funciones serverless de Vercel en `/api` con el SDK oficial `@anthropic-ai/sdk`
- Modelo por defecto: `claude-opus-5-5` (configurable con `CLAUDE_MODEL`)
- Salidas estructuradas (`output_config.format` con JSON Schema) para que cada respuesta sea JSON válido
- Respaldo de servidor (`fallbacks: "default"`) por si el modelo declina una solicitud

## Ponerlo en marcha en tu computadora

Necesitas Node 20 o superior.

```bash
npm install
cp .env.example .env      # y pega tu API key en ANTHROPIC_API_KEY
npm run dev               # abre http://localhost:5173
```

`npm run dev` ya sirve las funciones de `/api` en local, no necesitas la CLI de Vercel.

La API key se crea en https://platform.claude.com, sección API keys.

### Usar una pasarela (por ejemplo, la del docente)

Si te dieron una pasarela compatible con la API de Anthropic, pon en `.env`:

```bash
ANTHROPIC_API_KEY=la-key-que-te-dieron
LUZCLARA_ANTHROPIC_BASE_URL=https://direccion-de-la-pasarela
LUZCLARA_TIEMPO_LIMITE_MS=55000
```

Con una pasarela, LuzClara entra en modo compatible: además de las salidas estructuradas, escribe el esquema JSON en el prompt y valida la respuesta en código, porque algunas pasarelas ignoran `output_config`. Con `LUZCLARA_MOCK_AI=true` la app no llama a la IA y usa solo sus respaldos.

## Publicarlo en Vercel

1. Sube esta carpeta a un repositorio de GitHub (el `.gitignore` ya excluye `.env`).
2. En https://vercel.com, **Add New > Project** e importa el repositorio. Vercel detecta Vite solo.
3. En **Settings > Environment Variables** agrega `ANTHROPIC_API_KEY` (y si quieres `CLAUDE_MODEL`, `LUZCLARA_ANTHROPIC_BASE_URL` y `LUZCLARA_TIEMPO_LIMITE_MS`).
4. **Deploy**. La URL pública funciona en celular y computadora, también en incógnito.

La key solo vive en el servidor. El navegador nunca la ve.

`vercel.json` sube el tiempo máximo de las funciones a 120 s, porque leer una foto con el modelo más capaz puede tardar entre 10 y 30 s, y más si pasa por una pasarela. Si quieres respuestas más rápidas para la demo, cambia `CLAUDE_MODEL` a `claude-sonnet-5-5` o `claude-haiku-5-5` (más baratos, algo menos precisos con fotos difíciles).

## Publicarlo en Netlify

`netlify.toml` ya le dice a Netlify que construya con `npm run build` y publique `dist`. Si Netlify sirve `/src/main.jsx` y la página sale en blanco, es porque publicó la carpeta del proyecto sin construirla.

1. Sube el proyecto a GitHub (sin `.env`) e impórtalo en Netlify con **Add new project > Import an existing project**. Netlify lee `netlify.toml` solo. No arrastres la carpeta a Netlify Drop: así no se construye ni se publican las funciones.
2. En **Project configuration > Environment variables** agrega `ANTHROPIC_API_KEY` y `LUZCLARA_ANTHROPIC_BASE_URL`, con el alcance **Functions** marcado (también vale para Edge Functions).
3. Vuelve a desplegar (**Deploys > Trigger deploy**). Las variables solo se aplican en un despliegue nuevo.

En Netlify, las rutas `/api/...` las atiende una Edge Function (`netlify/edge-functions/api.js`) con la misma lógica que Vercel (`api/_lib/nucleo.js`). Una función normal de Netlify se corta a los ~30 s aunque responda en streaming, y la IA a veces tarda más. La Edge Function responde al instante, envía espacios mientras la IA trabaja y el JSON al final.

## Guion para el DemoDay

1. **Inicio y carga.** Crea una cuenta en la portada (o pulsa «Probar sin cuenta») y pulsa «Luz de taller con pico». El medidor de la portada gira hasta 412 kWh y aparecen los datos editables. Pulsa «Seguir con mis aparatos». Cambia un número para mostrar que se puede corregir.
2. **Mis aparatos.** Escribe otro lugar («Barbería») y pulsa «Sugerir aparatos con IA». Añade «Luces navideñas» y usa el botón del medidor para estimar los watts. Baja los días al mes de la máquina de soldar con [-].
3. **Resultados.** Pulsa «Analizar mi recibo»: total, consumo y +35 % en rojo, alerta de posible fuga, desglose en soles con los cargos fijos aparte, semáforo mes a mes y el top 3 de ahorro.

Luego, si hay tiempo, sube una foto real tomada con el celular.

## Estructura

```
api/
  _lib/claude.js     cliente de Claude, errores en español, envoltura de las funciones
  _lib/prompts.js    los 4 prompts y sus esquemas JSON
  extract.js         lectura del recibo (visión)
  suggest.js         sugerir aparatos según el lugar
  watts.js           estimar potencia de un aparato
  diagnose.js        redactar diagnóstico y top 3
src/
  lib/calc.js        todo el cálculo (prorrateo, soles, variación, ahorro)
  lib/samples.js     3 recibos de ejemplo y listas de respaldo
  lib/image.js       reduce la foto en el navegador antes de enviarla
  lib/cuenta.js      cuentas locales y recibos guardados (localStorage)
  components/        las 3 pantallas, el medidor y los gráficos
netlify/edge-functions/api.js  las mismas 4 funciones para Netlify
api/_lib/nucleo.js   tareas, validación y JSON, compartidos por Vercel y Netlify
docs/PROMPTS.md      explicación de cada prompt
```

## Privacidad

- El prompt de lectura ordena ignorar nombre, DNI, dirección, número de suministro, códigos y QR, y el esquema JSON no tiene ningún campo donde ponerlos.
- La foto se reduce en el navegador, viaja a la función, se envía a Claude y se descarta. LuzClara no la guarda en disco ni en base de datos y no hay cuentas de usuario.
- Anthropic procesa la imagen según su política de datos de la API. Si usas una pasarela, la imagen también pasa por ese servidor. Si necesitas garantías formales para un uso real, revisa esa política.

## Limitaciones

El desglose por aparato es una estimación orientativa basada en potencias promedio y en las horas que indica el usuario. No reemplaza un medidor físico ni a un electricista o gasfitero certificado. Los recibos de ejemplo son datos ilustrativos construidos para la demo, no recibos reales.
