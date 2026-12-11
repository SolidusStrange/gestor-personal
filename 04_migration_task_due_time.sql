-- Mi Progreso V1.10.4
-- Añade la hora opcional a las tareas sin alterar registros existentes.
-- Ejecutar una sola vez en Supabase SQL Editor.

ALTER TABLE public.personal_tasks
  ADD COLUMN IF NOT EXISTS due_time TIME WITHOUT TIME ZONE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'personal_tasks_due_time_requires_date'
      AND conrelid = 'public.personal_tasks'::regclass
  ) THEN
    ALTER TABLE public.personal_tasks
      ADD CONSTRAINT personal_tasks_due_time_requires_date
      CHECK (due_time IS NULL OR due_date IS NOT NULL);
  END IF;
END
$$;

COMMENT ON COLUMN public.personal_tasks.due_time IS
  'Hora local opcional asociada a due_date para programar la tarea en calendario.';
