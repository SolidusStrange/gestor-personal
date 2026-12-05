# Mi Progreso — Parche visual de constancia (V1.10.2)

## Archivos incluidos

Reemplaza estos tres archivos en la raíz del repositorio:

- `index.html`
- `app.js`
- `styles.css`

Conserva `supabase-config.js`, `auth.js`, `theme.js` y los demás archivos propios de tu instalación.

## Cambios

1. Paleta oscura más neutra: fondos grafito casi negros, superficies planas y acentos verdes.
2. Se eliminan degradados y sombras elevadas del dashboard oscuro; las barras de constancia usan colores sólidos.
3. Las rachas activas muestran una llama lineal verde al final del indicador de categoría y junto al contador de rachas individuales.
4. La llama tiene una animación sutil de pulso, sin destellos intensos.
5. Se respeta `prefers-reduced-motion`: cuando el sistema solicita menos movimiento, la llama queda estática.
6. Se conserva el tema claro y toda la lógica de hábitos, XP, categorías y rachas de V1.10.1.
7. No se agregan tablas, columnas ni funciones SQL; no requiere migración de Supabase.

## Instalación

1. Haz una copia de seguridad de `index.html`, `app.js` y `styles.css`.
2. Reemplaza esos tres archivos por los incluidos en este ZIP.
3. No reemplaces `supabase-config.js`.
4. Publica los cambios en la rama de GitHub Pages.
5. Recarga con `Ctrl + F5` para evitar archivos en caché.

## Validaciones realizadas

- `node --check app.js`.
- IDs del HTML revisados para detectar duplicados.
- Referencias de caché de CSS y JavaScript actualizadas a `1.10.2`.
- Comprobación de los selectores de movimiento reducido y de los indicadores de racha.

La apariencia final debe verificarse en GitHub Pages, en tema oscuro y claro, y en tamaños de escritorio y móvil.
