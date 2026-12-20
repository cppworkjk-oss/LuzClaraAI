# Prompts de LuzClara IA

Los textos completos están en `api/_lib/prompts.js`. Aquí va qué hace cada uno y por qué está escrito así.

Todas las llamadas usan salidas estructuradas: se envía un JSON Schema en `output_config.format` y Claude devuelve siempre JSON que cumple ese esquema. Así no hay que limpiar texto ni adivinar formatos.

| Función | Prompt | Esfuerzo | Para qué |
|---|---|---|---|
| `/api/extract` | `EXTRACT_SYSTEM` + imagen | medium | Leer el recibo |
| `/api/suggest` | `SUGGEST_SYSTEM` | low | Lista inicial de aparatos |
| `/api/watts` | `WATTS_SYSTEM` | low | Potencia de un aparato |
| `/api/diagnose` | `DIAGNOSE_SYSTEM` | medium | Diagnóstico y top 3 |

## 1. Lectura del recibo

- Conoce las distribuidoras y EPS del Perú para orientar la lectura.
- **Privacidad primero:** prohíbe copiar nombre, DNI, dirección, suministro, medidor, códigos y QR. El esquema no tiene campos para esos datos.
- Explica campo por campo qué buscar: cómo distinguir monofásico de trifásico, qué es consumo asignado, cómo sumar agua y alcantarillado en el precio unitario, cómo clasificar cada línea del detalle (consumo, fijo, impuesto, descuento).
- Pide leer el gráfico histórico del propio recibo y estimar la altura de las barras si no tienen número, excluyendo el mes facturado.
- **Regla anti-invención:** si no se puede leer, `legible: false` y un motivo dirigido al usuario. Un `null` es mejor que un número adivinado. Si solo algunos números son dudosos, baja `confianza`.

## 2. Sugerir aparatos

- Rol: técnico peruano que hace auditorías de consumo.
- Nombres en el español del Perú (terma, hervidor, refrigeradora) y potencias de los modelos comunes en el país.
- Reglas de realismo: la refrigeradora trabaja unas 8 h reales por el ciclo del compresor; los equipos que no se usan a diario llevan menos días al mes; los focos iguales van en una sola fila.
- Para agua, en vez de watts usa litros por hora, así la misma fórmula `(valor × horas × días) / 1000` da m³.
- Considera el clima (Puno y Juliaca: termas, duchas eléctricas, calefactores).

## 3. Estimar watts

- Entiende nombres con errores o jerga y cantidades («8 focos LED»).
- Devuelve valor, rango y una nota práctica (dónde mirar la placa).
- Si no es un aparato, devuelve 0 y lo explica.

## 4. Diagnóstico y top 3

- Recibe el análisis ya calculado en `src/lib/calc.js`, con los montos ya formateados.
- **Regla 1: no calcular ni cambiar cifras.** Las acciones de ahorro y sus montos vienen del código; la IA solo las redacta en el mismo orden.
- Contexto peruano: diciembre (luces navideñas, horno, visitas), invierno en la sierra (mayo a agosto), talleres trifásicos, agua asignada y cuándo conviene pedir medidor.
- Si la variación supera +20 %, menciona hábito nuevo o fuga a tierra y la prueba de bajar las llaves.
- Estilo: tú, claro, sin emojis, sin exclamaciones, sin relleno, sin marcas.

## Cómo se protege el prompt

El texto que escribe la persona (tipo de lugar, nombre de aparato) se limpia (sin `<` ni `>`, máximo 160 caracteres) y va dentro de etiquetas `<lugar>` o `<aparato>`, separado de las instrucciones.
