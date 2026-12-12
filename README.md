# Mi Progreso V1.9.0

Aplicación estática HTML/CSS/JavaScript conectada a Supabase Auth, PostgreSQL y Storage. Esta versión incorpora categorías compartidas entre tareas y hábitos, color personalizado por categoría y filtros analíticos.

## Personalizar la interfaz

| Qué cambiar | Dónde |
| --- | --- |
| Fondo, superficies, texto, acentos y estados de los temas claro y oscuro | [theme.css](theme.css) |
| Botones, campos, paneles, indicadores de categoría y barras de progreso | [components.css](components.css) |
| Barra lateral, ancho del contenido y distribución general | [styles.css](styles.css) |
| Tarjetas y gráficos de cada vista | [views.css](views.css), con encabezados por función |
| Estructura de las secciones y contenido generado a partir de los datos | [index.html](index.html) y [app.js](app.js) |
| Iconos opcionales de los rangos | [assets/icons/icons.js](assets/icons/icons.js) |
| Diseño específico de la pantalla de acceso | [login.css](login.css) |

Para cambiar un color de categoría, abre **Tareas → Tus categorías**. El color se guarda con la categoría y se aplica en ambos temas. En CSS, `--category-color` controla su presentación y define el tono neutral de respaldo.

## Instalar V1.9.0

1. Haz una copia de seguridad del repositorio actual.
2. Ejecuta las migraciones SQL que correspondan a la versión que ya tienes instalada. Para habilitar las subtareas nuevas, ejecuta `02_migration_task_subtasks.sql` una sola vez en Supabase → SQL Editor.
3. Reemplaza `index.html`, `app.js` y `styles.css` en la raíz del repositorio.
4. Conserva tu `supabase-config.js` real y los archivos actuales de autenticación, tema y login.
5. Haz commit y push a `main`.
6. Recarga GitHub Pages con `Ctrl + F5`.

## Qué cambia

### Categorías compartidas

Las categorías pueden utilizarse tanto en tareas como en hábitos. En el formulario de categoría puedes establecer nombre y color. Puedes editar ambos valores desde el panel “Tus categorías” en Tareas. Las categorías eliminadas se desvinculan de tareas y hábitos sin borrar registros, subtareas, XP ni historial.

### Tareas

- El formulario de tarea permite seleccionar categoría.
- Las tarjetas usan el color de la categoría.
- La complejidad se indica con símbolos: ○ Fácil, ◐ Media, ◆ Difícil y ★ Muy difícil.
- El filtro de tareas por categoría se mantiene.

### Hábitos

- El formulario de hábito permite asignar categoría.
- Las tarjetas se agrupan visualmente por categoría.
- Se puede filtrar el listado por categoría.
- El color de cada tarjeta sigue el color de su categoría.
- El icono de dificultad es independiente del color.

### Gráficos

El gráfico de Resumen permite filtrar por categoría, hábito y período de 4, 8 o 12 semanas. La pestaña Hábitos utiliza los heatmaps anuales y las rachas por hábito en lugar de mostrar un segundo gráfico de cumplimiento. Cuando se filtra una categoría (o un hábito con categoría asignada), la línea del gráfico utiliza ese color para relacionar los datos con el grupo seleccionado. “Todas las categorías” incluye todos los hábitos; “Sin categoría” permite revisar los hábitos aún no clasificados. Si se elige una categoría, el selector de hábito muestra únicamente los hábitos de esa categoría.

## Migración SQL

`02_migration_task_subtasks.sql` es la migración incremental para esta actualización. Añade una columna JSONB a `personal_tasks` y no modifica las tareas, los XP, las misiones, los logros ni el historial existentes. Las migraciones de versiones anteriores deben mantenerse aplicadas según la versión que ya tengas instalada.

Las categorías se almacenan en `public.personal_categories`, una tabla que ya existía. El color ya se guardaba en esa tabla para tareas; esta versión agrega el mismo uso a los hábitos. Los hábitos que ya existían quedan sin categoría hasta que se editen.

## Seguridad

- Se mantiene RLS de las tablas personales.
- Las categorías siguen siendo propiedad de cada usuario.
- El trigger valida en PostgreSQL la relación entre el usuario del hábito y la categoría.
- `supabase-config.js` debe contener únicamente Project URL y publishable key. Nunca publiques `sb_secret`, `service_role` ni la contraseña de PostgreSQL.

## Validación y migración

La sintaxis JavaScript, el marcado HTML, los IDs y el parser CSS se validan al preparar esta entrega. La migración SQL no se ha ejecutado contra tu base real; haz primero una copia de seguridad y ejecútala en Supabase antes de publicar la nueva versión.


## Actualización: subtareas y heatmap anual

Antes de publicar esta versión:

1. Haz una copia de seguridad de tu base de datos.
2. En Supabase → SQL Editor, ejecuta `02_migration_task_subtasks.sql` una sola vez. La migración agrega `subtasks` a `personal_tasks` con valor inicial `[]`; las tareas existentes se conservan.
3. Reemplaza `index.html`, `app.js` y `styles.css` por los archivos de esta versión.
4. Publica los cambios y recarga la aplicación con `Ctrl + F5`.

### Tareas con subtareas

- El formulario permite agregar hasta 12 subtareas, una por línea.
- Las subtareas aparecen en la tarjeta de cada tarea y se pueden marcar individualmente.
- El avance se guarda en Supabase junto con la tarea.
- Al editar una tarea, se mantiene el estado de las subtareas que conservan el mismo nombre. Las subtareas nuevas comienzan sin marcar.

### Hábitos y heatmap

- Se elimina el gráfico independiente de “Cumplimiento de hábitos” de la pestaña Hábitos.
- El heatmap por categoría muestra los últimos 365 días, distribuidos en columnas semanales y usando todo el ancho disponible.
- Se mantienen las rachas por hábito y el análisis gráfico del Resumen.
