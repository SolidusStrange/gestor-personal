# Mi Progreso — Parche V1.10.4

## Cambios

### Heatmap de hábitos
- La escala del heatmap queda fijada a nivel global y no hereda los colores de la categoría.
- Los días con menor cumplimiento se muestran en rojo y los días con cumplimiento completo en verde; los niveles intermedios conservan tonos cálidos.
- Los días sin hábitos programados se mantienen neutros y el día actual en curso usa un borde discontinuo.

### Tareas con fecha y hora
- El formulario de tareas incorpora `Hora` opcional junto a la fecha objetivo.
- Las tarjetas muestran fecha y hora y se ordenan por fecha/hora.
- Las tareas con fecha muestran el enlace **Añadir a Google Calendar**.
- El enlace abre una plantilla de Google Calendar con el título, descripción y horario de la tarea, en la zona horaria `America/Santiago`.
- Para tareas con hora se propone una duración inicial de 30 minutos. Para tareas con fecha y sin hora se propone un evento de día completo.
- Al guardar el evento en Google Calendar, revisa el apartado de notificaciones del evento o usa las notificaciones predeterminadas del calendario. Google Calendar permite configurar avisos por evento o por calendario.

**Alcance de calendario:** esta primera etapa crea un evento mediante una plantilla que el usuario debe revisar y guardar. Los cambios posteriores en Mi Progreso no actualizan automáticamente el evento de Google Calendar. Una sincronización bidireccional/automática requiere OAuth de Google Calendar y un backend seguro (por ejemplo, una Supabase Edge Function); no se deben guardar credenciales OAuth ni secretos en el JavaScript publicado.

### Gráfico por hábito cuantitativo
- Los hábitos de tipo cantidad muestran un botón **Ver evolución**.
- Al abrirlo, aparece un gráfico lineal de los últimos 14 registros.
- La serie utiliza el valor numérico guardado en `personal_habit_logs.quantity_value`.
- La línea discontinua representa la meta mínima de hábitos positivos o el límite máximo de hábitos negativos.
- El color de la serie utiliza el color de la categoría; el color de la línea de meta/límite es cálido para diferenciarlo.
- No se crea una tabla nueva ni se duplica el historial.

## Archivos incluidos
- `index.html`
- `app.js`
- `styles.css`
- `04_migration_task_due_time.sql`

## Instalación
1. Haz una copia de seguridad de los archivos actuales y de la base de datos.
2. En Supabase SQL Editor, ejecuta **una sola vez** `04_migration_task_due_time.sql`.
3. Reemplaza `index.html`, `app.js` y `styles.css` en el repositorio.
4. Conserva `supabase-config.js`, `auth.js`, `theme.js`, `login.html`, `login.css` y cualquier otro archivo específico de tu instalación.
5. Publica en GitHub Pages. El HTML actualiza las versiones de caché a `1.10.4`.
6. Comprueba crear/editar tarea con fecha y hora, abrir el enlace de Google Calendar, y registrar un hábito cuantitativo para revisar su gráfico.

## Migración SQL
La migración agrega `personal_tasks.due_time` como `TIME WITHOUT TIME ZONE` y una restricción para evitar guardar una hora sin fecha. Es incremental e idempotente; no borra ni recrea datos. No modifica RLS ni RPC.

## Compatibilidad
- No cambia las firmas de RPC existentes.
- No cambia el formato de los registros de hábitos.
- El gráfico usa `quantity_value`, ya leído por el frontend al registrar/editar hábitos.
- Los registros anteriores siguen disponibles y aparecen en la evolución si tienen cantidad.

## Validación
Se valida sintaxis JavaScript (`node --check`) y análisis sintáctico CSS. La migración SQL debe ejecutarse en la base real; la conexión con Supabase y la apertura de enlaces de Google Calendar deben probarse en el despliegue del usuario.
