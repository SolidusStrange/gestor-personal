-- MI PROGRESO: subtareas para las tareas personales.
-- Ejecutar una sola vez en Supabase -> SQL Editor.
-- La columna JSONB mantiene las subtareas junto a su tarea y conserva su estado.

alter table public.personal_tasks
  add column if not exists subtasks jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'personal_tasks_subtasks_array_check'
      and conrelid = 'public.personal_tasks'::regclass
  ) then
    alter table public.personal_tasks
      add constraint personal_tasks_subtasks_array_check
      check (jsonb_typeof(subtasks) = 'array');
  end if;
end;
$$;
