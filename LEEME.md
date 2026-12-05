# Mi Progreso — Parche V1.10.3

## Objetivo

Unificar la estética minimalista de las estadísticas y mejorar la señalización visual de las rachas, conservando la lógica de hábitos, XP y Supabase de V1.10.2.

## Cambios incluidos

- Las tarjetas de racha del panel derecho usan el color configurado para cada categoría.
- El indicador de cumplimiento, la barra semanal, el estado y el historial de ocho semanas comparten el color de la categoría.
- Las categorías con una racha activa muestran un borde de acento y una llama naranja/amarilla al extremo de la barra.
- Las rachas individuales muestran una llama de color fuego; el contador usa el color de su categoría.
- Las llamas tienen una animación breve y respetan `prefers-reduced-motion`.
- El gráfico semanal conserva una línea sólida y guías discretas; el desglose por hábito usa barras sólidas del color de su categoría.
- Las barras de progreso generales pasan a un color sólido, sin degradado.
- `styles.css` comienza con una paleta documentada y comentarios que identifican qué elementos controla cada variable.

## Archivos

- `app.js`: renderizado de rachas y asignación dinámica de color de categoría al desglose de hábitos.
- `styles.css`: paleta documentada, tarjetas de constancia, llamas, gráficos y progresos planos.
- `index.html`: se incluye sin cambios respecto de V1.10.2 para mantener el paquete completo y coherente.

## Instalación

1. Conserva una copia de seguridad de los archivos actuales.
2. Descomprime el ZIP.
3. Reemplaza `app.js` y `styles.css` en el repositorio. `index.html` puede mantenerse, ya que no tuvo cambios; también se incluye como referencia de versión.
4. Conserva tu `supabase-config.js`, `auth.js`, `theme.js` y los demás archivos propios de tu instalación.
5. Publica los cambios en GitHub Pages y revisa el dashboard en tema oscuro y claro, tanto en escritorio como en móvil.

## Personalización manual de colores

En las primeras líneas de `styles.css` está la sección **VARIABLES DE TEMA Y COLORES PERSONALIZABLES**:

| Variable | Elemento que modifica |
|---|---|
| `--bg` | Fondo general de la aplicación |
| `--surface` | Tarjetas, paneles y barra lateral |
| `--surface-soft` | Fondos secundarios |
| `--surface-muted` | Pistas de barras y fondos neutros |
| `--text`, `--text-soft`, `--text-faint` | Textos principales, secundarios y tenues |
| `--border` | Bordes generales |
| `--primary`, `--primary-strong`, `--primary-soft` | Acentos globales, botones y enlaces |
| `--dash-fire-outer` | Color exterior naranja de las llamas |
| `--dash-fire-core` | Centro amarillo de las llamas |
| `--dash-fire-glow` | Resplandor tenue de las llamas |
| `--chart-grid` | Líneas guía de los gráficos |
| `--chart-line` | Color predeterminado de la serie del gráfico |

Las categorías conservan su propio color configurado en la aplicación. El CSS lo recibe como `--streak-color` y lo utiliza en la tarjeta, el borde activo, la barra, el porcentaje y el historial semanal. Para cambiar el color de una categoría concreta, edita su color desde la gestión de categorías; no es necesario modificar el CSS.

Hay dos bloques CSS adicionales comentados: **DASHBOARD — CONSTANCIA Y RACHA POR CATEGORÍA** y **LLAMA DE RACHA**. Sirven para ajustar espaciados, bordes, tamaños y animación.

Para personalizar el tema oscuro, cambia los valores de `:root[data-theme="dark"]`; los valores de `:root` controlan el tema claro.

## Base de versión y compatibilidad

Este parche se preparó sobre el ZIP V1.10.2. No agrega tablas, columnas, RPC ni migraciones SQL. No reemplaza `supabase-config.js` ni modifica la autenticación.

## Validaciones realizadas

- `node --check app.js`: correcto.
- Análisis sintáctico de `styles.css` con `tinycss2`: sin errores de nivel superior.
- Se conservaron los IDs HTML y los puntos de montaje usados por el dashboard.

La conexión real con Supabase y el resultado visual final deben comprobarse en el entorno publicado; no se simularon datos ni se ejecutó una sesión contra la base de datos del usuario.
