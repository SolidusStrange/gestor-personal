/*
 * MI PROGRESO V1.10.4 — acentos por categoría y personalización visual documentada.
 * HTML define la estructura; este archivo gestiona estado, eventos,
 * validación, renderizado y comunicación con Supabase.
 */
(() => {
  "use strict";
  const db = window.supabaseClient;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const TASK_XP = { easy: 10, medium: 20, hard: 35, epic: 50 };
  const HABIT_XP = { easy: 5, medium: 10, hard: 15, epic: 20 };
  const DEFAULT_CATEGORY_COLOR = "#6e9d91";
  // El costo del siguiente nivel aumenta 25 XP por nivel: 100, 125, 150…
  const RANKS = [
    { level: 1, name: "Iniciado", note: "Tus primeros pasos" },
    { level: 3, name: "Aprendiz", note: "Construyes la base" },
    { level: 5, name: "Explorador", note: "Descubres tu ritmo" },
    { level: 8, name: "Constante", note: "La repetición se vuelve hábito" },
    { level: 11, name: "Disciplinado", note: "Mantienes el compromiso" },
    { level: 14, name: "Veterano", note: "Tu progreso se consolida" },
    { level: 17, name: "Élite", note: "Destacas por constancia" },
    { level: 21, name: "Maestro", note: "Dominas tu sistema" },
    { level: 26, name: "Leyenda", note: "Un recorrido excepcional" },
    { level: 31, name: "Mítico", note: "Un nivel extraordinario" }
  ];
  const ACHIEVEMENTS = [
    { id: "first_task", icon: "✓", title: "Primer paso", description: "Completa tu primera tarea.", kind: "achievement" },
    { id: "first_habit", icon: "↻", title: "Nueva rutina", description: "Registra tu primer hábito.", kind: "achievement" },
    { id: "first_mission", icon: "⚑", title: "Objetivo cumplido", description: "Completa tu primera misión semanal.", kind: "achievement" },
    { id: "mission_bronze_3", icon: "🥉", title: "Medalla de bronce", description: "Completa 3 misiones semanales consecutivas.", kind: "medal" },
    { id: "mission_silver_7", icon: "🥈", title: "Medalla de plata", description: "Completa 7 misiones semanales consecutivas.", kind: "medal" },
    { id: "mission_gold_10", icon: "🥇", title: "Medalla de oro", description: "Completa 10 misiones semanales consecutivas.", kind: "medal" },
    { id: "mission_platinum_15", icon: "🏆", title: "Medalla de platino", description: "Completa 15 misiones semanales consecutivas.", kind: "medal" },
    { id: "mission_diamond_25", icon: "💎", title: "Medalla de diamante", description: "Completa 25 misiones semanales consecutivas.", kind: "medal" },
    { id: "comeback", icon: "↗", title: "Volver al camino", description: "Completa una misión después de una semana no alcanzada.", kind: "achievement" },
    { id: "xp_1000", icon: "✧", title: "Primer millar", description: "Acumula 1.000 XP.", kind: "achievement" }
  ];
  const MISSION_MEDALS = [
    { id: "mission_bronze_3", threshold: 3, name: "Bronce", icon: "🥉" },
    { id: "mission_silver_7", threshold: 7, name: "Plata", icon: "🥈" },
    { id: "mission_gold_10", threshold: 10, name: "Oro", icon: "🥇" },
    { id: "mission_platinum_15", threshold: 15, name: "Platino", icon: "🏆" },
    { id: "mission_diamond_25", threshold: 25, name: "Diamante", icon: "💎" }
  ];
  const AVATAR_BUCKET = "mi-progreso-avatars";
  const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
  const state = { user: null, categories: [], tasks: [], projects: [], projectSteps: [], habits: [], habitSteps: [], habitLogs: [], habitLogSteps: [], xpEvents: [], missionTemplates: [], missionWeeks: [], achievements: [], weeklyReviews: [], dailyJournalEntries: [], journalSelectedDate: null, reviewWeekStart: null, avatarUrl: null, currentLoggingHabitId: null, recentlyUpdatedHabitId: null, view: "dashboard", loading: false };

  const todayISO = () => {
    const d = new Date(); const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const fmtDate = value => {
    if (!value) return "Sin fecha";
    const [y, m, d] = String(value).slice(0, 10).split("-");
    return y && m && d ? `${d}/${m}/${y}` : "Sin fecha";
  };
  const fmtDateTime = value => value ? new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "";
  const localDateFromTimestamp = value => { if (!value) return ""; const d = new Date(value); const y = d.getFullYear(); const m = String(d.getMonth()+1).padStart(2,"0"); const day = String(d.getDate()).padStart(2,"0"); return `${y}-${m}-${day}`; };
  const TASK_XP_STARS = { 1: 10, 2: 15, 3: 20, 4: 35, 5: 50 };
  const HABIT_XP_STARS = { 1: 5, 2: 7, 3: 10, 4: 15, 5: 20 };
  const LEGACY_STARS = { easy: 1, medium: 3, hard: 4, epic: 5 };
  const LEGACY_DIFFICULTY = { 1: "easy", 2: "medium", 3: "medium", 4: "hard", 5: "epic" };
  const getStars = (value, fallback = "medium") => {
    const number = Number(value);
    if (Number.isInteger(number) && number >= 1 && number <= 5) return number;
    return LEGACY_STARS[value] || LEGACY_STARS[fallback] || 3;
  };
  const legacyDifficultyForStars = stars => LEGACY_DIFFICULTY[getStars(stars)];
  const xpForTask = difficulty => TASK_XP_STARS[getStars(difficulty)] ?? TASK_XP[difficulty] ?? 20;
  const xpForHabit = difficulty => HABIT_XP_STARS[getStars(difficulty)] ?? HABIT_XP[difficulty] ?? 10;
  const toLocalISO = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const fromLocalISO = value => { const [y, m, d] = String(value).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
  const currentWeekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toLocalISO(d); };
  const addDaysISO = (value, days) => { const d = fromLocalISO(value); d.setDate(d.getDate() + days); return toLocalISO(d); };
  const formatWeek = (start, end) => `${fmtDate(start)} – ${fmtDate(end)}`;
  const getCurrentMission = () => state.missionWeeks.find(item => item.week_start === currentWeekStart()) || null;
  const getActiveMissionTemplate = () => state.missionTemplates.find(item => !item.ends_on) || null;
  const missionExpectedMax = habit => habit?.frequency === "weekly" ? 1 : habit?.frequency === "weekdays" ? 5 : 7;
  const missionTitle = habitTitle => `Completar ${habitTitle}`;
  const isHabitDoneThisPeriod = habit => state.habitLogs.some(log => log.habit_id === habit.id && log.is_success !== false && (habit.frequency === "weekly" ? log.period_start === currentWeekStart() : log.completed_on === todayISO()));
  const getHabitSteps = habitId => state.habitSteps.filter(step => step.habit_id === habitId).sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
  const getTaskSubtasks = task => Array.isArray(task?.subtasks) ? task.subtasks : [];
  const getMissionEligibleHabits = () => state.habits.filter(habit => (habit.habit_type || "positive") === "positive");
  const isHabitScheduledToday = habit => habit.frequency !== "weekdays" || ![0, 6].includes(new Date().getDay());
  const setNotice = (message, kind = "success") => {
    const el = $("#notice"); if (!el) return;
    el.textContent = message; el.className = `notice ${kind}`; el.hidden = false;
    window.clearTimeout(setNotice.timer); setNotice.timer = window.setTimeout(() => { el.hidden = true; }, 4200);
  };
  const setCloud = (message, ok = true) => { $("#cloud-status-text").textContent = message; $("#cloud-status").classList.toggle("offline", !ok); };
  const showGate = (message, visible = true) => { $("#app-gate-message").textContent = message; $("#app-gate").hidden = !visible; };
  const handleError = error => {
    console.error(error);
    const text = error?.message || "Ocurrió un error inesperado.";
    setNotice(text, "error");
  };

  async function requireSession() {
    if (!db) throw new Error("No se pudo inicializar Supabase. Revisa supabase-config.js.");
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (!data.session) { location.replace("login.html"); return null; }
    state.user = data.session.user;
    return state.user;
  }

  async function loadData() {
    setCloud("Sincronizando…", true);
    const { error: syncError } = await db.rpc("sync_personal_mission_weeks", { p_local_date: todayISO() });
    if (syncError) throw syncError;
    const { error: achievementSyncError } = await db.rpc("sync_personal_achievements");
    if (achievementSyncError) throw achievementSyncError;
    const results = await Promise.all([
      db.from("personal_categories").select("*").order("sort_order").order("name"),
      db.from("personal_tasks").select("*").order("sort_order").order("created_at", { ascending: false }),
      db.from("personal_projects").select("*").order("sort_order").order("created_at", { ascending: false }),
      db.from("personal_project_steps").select("*").order("sort_order"),
      db.from("personal_habits").select("*").eq("is_active", true).order("created_at", { ascending: false }),
      db.from("personal_habit_steps").select("*").order("sort_order"),
      db.from("personal_habit_logs").select("*").order("completed_on", { ascending: false }),
      db.from("personal_habit_log_steps").select("*").order("sort_order"),
      db.from("personal_xp_events").select("*").order("created_at", { ascending: false }),
      db.from("personal_mission_templates").select("*").order("starts_on", { ascending: false }),
      db.from("personal_mission_weeks").select("*").order("week_start", { ascending: false }).limit(520),
      db.from("personal_achievements").select("*").order("unlocked_at", { ascending: true }),
      db.from("personal_weekly_reviews").select("*").order("week_start", { ascending: false }).limit(52),
      db.from("personal_daily_journal").select("*").order("entry_date", { ascending: false }).limit(120)
    ]);
    for (const result of results) if (result.error) throw result.error;
    [state.categories, state.tasks, state.projects, state.projectSteps, state.habits, state.habitSteps, state.habitLogs, state.habitLogSteps, state.xpEvents, state.missionTemplates, state.missionWeeks, state.achievements, state.weeklyReviews, state.dailyJournalEntries] = results.map(result => result.data || []);
    setCloud("Sincronizado", true);
    renderAll();
  }

  function setView(view) {
    const changed = state.view !== view;
    state.view = view;
    const titles = { dashboard: "Resumen", tasks: "Tareas", projects: "Proyectos", habits: "Hábitos", missions: "Misiones", progress: "Experiencia", review: "Diario y revisión" };
    $$(".view").forEach(section => { section.hidden = section.id !== `${view}-view`; });
    $$(".nav-item").forEach(button => {
      const active = button.dataset.view === view;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    $("#page-title").textContent = titles[view] || "Resumen";
    if (changed) window.scrollTo(0, 0);
  }

  function paintAvatar(containerSelector, imageSelector) {
    const container = $(containerSelector);
    const image = $(imageSelector);
    const fallback = container?.querySelector(".avatar-default");
    if (!container || !image || !fallback) return;
    if (state.avatarUrl) {
      if (image.src !== state.avatarUrl) image.src = state.avatarUrl;
      image.onerror = () => { image.onerror = null; refreshAvatarUrl(); };
      image.hidden = false;
      fallback.hidden = true;
      container.classList.add("has-avatar-image");
    } else {
      image.onerror = null;
      image.removeAttribute("src");
      image.hidden = true;
      fallback.hidden = false;
      container.classList.remove("has-avatar-image");
    }
  }

  function renderAvatarImage() {
    paintAvatar("#avatar", "#avatar-image");
    paintAvatar("#profile-avatar-preview", "#profile-avatar-image");
    paintAvatar("#dashboard-avatar-preview", "#dashboard-avatar-image");
  }

  async function refreshAvatarUrl() {
    const path = state.user?.user_metadata?.avatar_path;
    state.avatarUrl = null;
    if (!path) { renderAvatarImage(); return; }
    try {
      const { data, error } = await db.storage.from(AVATAR_BUCKET).createSignedUrl(path, 86400);
      if (error) throw error;
      state.avatarUrl = data?.signedUrl || null;
    } catch (error) {
      console.warn("No se pudo cargar la imagen de perfil:", error);
      const status = $("#avatar-save-status");
      if (status) status.textContent = "No se pudo cargar tu imagen. Puedes volver a subirla.";
    }
    renderAvatarImage();
  }

  function renderTopbar() {
    const date = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
    $("#today-label").textContent = date.charAt(0).toUpperCase() + date.slice(1);
    $("#avatar").title = `Imagen de perfil de ${state.user?.email || "tu cuenta"}. Pulsa para personalizar.`;
    renderAvatarImage();
  }

  function renderCategoryOptions() {
    const categoryOptions = `<option value="">Sin categoría</option>` + state.categories.map(cat => `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`).join("");
    for (const selector of ["#task-category", "#habit-category", "#project-category"]) {
      const select = $(selector);
      if (!select) continue;
      const current = select.value;
      select.innerHTML = categoryOptions;
      if (state.categories.some(cat => cat.id === current)) select.value = current;
    }
    for (const selector of ["#task-category-filter", "#habit-category-filter"]) {
      const filter = $(selector);
      if (!filter) continue;
      const selected = filter.value || "all";
      filter.innerHTML = `<option value="all">Todas las categorías</option><option value="none">Sin categoría</option>` + state.categories.map(cat => `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`).join("");
      filter.value = ["all", "none", ...state.categories.map(cat => cat.id)].includes(selected) ? selected : "all";
    }
  }

  function categoryStyle(category) {
    return category?.color ? `--category-color:${escapeHtml(category.color)}` : "";
  }

  function difficultyMarkup(value, xp) {
    const stars = getStars(value);
    const filled = "★".repeat(stars);
    const empty = "☆".repeat(5 - stars);
    return `<span class="quest-ribbon quest-difficulty-ribbon" title="Dificultad: ${stars} de 5 estrellas" aria-label="Dificultad ${stars} de 5 estrellas"><span class="quest-stars" aria-hidden="true"><span class="quest-stars-filled">${filled}</span><span class="quest-stars-empty">${empty}</span></span>${Number.isFinite(xp) ? `<span class="quest-ribbon-xp">${xp} XP</span>` : ""}</span>`;
  }

  function categoryRibbon(category) {
    const name = category?.name || "Sin categoría";
    return `<span class="quest-ribbon quest-category-ribbon" title="Categoría: ${escapeHtml(name)}"><span class="category-dot" aria-hidden="true"></span><span class="quest-category-name">${escapeHtml(name)}</span></span>`;
  }

  function questCompletionStamp(label, detail = "") {
    return `<div class="quest-completion-stamp" role="status"><span class="quest-stamp-check" aria-hidden="true">✓</span><span><strong>${escapeHtml(label)}</strong>${detail ? `<small>${escapeHtml(detail)}</small>` : ""}</span></div>`;
  }

  function xpAtLevel(level) {
    const steps = Math.max(0, level - 1);
    return (100 * steps) + (25 * steps * (steps - 1) / 2);
  }

  function getProgression(totalXp) {
    let level = 1;
    while (totalXp >= xpAtLevel(level + 1)) level += 1;
    const currentFloor = xpAtLevel(level);
    const nextFloor = xpAtLevel(level + 1);
    const inLevel = totalXp - currentFloor;
    const needed = nextFloor - currentFloor;
    const rankIndex = RANKS.reduce((found, rank, index) => level >= rank.level ? index : found, 0);
    return { level, inLevel, needed, percent: Math.min(100, (inLevel / needed) * 100), rankIndex, rank: RANKS[rankIndex], nextRank: RANKS[rankIndex + 1] || null };
  }

  function getCategoryProgress(category) {
    const xp = state.xpEvents
      .filter(event => event.category_id === category.id)
      .reduce((sum, event) => sum + Number(event.xp_amount || 0), 0);
    return { xp: Math.max(0, xp), progression: getProgression(Math.max(0, xp)) };
  }

  function renderCategorySkillBars(selector, compact = false) {
    const host = $(selector);
    if (!host) return;
    const rows = state.categories.map(category => ({ category, ...getCategoryProgress(category) }))
      .sort((a, b) => b.xp - a.xp || a.category.name.localeCompare(b.category.name, "es"));
    if (!rows.length) {
      host.innerHTML = `<div class="empty-state compact-empty">Crea categorías como Cocina o Programación para desarrollar habilidades independientes.</div>`;
      return;
    }
    // En el resumen se muestran todas las categorías: la tarjeta crece con el contenido.
    host.innerHTML = rows.map(({ category, xp, progression }) => `
      <div class="category-skill-row" style="--skill-color:${escapeHtml(category.color || DEFAULT_CATEGORY_COLOR)}">
        <div class="category-skill-top"><span class="category-skill-name"><i aria-hidden="true"></i><strong>${escapeHtml(category.name)}</strong></span><span class="category-skill-level">Nivel ${progression.level}</span></div>
        <div class="progress-track category-skill-track" role="progressbar" aria-label="Progreso de ${escapeHtml(category.name)}" aria-valuemin="0" aria-valuemax="${progression.needed}" aria-valuenow="${progression.inLevel}"><span class="progress-fill" style="width:${progression.percent}%"></span></div>
        <div class="category-skill-meta"><span>${xp.toLocaleString("es-CL")} XP</span><span>${progression.inLevel}/${progression.needed} XP al siguiente nivel</span></div>
      </div>`).join("");
  }

  function rankIconMarkup(rank) {
    const path = window.miProgresoIcons?.ranks[rank.level];
    return path ? `<img class="rank-icon" src="${escapeHtml(path)}" alt="" width="24" height="24">` : "";
  }

  function rankBadgeMarkup(rank) {
    return `${rankIconMarkup(rank)}<span>${escapeHtml(rank.name)}</span>`;
  }

  function renderRankLadder(progression) {
    if (!$("#rank-ladder")) return;
    $("#current-rank-label").innerHTML = rankBadgeMarkup(progression.rank);
    $("#rank-ladder").innerHTML = RANKS.map((rank, index) => {
      const unlocked = progression.level >= rank.level;
      const current = index === progression.rankIndex;
      return `<div class="rank-step ${unlocked ? "is-unlocked" : "is-locked"} ${current ? "is-current" : ""}">
        <div class="rank-step-title">
          ${rankIconMarkup(rank)}
          <div class="rank-step-copy"><strong>${escapeHtml(rank.name)}</strong><small>${escapeHtml(rank.note)}</small></div>
        </div>
        <div class="rank-step-meta">
          <span>Nivel ${rank.level} · ${xpAtLevel(rank.level).toLocaleString("es-CL")} XP</span>
          <span class="rank-step-state">${current ? "Actual" : unlocked ? "Desbloqueado" : "Bloqueado"}</span>
        </div>
      </div>`;
    }).join("");
  }

  function renderLevel() {
    const total = state.xpEvents.reduce((sum, event) => sum + Number(event.xp_amount || 0), 0);
    const progression = getProgression(total);
    const nextRankXp = progression.nextRank ? xpAtLevel(progression.nextRank.level) : null;
    const nextText = progression.nextRank
      ? `Siguiente rango: ${progression.nextRank.name} · ${nextRankXp.toLocaleString("es-CL")} XP`
      : "Has alcanzado el rango máximo.";
    const setText = (selector, value) => { const element = $(selector); if (element) element.textContent = value; };
    const setWidth = (selector, value) => { const element = $(selector); if (element) element.style.width = `${value}%`; };
    setText("#level-value", progression.level);
    setText("#xp-total", `${total} XP`);
    setText("#xp-next", `${progression.inLevel} / ${progression.needed} XP para el siguiente nivel`);
    setWidth("#level-progress", progression.percent);
    setText("#level-caption", `Siguiente nivel: ${progression.needed - progression.inLevel} XP restantes.`);
    setText("#rank-next-caption", nextText);
    setText("#progress-xp-total", `${total} XP`);
    setText("#progress-level-caption", `Nivel ${progression.level} · ${progression.inLevel}/${progression.needed} XP hacia el siguiente nivel`);
    renderRankLadder(progression);
    renderCategorySkillBars("#dashboard-category-skills", true);
    return total;
  }
  // Abre una plantilla de evento de Google Calendar con la fecha/hora de la tarea.
  // Si solo hay fecha, se crea un evento de día completo. Las tareas con hora
  // parten a esa hora y reciben una duración inicial de 30 minutos, ajustable en Calendar.
  function googleCalendarTaskUrl(task) {
    if (!task?.due_date) return "";
    const params = new URLSearchParams({ action: "TEMPLATE", text: task.title || "Tarea de Mi Progreso" });
    const description = [task.description || "", "Creada desde Mi Progreso."].filter(Boolean).join("\n\n");
    if (description) params.set("details", description);

    const compactDate = value => String(value).replaceAll("-", "");
    if (task.due_time) {
      const [year, month, day] = String(task.due_date).split("-").map(Number);
      const [hour, minute] = String(task.due_time).slice(0, 5).split(":").map(Number);
      const start = new Date(year, month - 1, day, hour, minute, 0, 0);
      if (!Number.isFinite(start.getTime())) return "";
      const end = new Date(start.getTime() + 30 * 60 * 1000);
      const formatLocal = date => `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}${String(date.getMinutes()).padStart(2, "0")}00`;
      const timezone = "America/Santiago"; // zona horaria de las tareas personales
      params.set("dates", `${formatLocal(start)}/${formatLocal(end)}`);
      params.set("stz", timezone);
      params.set("etz", timezone);
    } else {
      params.set("dates", `${compactDate(task.due_date)}/${compactDate(addDaysISO(task.due_date, 1))}`);
    }
    return `https://calendar.google.com/calendar/r/eventedit?${params.toString()}`;
  }

  function taskScheduleLabel(task) {
    if (!task?.due_date) return "Sin fecha objetivo";
    return `Objetivo: ${fmtDate(task.due_date)}${task.due_time ? ` · ${String(task.due_time).slice(0, 5)}` : " · Día completo"}`;
  }

  function taskRow(task, compact = false) {
    const category = state.categories.find(cat => cat.id === task.category_id);
    const stars = getStars(task.difficulty_stars ?? task.difficulty);
    const done = Boolean(task.completed_at);
    const archived = Boolean(task.archived_at);
    const subtasks = getTaskSubtasks(task);
    const completedSubtasks = subtasks.filter(step => Boolean(step.is_completed)).length;
    const completedStamp = done ? questCompletionStamp("MISIÓN COMPLETADA", fmtDateTime(task.completed_at)) : "";
    const ribbons = `<div class="quest-ribbon-group">${difficultyMarkup(stars, xpForTask(stars))}${categoryRibbon(category)}</div>`;
    const calendarUrl = !compact && !done && !archived ? googleCalendarTaskUrl(task) : "";
    const calendarLink = calendarUrl ? `<a class="task-calendar-link" href="${escapeHtml(calendarUrl)}" target="_blank" rel="noopener noreferrer" title="Crear un evento en Google Calendar">↗ Añadir a Google Calendar</a>` : "";
    const subtasksMarkup = subtasks.length && !compact ? `<div class="task-subtasks">
      <div class="task-subtasks-heading"><strong>Subtareas</strong><span>${completedSubtasks}/${subtasks.length} completadas</span></div>
      <div class="task-subtasks-list">${subtasks.map((step, index) => `<label class="task-subtask ${step.is_completed ? "is-complete" : ""}">
        <input type="checkbox" data-action="toggle-task-step" data-step-index="${index}" ${step.is_completed ? "checked" : ""} ${archived ? "disabled" : ""} aria-label="Marcar subtarea ${escapeHtml(step.title)}">
        <span>${escapeHtml(step.title)}</span>
      </label>`).join("")}</div>
    </div>` : compact && subtasks.length ? `<div class="task-subtasks-compact">${completedSubtasks}/${subtasks.length} subtareas completadas</div>` : "";
    return `<article class="task-row category-themed ${done ? "is-complete" : ""} ${archived ? "is-archived" : ""}" style="${categoryStyle(category)}" data-task-id="${task.id}">
      <label class="check-wrap"><input type="checkbox" data-action="toggle-task" ${done ? "checked" : ""} ${archived ? "disabled" : ""} aria-label="Completar misión ${escapeHtml(task.title)}"><span class="custom-check"></span></label>
      <div class="task-main">
        <div class="task-title"><span>${escapeHtml(task.title)}</span></div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
        ${completedStamp}
        <div class="task-meta"><span>${taskScheduleLabel(task)}</span>${calendarLink}${archived ? `<span class="muted">Archivada ${fmtDateTime(task.archived_at)}</span>` : ""}</div>
        ${ribbons}
        ${subtasksMarkup}
      </div>
      ${compact ? "" : `<div class="task-actions"><button class="icon-button" data-action="edit-task" title="Editar misión" aria-label="Editar misión">✎</button>${archived ? `<button class="icon-button" data-action="restore-task" title="Restaurar">↶</button>` : `<button class="icon-button" data-action="archive-task" title="Archivar">▣</button>`}<button class="icon-button danger-text" data-action="delete-task" title="Eliminar definitivamente">×</button></div>`}
    </article>`;
  }

  function formatCompletedDay(value) {
    if (!value) return "Fecha no disponible";
    const date = new Date(value);
    const formatted = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
    return formatted.charAt(0).toLocaleUpperCase("es-CL") + formatted.slice(1);
  }

  function formatXPEventDay(event) {
    const date = event.event_date ? fromLocalISO(String(event.event_date).slice(0, 10)) : new Date(event.created_at || Date.now());
    const dateLabel = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "short" }).format(date);
    const timeLabel = event.created_at ? new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit" }).format(new Date(event.created_at)) : "";
    const capitalized = dateLabel.charAt(0).toLocaleUpperCase("es-CL") + dateLabel.slice(1);
    return timeLabel ? `${capitalized} · ${timeLabel}` : capitalized;
  }

  function renderDashboard() {
    const totalXp = state.xpEvents.reduce((sum, event) => sum + Number(event.xp_amount || 0), 0);
    const taskEvents = state.xpEvents.filter(event => event.source_type === "task");
    const weekStart = currentWeekStart();
    const weekEnd = addDaysISO(weekStart, 6);
    const weeklyTaskEvents = taskEvents.filter(event => event.event_date >= weekStart && event.event_date <= weekEnd);
    const progression = getProgression(totalXp);
    const currentHabitWeek = buildHabitWeeklySeries(1)[0];
    const userLabel = state.user?.user_metadata?.full_name || state.user?.email?.split("@")[0] || "Mi perfil";
    $("#dashboard-profile-name").textContent = userLabel;
    $("#dashboard-profile-subtitle").textContent = state.user?.email || "Tu espacio personal";
    $("#dashboard-profile-rank").innerHTML = rankBadgeMarkup(progression.rank);
    $("#dashboard-profile-level").textContent = `Nivel ${progression.level}`;
    $("#dashboard-profile-xp").textContent = `${totalXp.toLocaleString("es-CL")} XP acumulados`;
    $("#dashboard-level-caption").textContent = progression.nextRank ? `Progreso hacia el nivel ${progression.level + 1}` : "Nivel máximo alcanzado";
    $("#dashboard-level-count").textContent = `${progression.inLevel} / ${progression.needed} XP`;
    $("#dashboard-level-progress").style.width = `${progression.percent}%`;
    renderCategorySkillBars("#dashboard-category-skills", true);

    $("#dashboard-stat-tasks").textContent = taskEvents.length.toLocaleString("es-CL");
    $("#dashboard-stat-tasks-note").textContent = "Completadas y registradas";
    $("#dashboard-stat-week-tasks").textContent = weeklyTaskEvents.length.toLocaleString("es-CL");
    $("#dashboard-stat-week-tasks-note").textContent = `${fmtDate(weekStart)} – ${fmtDate(weekEnd)}`;
    const habitEvents = state.xpEvents.filter(event => event.source_type === "habit" || event.source_type === "penalty");
    $("#dashboard-stat-habits").textContent = state.habitLogs.length.toLocaleString("es-CL");
    $("#dashboard-stat-habits-note").textContent = `${state.habits.length} hábitos activos · ${habitEvents.filter(event => event.source_type === "penalty").length} ajustes por límite`;
    $("#dashboard-stat-rate").textContent = currentHabitWeek?.expected ? `${currentHabitWeek.percent}%` : "—";
    $("#dashboard-stat-rate-note").textContent = currentHabitWeek?.expected ? `${currentHabitWeek.completed}/${currentHabitWeek.expected} registros programados` : "Sin datos todavía";
    $("#dashboard-stat-xp").textContent = `${totalXp.toLocaleString("es-CL")} XP`;
    $("#dashboard-stat-xp-note").textContent = `Nivel ${progression.level} · ${progression.rank.name}`;

    renderDashboardStreaks();

    const activeTasks = state.tasks.filter(task => !task.archived_at && !task.completed_at).sort((a, b) => {
      const key = task => task.due_date ? `${task.due_date}T${task.due_time || "00:00"}` : "9999-12-31T23:59";
      return key(a).localeCompare(key(b));
    });
    const todaysHabits = state.habits.filter(isHabitScheduledToday);
    $("#dashboard-task-list").innerHTML = activeTasks.slice(0, 6).map(task => taskRow(task, true)).join("") || `<div class="empty-state">No tienes tareas pendientes. Crea una para empezar.</div>`;
    $("#dashboard-habit-list").innerHTML = todaysHabits.slice(0, 6).map(habit => habitCompact(habit)).join("") || `<div class="empty-state">Todavía no has creado hábitos.</div>`;

    const recentTaskEvents = taskEvents.map(event => {
      const task = state.tasks.find(item => item.id === event.source_id);
      const sortDate = task?.completed_at || event.created_at || event.event_date;
      return { event, task, sortDate };
    }).sort((a, b) => new Date(b.sortDate) - new Date(a.sortDate)).slice(0, 6);
    $("#dashboard-recent-completions").innerHTML = recentTaskEvents.map(({ event, task }) => {
      const category = task ? state.categories.find(item => item.id === task.category_id) : null;
      const dateLabel = task?.completed_at ? formatCompletedDay(task.completed_at) : formatXPEventDay(event);
      const detail = category ? ` · ${escapeHtml(category.name)}` : "";
      const tag = task ? difficultyMarkup(task.difficulty_stars ?? task.difficulty, null) : `<strong class="history-xp">${Number(event.xp_amount || 0) >= 0 ? "+" : ""}${Number(event.xp_amount || 0)} XP</strong>`;
      return `<div class="dashboard-recent-row"><span class="dashboard-recent-check" aria-hidden="true">✓</span><div class="dashboard-recent-copy"><strong>${escapeHtml(event.title_snapshot)}</strong><small>${dateLabel}${detail}</small></div>${tag}</div>`;
    }).join("") || `<div class="empty-state">Cuando completes tareas, aquí aparecerán las más recientes junto con el día y la hora.</div>`;
    renderDashboardAnalytics();
  }

  function renderTasks() {
    const search = $("#task-search").value.trim().toLocaleLowerCase("es");
    const filter = $("#task-filter").value;
    const catFilter = $("#task-category-filter").value;
    let rows = [...state.tasks];
    if (filter === "active") rows = rows.filter(t => !t.archived_at && !t.completed_at);
    else if (filter === "completed") rows = rows.filter(t => !t.archived_at && t.completed_at);
    else if (filter === "archived") rows = rows.filter(t => t.archived_at);
    else rows = rows.filter(t => !t.archived_at);
    if (catFilter === "none") rows = rows.filter(t => !t.category_id);
    else if (catFilter !== "all") rows = rows.filter(t => t.category_id === catFilter);
    if (search) rows = rows.filter(t => `${t.title} ${t.description}`.toLocaleLowerCase("es").includes(search));
    rows.sort((a, b) => Number(Boolean(a.completed_at)) - Number(Boolean(b.completed_at)) ||
      (a.due_date || "9999").localeCompare(b.due_date || "9999") ||
      String(a.due_time || "00:00").localeCompare(String(b.due_time || "00:00")));
    $("#task-list").innerHTML = rows.map(task => taskRow(task)).join("") || `<div class="empty-state panel">No hay tareas para este filtro.</div>`;
    $("#category-strip").innerHTML = state.categories.map(cat => {
      const taskCount = state.tasks.filter(t => t.category_id === cat.id && !t.archived_at).length;
      const habitCount = state.habits.filter(h => h.category_id === cat.id).length;
      return `<div class="category-manage-row"><span class="category-dot" style="background:${escapeHtml(cat.color)}"></span><strong>${escapeHtml(cat.name)}</strong><span class="muted">${taskCount} tareas · ${habitCount} hábitos</span><button class="icon-button" data-action="edit-category" data-category-id="${cat.id}" title="Editar nombre o color" aria-label="Editar categoría">✎</button><button class="icon-button danger-text" data-action="delete-category" data-category-id="${cat.id}" title="Eliminar categoría">×</button></div>`;
    }).join("") || `<div class="empty-state">Aún no tienes categorías.</div>`;
  }

  function habitFrequencyLabel(habit) {
    return habit.frequency === "weekly" ? "Semanal" : habit.frequency === "weekdays" ? "Lunes a viernes" : "Diario";
  }

  function habitTrackingLabel(habit) {
    if (habit.habit_type === "negative") return `Límite: ${Number(habit.max_value).toLocaleString("es-CL")} ${escapeHtml(habit.unit || "minutos")}`;
    if (habit.tracking_mode === "quantity") return `Objetivo: ${Number(habit.target_value).toLocaleString("es-CL")} ${escapeHtml(habit.unit || "unidades")}`;
    if (habit.tracking_mode === "checklist") return `${getHabitSteps(habit.id).length} subtareas`;
    return "Registro simple";
  }

  function habitCompact(habit) {
    const done = isHabitDoneThisPeriod(habit);
    const currentPeriod = habit.frequency === "weekly" ? currentWeekStart() : todayISO();
    const currentLog = state.habitLogs.find(log => log.habit_id === habit.id && log.period_start === currentPeriod) || null;
    const editableRecord = habit.tracking_mode !== "simple";
    const disabled = !isHabitScheduledToday(habit) || (done && !editableRecord);
    const modeLabel = habit.habit_type === "negative" ? "Hábito a reducir" : habitTrackingLabel(habit);
    const buttonLabel = done ? (editableRecord ? "Actualizar" : "Listo") : currentLog ? "Actualizar" : "Registrar";
    const category = state.categories.find(cat => cat.id === habit.category_id);
    const stars = getStars(habit.difficulty_stars ?? habit.difficulty);
    return `<div class="habit-compact category-themed" style="${categoryStyle(category)}" data-habit-id="${habit.id}"><div><strong>${escapeHtml(habit.title)}</strong><small>${category ? `${escapeHtml(category.name)} · ` : "Sin categoría · "}${"★".repeat(stars)}${"☆".repeat(5-stars)} · ${habitFrequencyLabel(habit)} · ${modeLabel}</small>${done ? `<span class="compact-quest-done">✓ Completado</span>` : ""}</div><button class="small ${done ? "secondary" : "primary"}" data-action="record-habit" ${disabled ? "disabled" : ""}>${buttonLabel}</button></div>`;
  }

  function categoryWeekMetrics(habits, weekStart) {
    return habits.reduce((total, habit) => {
      const metrics = getHabitWeekMetrics(habit, weekStart);
      total.expected += metrics.expected;
      total.completed += metrics.completed;
      return total;
    }, { expected: 0, completed: 0 });
  }

  function heatmapLevel(expected, completed) {
    if (!expected) return "none";
    const percent = Math.round((completed / expected) * 100);
    if (percent === 0) return "0";
    if (percent < 25) return "1";
    if (percent < 50) return "2";
    if (percent < 75) return "3";
    if (percent < 100) return "4";
    return "5";
  }

  function categoryDailyMetrics(habits, dateISO) {
    if (dateISO > todayISO()) return { expected: 0, completed: 0 };
    const date = fromLocalISO(dateISO);
    const day = date.getDay();
    let expected = 0;
    let completed = 0;
    for (const habit of habits) {
      if (habit.frequency === "weekly" || dateISO < habitCreatedOn(habit)) continue;
      const scheduled = habit.frequency === "daily" || (habit.frequency === "weekdays" && day !== 0 && day !== 6);
      if (!scheduled) continue;
      expected += 1;
      if (state.habitLogs.some(log => log.habit_id === habit.id && log.completed_on === dateISO && log.is_success !== false)) completed += 1;
    }
    return { expected, completed };
  }

  function renderCategoryHeatmap(habits) {
    const today = todayISO();
    const currentWeek = currentWeekStart();
    const yearStart = addDaysISO(today, -364);
    const firstWeekDate = weekStartFor(fromLocalISO(yearStart));
    const firstWeek = toLocalISO(firstWeekDate);
    const dailyHabits = habits.filter(habit => habit.frequency !== "weekly");
    const weeklyHabits = habits.filter(habit => habit.frequency === "weekly");
    const weekStarts = [];
    for (let weekStart = firstWeek; weekStart <= currentWeek; weekStart = addDaysISO(weekStart, 7)) weekStarts.push(weekStart);
    const weekCount = weekStarts.length;
    const weekIndexFor = date => Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${firstWeek}T00:00:00Z`)) / (7 * 24 * 60 * 60 * 1000));

    const monthLabels = [];
    const monthCursor = fromLocalISO(firstWeek);
    monthCursor.setDate(1);
    while (toLocalISO(monthCursor) <= today) {
      const monthWeek = weekStartFor(monthCursor);
      const columnIndex = Math.max(0, weekIndexFor(toLocalISO(monthWeek)));
      const nextMonth = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1);
      const nextMonthWeek = weekStartFor(nextMonth);
      const nextColumnIndex = weekIndexFor(toLocalISO(nextMonthWeek));
      const span = Math.max(1, Math.min(weekCount - columnIndex, nextColumnIndex - columnIndex));
      const monthName = new Intl.DateTimeFormat("es-CL", { month: "short" }).format(monthCursor).replace(".", "");
      monthLabels.push(`<span style="grid-column:${columnIndex + 1} / span ${span}">${escapeHtml(monthName)}</span>`);
      monthCursor.setMonth(monthCursor.getMonth() + 1);
    }

    const monthMarkup = `<div class="category-heatmap-months" aria-hidden="true">${monthLabels.join("")}</div>`;
    const legend = `<div class="category-heatmap-legend"><span>Menos</span><i data-level="0"></i><i data-level="2"></i><i data-level="3"></i><i data-level="5"></i><span>Más</span><i data-level="pending"></i><span>En curso</span></div>`;

    if (dailyHabits.length) {
      const weeks = weekStarts.map((weekStart, weekIndex) => {
        const cells = [];
        for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
          const dateISO = addDaysISO(weekStart, dayOffset);
          const inRange = dateISO >= yearStart && dateISO <= today;
          const metrics = inRange ? categoryDailyMetrics(dailyHabits, dateISO) : { expected: 0, completed: 0 };
          const percent = metrics.expected ? Math.round((metrics.completed / metrics.expected) * 100) : null;
          const level = inRange && dateISO === today && metrics.expected && metrics.completed === 0
            ? "pending"
            : heatmapLevel(metrics.expected, metrics.completed);
          const title = !inRange
            ? `${fmtDate(dateISO)}: fuera del período anual.`
            : metrics.expected
              ? `${fmtDate(dateISO)}: ${metrics.completed} de ${metrics.expected} hábitos completados (${percent}%).`
              : `${fmtDate(dateISO)}: sin hábitos programados.`;
          cells.push(`<span class="category-heatmap-cell" data-level="${level}" role="img" aria-label="${escapeHtml(title)}" title="${escapeHtml(title)}"><span class="sr-only">${percent === null ? "Sin actividad" : `${percent}%`}</span></span>`);
        }
        return `<div class="category-heatmap-week" style="grid-column:${weekIndex + 2};" role="group" aria-label="Semana del ${escapeHtml(fmtDate(weekStart))}">${cells.join("")}</div>`;
      });

      const todayMetrics = categoryDailyMetrics(dailyHabits, today);
      const todaySummary = todayMetrics.expected
        ? `Hoy: ${todayMetrics.completed}/${todayMetrics.expected} · ${Math.round((todayMetrics.completed / todayMetrics.expected) * 100)}%`
        : "Sin hábitos diarios programados hoy";
      const weeklyMetrics = categoryWeekMetrics(weeklyHabits, currentWeek);
      const weeklySummary = weeklyHabits.length
        ? ` · Semanales: ${weeklyMetrics.completed}/${weeklyMetrics.expected}${weeklyMetrics.expected ? ` (${Math.round((weeklyMetrics.completed / weeklyMetrics.expected) * 100)}%)` : ""}`
        : "";
      return `<div class="category-heatmap" aria-label="Heatmap diario del último año">
        <div class="category-heatmap-top"><span>ACTIVIDAD · ÚLTIMOS 365 DÍAS</span><strong>${todaySummary}${weeklySummary}</strong></div>
        <div class="category-heatmap-calendar">${monthMarkup}<div class="category-heatmap-day-labels" aria-hidden="true"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>${weeks.join("")}</div>
        ${legend}
      </div>`;
    }

    const weeks = weekStarts.map((weekStart, weekIndex) => {
      const metrics = categoryWeekMetrics(weeklyHabits, weekStart);
      const inRange = weekStart <= currentWeek;
      const percent = metrics.expected ? Math.round((metrics.completed / metrics.expected) * 100) : null;
      const level = weekStart === currentWeek && metrics.expected && metrics.completed === 0
        ? "pending"
        : heatmapLevel(metrics.expected, metrics.completed);
      const title = inRange
        ? metrics.expected
          ? `Semana del ${fmtDate(weekStart)}: ${metrics.completed} de ${metrics.expected} hábitos semanales completados (${percent}%).`
          : `Semana del ${fmtDate(weekStart)}: sin hábitos semanales programados.`
        : `Semana del ${fmtDate(weekStart)}: período futuro.`;
      return `<div class="category-heatmap-week" style="grid-column:${weekIndex + 2};" role="group" aria-label="Semana del ${escapeHtml(fmtDate(weekStart))}"><span class="category-heatmap-cell" data-level="${level}" role="img" aria-label="${escapeHtml(title)}" title="${escapeHtml(title)}"><span class="sr-only">${percent === null ? "Sin actividad" : `${percent}%`}</span></span></div>`;
    });
    const current = categoryWeekMetrics(weeklyHabits, currentWeek);
    const currentSummary = current.expected
      ? `Esta semana: ${current.completed}/${current.expected} · ${Math.round((current.completed / current.expected) * 100)}%`
      : "Sin hábitos semanales programados";
    return `<div class="category-heatmap" aria-label="Heatmap semanal del último año">
      <div class="category-heatmap-top"><span>ACTIVIDAD · ÚLTIMAS 52 SEMANAS</span><strong>${currentSummary}</strong></div>
      <div class="category-heatmap-calendar is-weekly">${monthMarkup}${weeks.join("")}</div>
      ${legend}
    </div>`;
  }

  function getHabitStreakData(habit) {
    const createdOn = habitCreatedOn(habit);
    const today = todayISO();
    const successLogs = state.habitLogs.filter(log => log.habit_id === habit.id && log.is_success !== false);

    if (habit.frequency === "weekly") {
      const firstWeek = toLocalISO(weekStartFor(fromLocalISO(createdOn)));
      const currentWeek = currentWeekStart();
      const successfulWeeks = new Set(successLogs.map(log => log.period_start).filter(Boolean));
      const currentWeekDone = successfulWeeks.has(currentWeek);
      let cursor = currentWeekDone ? currentWeek : addDaysISO(currentWeek, -7);
      let currentStreak = 0;
      while (cursor >= firstWeek && successfulWeeks.has(cursor)) {
        currentStreak += 1;
        cursor = addDaysISO(cursor, -7);
      }

      let bestStreak = 0;
      let run = 0;
      for (let week = firstWeek; week <= currentWeek; week = addDaysISO(week, 7)) {
        const completed = successfulWeeks.has(week);
        // La semana en curso permanece abierta y no rompe una racha antes del domingo.
        if (week === currentWeek && !completed) break;
        run = completed ? run + 1 : 0;
        bestStreak = Math.max(bestStreak, run);
      }
      return { current: currentStreak, best: bestStreak, unit: currentStreak === 1 ? "semana" : "semanas" };
    }

    const successfulDates = new Set(successLogs.map(log => log.completed_on).filter(Boolean));
    const scheduledDates = [];
    for (let date = fromLocalISO(createdOn); toLocalISO(date) <= today; date.setDate(date.getDate() + 1)) {
      const day = date.getDay();
      if (habit.frequency === "weekdays" && (day === 0 || day === 6)) continue;
      scheduledDates.push(toLocalISO(date));
    }

    const todayIsScheduled = scheduledDates[scheduledDates.length - 1] === today;
    const todayIsComplete = successfulDates.has(today);
    const datesForCurrent = todayIsScheduled && !todayIsComplete ? scheduledDates.slice(0, -1) : scheduledDates;
    let currentStreak = 0;
    for (let index = datesForCurrent.length - 1; index >= 0; index -= 1) {
      if (!successfulDates.has(datesForCurrent[index])) break;
      currentStreak += 1;
    }

    const datesForBest = todayIsScheduled && !todayIsComplete ? scheduledDates.slice(0, -1) : scheduledDates;
    let bestStreak = 0;
    let run = 0;
    for (const date of datesForBest) {
      if (successfulDates.has(date)) run += 1;
      else run = 0;
      bestStreak = Math.max(bestStreak, run);
    }

    return {
      current: currentStreak,
      best: bestStreak,
      unit: habit.frequency === "weekdays" ? (currentStreak === 1 ? "día hábil" : "días hábiles") : (currentStreak === 1 ? "día" : "días")
    };
  }

  function nextHabitStreakMilestone(streak) {
    const milestones = [3, 7, 14, 30, 60, 100, 150, 200];
    return milestones.find(value => value > streak) || (Math.ceil((streak + 1) / 50) * 50);
  }

  // Gráfico por hábito cuantitativo: muestra los últimos 14 registros
  // y una línea de referencia para la meta mínima o el límite máximo.
  function renderHabitValueChart(habit) {
    const records = state.habitLogs
      .filter(log => log.habit_id === habit.id && log.completed_on && log.quantity_value !== null && log.quantity_value !== undefined && Number.isFinite(Number(log.quantity_value)))
      .sort((a, b) => a.completed_on.localeCompare(b.completed_on))
      .slice(-14)
      .map(log => ({ date: log.completed_on, value: Number(log.quantity_value) }));
    const isNegative = habit.habit_type === "negative";
    const target = Number(isNegative ? habit.max_value : habit.target_value);
    const unit = habit.unit || "unidades";
    const targetLabel = isNegative ? "Límite máximo" : "Meta mínima";

    if (!records.length) {
      return `<div class="habit-value-chart-empty">Todavía no hay registros de cantidad para construir el gráfico. Registra este hábito y aparecerá aquí su evolución.</div>`;
    }
    if (!Number.isFinite(target) || target < 0) {
      return `<div class="habit-value-chart-empty">No se encontró una meta válida para dibujar la línea de referencia.</div>`;
    }

    const width = 680, height = 220, left = 48, right = 20, top = 25, bottom = 42;
    const plotWidth = width - left - right, plotHeight = height - top - bottom;
    const maximum = Math.max(1, target, ...records.map(item => item.value)) * 1.18;
    const xAt = index => records.length === 1 ? left + plotWidth / 2 : left + (index / (records.length - 1)) * plotWidth;
    const yAt = value => top + ((maximum - value) / maximum) * plotHeight;
    const gridValues = [0, maximum / 2, maximum];
    const grid = gridValues.map(value => {
      const y = yAt(value);
      return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" class="habit-value-chart-grid"/><text x="${left - 10}" y="${y + 4}" class="habit-value-chart-axis" text-anchor="end">${Math.round(value)}</text>`;
    }).join("");
    const targetY = yAt(target);
    const targetLine = `<line x1="${left}" y1="${targetY}" x2="${width - right}" y2="${targetY}" class="habit-value-chart-target"/><text x="${width - right}" y="${Math.max(13, targetY - 7)}" class="habit-value-chart-target-label" text-anchor="end">${targetLabel}: ${target.toLocaleString("es-CL")} ${escapeHtml(unit)}</text>`;
    const points = records.map((item, index) => ({ ...item, x: xAt(index), y: yAt(item.value) }));
    const line = points.length > 1
      ? `<path d="${points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ")}" class="habit-value-chart-line"/>`
      : "";
    const markers = points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="4.5" class="habit-value-chart-point"><title>${fmtDate(point.date)}: ${point.value.toLocaleString("es-CL")} ${escapeHtml(unit)}</title></circle>`).join("");
    const labelIndexes = [...new Set([0, Math.floor((records.length - 1) / 2), records.length - 1])];
    const labels = labelIndexes.map(index => {
      const point = points[index];
      const [year, month, day] = point.date.split("-");
      return `<text x="${point.x}" y="${height - 14}" class="habit-value-chart-axis" text-anchor="middle">${day}/${month}</text>`;
    }).join("");
    const latest = records[records.length - 1].value;
    const performance = isNegative
      ? (latest <= target ? "Dentro del límite" : `Superó el límite en ${(latest - target).toLocaleString("es-CL")} ${unit}`)
      : (latest >= target ? `Meta superada en ${(latest - target).toLocaleString("es-CL")} ${unit}` : `Faltan ${(target - latest).toLocaleString("es-CL")} ${unit} para la meta`);
    return `<div class="habit-value-chart-summary"><strong>Último registro: ${latest.toLocaleString("es-CL")} ${escapeHtml(unit)}</strong><span>${escapeHtml(performance)}</span></div>
      <svg class="habit-value-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución de ${escapeHtml(habit.title)} durante los últimos ${records.length} registros, con referencia de ${target} ${escapeHtml(unit)}">${grid}${targetLine}${line}${markers}${labels}</svg>
      <small class="habit-value-chart-footnote">Últimos ${records.length} registros · la línea discontinua representa la ${isNegative ? "cantidad máxima permitida" : "meta mínima"}.</small>`;
  }

  function renderHabitCard(habit) {
    const done = isHabitDoneThisPeriod(habit);
    const logs = state.habitLogs.filter(log => log.habit_id === habit.id).length;
    const freq = habitFrequencyLabel(habit);
    const steps = getHabitSteps(habit.id);
    const details = habit.habit_type === "negative"
      ? `Límite máximo: ${Number(habit.max_value).toLocaleString("es-CL")} ${escapeHtml(habit.unit || "minutos")}`
      : habit.tracking_mode === "quantity"
        ? `Objetivo: ${Number(habit.target_value).toLocaleString("es-CL")} ${escapeHtml(habit.unit || "unidades")}`
        : habit.tracking_mode === "checklist" ? `${steps.length} subtareas configuradas` : "Registro simple";
    const currentPeriod = habit.frequency === "weekly" ? currentWeekStart() : todayISO();
    const currentLog = state.habitLogs.find(log => log.habit_id === habit.id && log.period_start === currentPeriod) || null;
    let currentProgress = "";
    if (currentLog && habit.tracking_mode === "quantity") {
      const actual = Number(currentLog.quantity_value || 0);
      const target = habit.habit_type === "negative" ? Number(habit.max_value) : Number(habit.target_value);
      const resultLabel = habit.habit_type === "negative" ? (currentLog.is_success ? "Dentro del límite" : "Límite excedido") : (currentLog.is_success ? "Objetivo alcanzado" : "Avance parcial");
      currentProgress = `${actual.toLocaleString("es-CL")} / ${target.toLocaleString("es-CL")} ${escapeHtml(habit.unit || "unidades")} · ${resultLabel}`;
    } else if (currentLog && habit.tracking_mode === "checklist") {
      const logSteps = state.habitLogSteps.filter(item => item.habit_log_id === currentLog.id);
      const checked = logSteps.filter(item => item.is_checked).length;
      currentProgress = `${checked}/${logSteps.length || steps.length} subtareas marcadas${currentLog.is_success ? " · Rutina completa" : " · Avance parcial"}`;
    } else if (currentLog && currentLog.is_success) currentProgress = "Registrado para este período";
    const category = state.categories.find(cat => cat.id === habit.category_id);
    const stars = getStars(habit.difficulty_stars ?? habit.difficulty);
    const ribbons = `<div class="quest-ribbon-group">${difficultyMarkup(stars, xpForHabit(stars))}${categoryRibbon(category)}</div>`;
    const stamp = done
      ? questCompletionStamp(habit.habit_type === "negative" ? "LÍMITE RESPETADO" : "HÁBITO COMPLETADO", currentLog ? fmtDate(currentLog.completed_on) : "")
      : habit.habit_type === "negative" && currentLog && !currentLog.is_success
        ? `<div class="quest-warning-stamp"><span aria-hidden="true">!</span> LÍMITE EXCEDIDO</div>` : "";
    const editableRecord = habit.tracking_mode !== "simple";
    const recordDisabled = !isHabitScheduledToday(habit) || (done && !editableRecord);
    const recordLabel = done ? (editableRecord ? "Actualizar" : "Completado") : currentLog ? "Actualizar" : "Registrar";
    const streak = getHabitStreakData(habit);
    const nextMilestone = nextHabitStreakMilestone(streak.current);
    const streakProgress = Math.min(100, Math.round((streak.current / nextMilestone) * 100));
    const streakUnit = habit.frequency === "weekly"
      ? (streak.best === 1 ? "semana" : "semanas")
      : habit.frequency === "weekdays"
        ? (streak.best === 1 ? "día hábil" : "días hábiles")
        : (streak.best === 1 ? "día" : "días");
    const streakMarkup = `<div class="habit-streak-summary ${streak.current ? "is-active" : ""}">
      <div class="habit-streak-heading"><span class="habit-streak-current"><span class="habit-streak-flame" aria-hidden="true">🔥</span><strong>${streak.current} ${escapeHtml(streak.unit)} de racha</strong></span><span class="habit-streak-best">Récord: ${streak.best} ${escapeHtml(streakUnit)}</span></div>
      <div class="progress-track habit-streak-track" role="progressbar" aria-label="Progreso hacia el siguiente hito de racha" aria-valuemin="0" aria-valuemax="${nextMilestone}" aria-valuenow="${Math.min(streak.current, nextMilestone)}"><span class="progress-fill" style="width:${streakProgress}%"></span></div>
      <small>${streak.current >= nextMilestone ? "Hito alcanzado" : `Siguiente hito: ${nextMilestone} ${streakUnit}`}</small>
    </div>`;
    const valueChartMarkup = habit.tracking_mode === "quantity" || habit.habit_type === "negative"
      ? `<div class="habit-value-chart-control"><button type="button" class="secondary small" data-action="toggle-habit-chart" aria-expanded="false">Ver evolución</button><span>Valores registrados</span></div><div class="habit-value-chart-panel" data-habit-chart-panel hidden>${renderHabitValueChart(habit)}</div>`
      : "";
    return `<article class="panel habit-card category-themed ${done ? "is-complete" : ""}" style="${categoryStyle(category)}" data-habit-id="${habit.id}">
      <div class="habit-card-title-row"><span class="habit-symbol" aria-hidden="true">${habit.habit_type === "negative" ? "↓" : "↻"}</span><div class="habit-card-title-copy"><h3>${escapeHtml(habit.title)}</h3><p class="muted">${escapeHtml(habit.description || freq)}</p></div></div>
      ${ribbons}
      <div class="habit-card-details">${details}</div>
      ${streakMarkup}
      ${stamp}
      ${currentProgress ? `<div class="habit-current-progress">${escapeHtml(currentProgress)}</div>` : ""}
      ${valueChartMarkup}
      ${habit.tracking_mode === "checklist" && steps.length ? `<div class="habit-step-preview">${steps.slice(0, 4).map(step => `<span>${escapeHtml(step.title)}</span>`).join("")}${steps.length > 4 ? `<small>+${steps.length - 4} más</small>` : ""}</div>` : ""}
      <div class="habit-card-foot"><span class="muted">${freq} · ${logs} registros</span><button class="primary small" data-action="record-habit" ${recordDisabled ? "disabled" : ""}>${recordLabel}</button></div>
      <div class="habit-card-actions"><button class="text-button" data-action="edit-habit">Editar</button><button class="text-button danger-text" data-action="delete-habit">Eliminar</button></div>
    </article>`;
  }

  function renderHabits() {
    const categoryFilter = $("#habit-category-filter")?.value || "all";
    const visibleHabits = state.habits.filter(habit => categoryFilter === "all" || (categoryFilter === "none" ? !habit.category_id : habit.category_id === categoryFilter));
    const groups = [];

    if (categoryFilter === "all") {
      for (const category of state.categories) {
        const habits = visibleHabits.filter(habit => habit.category_id === category.id);
        if (habits.length) groups.push({ category, habits });
      }
      const uncategorized = visibleHabits.filter(habit => !habit.category_id);
      if (uncategorized.length) groups.push({ category: null, habits: uncategorized });
    } else {
      const category = categoryFilter === "none" ? null : state.categories.find(item => item.id === categoryFilter) || null;
      if (visibleHabits.length) groups.push({ category, habits: visibleHabits });
    }

    const habitList = $("#habit-list");
    const openActivity = new Set($$(".habit-activity[open]", habitList).map(details => details.dataset.category));
    habitList.innerHTML = groups.map(({ category, habits }) => {
      const categoryId = String(category?.id || "none");
      const countLabel = `${habits.length} hábito${habits.length === 1 ? "" : "s"}`;
      const categoryName = category?.name || "Sin categoría";
      return `<section class="habit-category-section" style="${categoryStyle(category)}">
        <div class="habit-category-heading"><span class="category-dot" aria-hidden="true"></span><h2>${escapeHtml(categoryName)}</h2><small>${countLabel}</small></div>
        <div class="habit-category-cards">${habits.map(renderHabitCard).join("")}</div>
        <details class="habit-activity" data-category="${escapeHtml(categoryId)}"${openActivity.has(categoryId) ? " open" : ""}>
          <summary>Actividad anual de ${escapeHtml(categoryName)}</summary>
          ${renderCategoryHeatmap(habits)}
        </details>
      </section>`;
    }).join("") || `<div class="empty-state panel">Todavía no has creado hábitos. Empieza con uno pequeño y fácil de repetir.</div>`;

    if (state.recentlyUpdatedHabitId) {
      const updatedCard = $$("#habit-list [data-habit-id]").find(card => card.dataset.habitId === state.recentlyUpdatedHabitId);
      const updatedHabit = state.habits.find(habit => habit.id === state.recentlyUpdatedHabitId);
      if (updatedCard && updatedHabit && isHabitDoneThisPeriod(updatedHabit)) {
        updatedCard.classList.add("habit-card--celebrate");
        window.setTimeout(() => updatedCard.classList.remove("habit-card--celebrate"), 1100);
      }
      state.recentlyUpdatedHabitId = null;
    }
  }

  function weekStartFor(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }

  function habitCreatedOn(habit) {
    return String(habit.created_at || "0000-01-01").slice(0, 10);
  }

  function getHabitWeekMetrics(habit, weekStart) {
    const weekEnd = addDaysISO(weekStart, 6);
    const effectiveEnd = weekStart === currentWeekStart() ? todayISO() : weekEnd;
    const createdOn = habitCreatedOn(habit);
    let expected = 0;
    let completed = 0;
    if (habit.frequency === "weekly") {
      if (createdOn <= weekEnd) {
        expected = 1;
        completed = state.habitLogs.some(log => log.habit_id === habit.id && log.period_start === weekStart && log.is_success !== false) ? 1 : 0;
      }
      return { expected, completed, percent: expected ? Math.round((completed / expected) * 100) : null };
    }
    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const day = fromLocalISO(weekStart); day.setDate(day.getDate() + dayOffset);
      const iso = toLocalISO(day);
      if (iso > effectiveEnd) break;
      const scheduled = habit.frequency === "daily" || (habit.frequency === "weekdays" && ![0, 6].includes(day.getDay()));
      if (!scheduled || iso < createdOn) continue;
      expected += 1;
      if (state.habitLogs.some(log => log.habit_id === habit.id && log.completed_on === iso && log.is_success !== false)) completed += 1;
    }
    return { expected, completed, percent: expected ? Math.round((completed / expected) * 100) : null };
  }

  function buildHabitWeekBreakdown(weekStart = currentWeekStart()) {
    return state.habits.map(habit => ({ habit, ...getHabitWeekMetrics(habit, weekStart) }))
      .filter(item => item.expected > 0)
      .sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1) || a.habit.title.localeCompare(b.habit.title, "es"));
  }

  function buildHabitWeeklySeries(weeksToShow, habitId = null, categoryId = "all") {
    const current = weekStartFor(new Date());
    const selectedHabits = state.habits.filter(habit => {
      const matchesHabit = !habitId || habit.id === habitId;
      const matchesCategory = categoryId === "all" || (categoryId === "none" ? !habit.category_id : habit.category_id === categoryId);
      return matchesHabit && matchesCategory;
    });
    const weeks = [];
    for (let offset = weeksToShow - 1; offset >= 0; offset -= 1) {
      const monday = new Date(current);
      monday.setDate(monday.getDate() - (offset * 7));
      const weekStart = toLocalISO(monday);
      let expected = 0;
      let completed = 0;
      for (const habit of selectedHabits) {
        const metrics = getHabitWeekMetrics(habit, weekStart);
        expected += metrics.expected;
        completed += metrics.completed;
      }
      weeks.push({ weekStart, expected, completed, percent: expected ? Math.round((completed / expected) * 100) : null });
    }
    return weeks;
  }

  // Una categoría conserva su racha semanal si alcanza al menos un 80% de cumplimiento.
  // El período actual permanece abierto: solo puede sumar, nunca romper la racha antes del domingo.
  const CATEGORY_STREAK_TARGET = 0.8;

  function getCategoryWeekMetrics(habits, weekStart) {
    const totals = habits.reduce((sum, habit) => {
      const metrics = getHabitWeekMetrics(habit, weekStart);
      sum.expected += metrics.expected;
      sum.completed += metrics.completed;
      return sum;
    }, { expected: 0, completed: 0 });
    return {
      ...totals,
      percent: totals.expected ? Math.round((totals.completed / totals.expected) * 100) : null,
      ratio: totals.expected ? totals.completed / totals.expected : null
    };
  }

  function getCategoryStreakData(habits) {
    if (!habits.length) return { current: 0, best: 0, currentWeekQualified: false };
    const firstCreatedOn = habits.reduce((earliest, habit) => {
      const createdOn = habitCreatedOn(habit);
      return createdOn < earliest ? createdOn : earliest;
    }, todayISO());
    const firstWeek = toLocalISO(weekStartFor(fromLocalISO(firstCreatedOn)));
    const currentWeek = currentWeekStart();
    let run = 0;
    let best = 0;
    let currentWeekQualified = false;

    for (let week = firstWeek; week <= currentWeek; week = addDaysISO(week, 7)) {
      const metrics = getCategoryWeekMetrics(habits, week);
      if (!metrics.expected) continue;
      const qualified = metrics.ratio >= CATEGORY_STREAK_TARGET;

      if (week === currentWeek) {
        currentWeekQualified = qualified;
        if (qualified) run += 1;
        best = Math.max(best, run);
        break;
      }

      run = qualified ? run + 1 : 0;
      best = Math.max(best, run);
    }

    return { current: run, best, currentWeekQualified };
  }

  function buildDashboardCategoryStreaks() {
    const grouped = new Map();
    const categoriesById = new Map(state.categories.map(category => [category.id, category]));

    state.habits.forEach(habit => {
      const category = categoriesById.get(habit.category_id) || null;
      const key = category?.id || "__uncategorized__";
      if (!grouped.has(key)) grouped.set(key, { category, habits: [] });
      grouped.get(key).habits.push(habit);
    });

    return [...grouped.values()].map(({ category, habits }) => {
      const currentWeek = getCategoryWeekMetrics(habits, currentWeekStart());
      const streak = getCategoryStreakData(habits);
      const history = [];
      const current = weekStartFor(new Date());
      for (let offset = 7; offset >= 0; offset -= 1) {
        const monday = new Date(current);
        monday.setDate(monday.getDate() - (offset * 7));
        const weekStart = toLocalISO(monday);
        history.push({ weekStart, ...getCategoryWeekMetrics(habits, weekStart) });
      }
      return {
        category,
        habits,
        name: category?.name || "Sin categoría",
        color: category?.color || DEFAULT_CATEGORY_COLOR,
        currentWeek,
        streak,
        history
      };
    }).sort((a, b) =>
      b.streak.current - a.streak.current ||
      (b.currentWeek.percent ?? -1) - (a.currentWeek.percent ?? -1) ||
      a.name.localeCompare(b.name, "es")
    );
  }

  function getHabitStreakUnit(habit, count) {
    if (habit.frequency === "weekly") return count === 1 ? "semana" : "semanas";
    if (habit.frequency === "weekdays") return count === 1 ? "día hábil" : "días hábiles";
    return count === 1 ? "día" : "días";
  }

  function renderDashboardStreaks() {
    const categoryHost = $("#dashboard-category-streaks");
    const countHost = $("#dashboard-streak-count");
    const topHabitsHost = $("#dashboard-top-habit-streaks");
    if (!categoryHost || !countHost || !topHabitsHost) return;

    const categories = buildDashboardCategoryStreaks();
    const categoriesOnStreak = categories.filter(item => item.streak.current > 0).length;
    countHost.textContent = `${categoriesOnStreak}/${categories.length} en racha`;

    categoryHost.innerHTML = categories.map(item => {
      const percent = item.currentWeek.percent;
      const width = percent ?? 0;
      const currentText = item.streak.current
        ? `${item.streak.current} ${item.streak.current === 1 ? "semana" : "semanas"}${item.streak.currentWeekQualified ? " en racha" : " · en curso"}`
        : "Semana en curso";
      const weeklyText = item.currentWeek.expected
        ? `${item.currentWeek.completed}/${item.currentWeek.expected} registros esta semana`
        : "Sin hábitos programados esta semana";
      const weekCells = item.history.map(week => {
        const level = !week.expected ? "is-empty" : week.ratio >= CATEGORY_STREAK_TARGET ? "is-high" : week.ratio >= 0.5 ? "is-medium" : "is-low";
        const label = week.expected
          ? `Semana del ${fmtDate(week.weekStart)}: ${week.completed}/${week.expected}, ${week.percent}%`
          : `Semana del ${fmtDate(week.weekStart)}: sin hábitos programados`;
        return `<span class="dashboard-streak-week ${level}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}"></span>`;
      }).join("");

      // La llama se coloca al extremo de la barra; solo existe cuando la categoría conserva una racha.
      const activeFlame = item.streak.current > 0
        ? `<svg class="dashboard-streak-flame dashboard-category-streak-end-flame" viewBox="0 0 24 24" role="img" aria-label="Racha activa" focusable="false"><path class="dashboard-flame-outer" d="M12 22c4.2 0 7-2.8 7-6.7 0-3.1-2-5.4-4.3-7.8-.1 2.1-1 3.3-2.6 4.1C12.6 7.4 10.7 4.5 8.2 2 8.5 6.9 5 9 5 14.8 5 19 7.8 22 12 22Z"/><path class="dashboard-flame-core" d="M12 22c-1.6 0-2.8-1.2-2.8-2.8 0-1.2.7-2.3 2.2-3.6.5 1.1 1.3 1.8 2.3 2.4.7.6 1.1 1.3 1.1 2.1 0 1.1-1.1 1.9-2.8 1.9Z"/></svg>`
        : "";

      return `<article class="dashboard-category-streak ${item.streak.current > 0 ? "is-active" : ""}" style="--streak-color:${escapeHtml(item.color)}">
        <div class="dashboard-category-streak-head">
          <span class="dashboard-category-streak-name"><i></i><strong>${escapeHtml(item.name)}</strong></span>
          <strong class="dashboard-category-streak-rate">${percent === null ? "—" : `${percent}%`}</strong>
        </div>
        <div class="dashboard-category-streak-track-wrap">
          <div class="progress-track dashboard-category-streak-track" role="progressbar" aria-label="Cumplimiento semanal de ${escapeHtml(item.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${width}"><span class="progress-fill" style="width:${width}%"></span></div>
          ${activeFlame ? `<span class="dashboard-category-streak-fire-position" style="--flame-position:${width}%">${activeFlame}</span>` : ""}
        </div>
        <div class="dashboard-category-streak-meta"><small>${weeklyText}</small><strong class="dashboard-category-streak-status">${currentText}</strong></div>
        <div class="dashboard-streak-history" aria-label="Historial de cumplimiento de las últimas ocho semanas">${weekCells}</div>
      </article>`;
    }).join("") || `<div class="empty-state compact-empty">Todavía no tienes hábitos activos. Crea uno para comenzar a construir rachas por categoría.</div>`;

    const habitStreaks = state.habits.map(habit => {
      const streak = getHabitStreakData(habit);
      const category = state.categories.find(item => item.id === habit.category_id);
      const count = streak.current || streak.best;
      const daysEquivalent = habit.frequency === "weekly" ? count * 7 : habit.frequency === "weekdays" ? count * 1.4 : count;
      return { habit, streak, category, count, daysEquivalent, isRecord: !streak.current && streak.best > 0 };
    }).filter(item => item.count > 0)
      .sort((a, b) => Number(b.streak.current > 0) - Number(a.streak.current > 0) || b.daysEquivalent - a.daysEquivalent)
      .slice(0, 2);

    const hasActiveStreak = habitStreaks.some(item => item.streak.current > 0);
    const topHeading = hasActiveStreak ? "RACHAS INDIVIDUALES" : "RÉCORDS PERSONALES";
    const topRows = habitStreaks.map(item => {
      const count = item.streak.current || item.streak.best;
      const unit = getHabitStreakUnit(item.habit, count);
      const status = item.habit.habit_type === "negative" ? "Límite respetado" : (item.isRecord ? "Mejor racha" : "Racha actual");
      const activeFlame = item.streak.current > 0
        ? `<svg class="dashboard-streak-flame" viewBox="0 0 24 24" role="img" aria-label="Racha activa" focusable="false"><path class="dashboard-flame-outer" d="M12 22c4.2 0 7-2.8 7-6.7 0-3.1-2-5.4-4.3-7.8-.1 2.1-1 3.3-2.6 4.1C12.6 7.4 10.7 4.5 8.2 2 8.5 6.9 5 9 5 14.8 5 19 7.8 22 12 22Z"/><path class="dashboard-flame-core" d="M12 22c-1.6 0-2.8-1.2-2.8-2.8 0-1.2.7-2.3 2.2-3.6.5 1.1 1.3 1.8 2.3 2.4.7.6 1.1 1.3 1.1 2.1 0 1.1-1.1 1.9-2.8 1.9Z"/></svg>`
        : "";
      const habitCategoryColor = item.category?.color || DEFAULT_CATEGORY_COLOR;
      return `<div class="dashboard-top-streak-row ${item.streak.current > 0 ? "is-active" : ""}" style="--streak-color:${escapeHtml(habitCategoryColor)}">
        <div class="dashboard-top-streak-copy"><strong>${escapeHtml(item.habit.title)}</strong><small>${escapeHtml(item.category?.name || "Sin categoría")} · ${status}</small></div>
        <span class="dashboard-top-streak-value ${item.streak.current > 0 ? "is-active" : ""}"><strong>${count}</strong><small>${unit}</small>${activeFlame}</span>
      </div>`;
    }).join("");
    topHabitsHost.innerHTML = `<div class="dashboard-top-streak-heading"><strong>${topHeading}</strong><span>Hábitos destacados</span></div>${topRows || `<p class="dashboard-top-streak-empty">Cuando completes tus hábitos, aquí aparecerán tus rachas personales.</p>`}`;
  }

  function renderHabitChart(hostSelector = "#habit-chart", summarySelector = "#habit-chart-summary", rangeSelector = "#habit-chart-range", habitSelector = "#habit-chart-habit", categorySelector = "#habit-chart-category") {
    const host = $(hostSelector);
    const summary = $(summarySelector);
    if (!host || !summary) return;
    const range = Number($(rangeSelector)?.value || 8);
    const selectedHabitId = $(habitSelector)?.value || "all";
    const selectedHabit = selectedHabitId === "all" ? null : state.habits.find(habit => habit.id === selectedHabitId) || null;
    const selectedCategoryId = $(categorySelector)?.value || "all";
    const selectedCategory = selectedCategoryId === "all" ? null : selectedCategoryId === "none" ? { name: "Sin categoría" } : state.categories.find(category => category.id === selectedCategoryId) || null;
    const seriesCategory = selectedCategory?.color
      ? selectedCategory
      : selectedHabit?.category_id
        ? state.categories.find(category => category.id === selectedHabit.category_id) || null
        : null;
    host.style.setProperty("--chart-series-color", seriesCategory?.color || "");
    const series = buildHabitWeeklySeries(range, selectedHabit?.id || null, selectedCategoryId);
    const valid = series.map((item, index) => ({ ...item, index })).filter(item => item.expected > 0);
    if (!valid.length) {
      host.innerHTML = `<div class="empty-state">Registra algunos hábitos para comenzar a ver tu evolución semanal.</div>`;
      summary.textContent = "Sin datos todavía";
      return;
    }
    const width = 820, height = 270, left = 48, right = 20, top = 18, bottom = 44;
    const plotWidth = width - left - right, plotHeight = height - top - bottom;
    const xAt = index => left + (range <= 1 ? plotWidth / 2 : (index / (range - 1)) * plotWidth);
    const yAt = value => top + ((100 - value) / 100) * plotHeight;
    const grid = [0, 25, 50, 75, 100].map(value => {
      const y = yAt(value);
      return `<line x1="${left}" y1="${y}" x2="${width-right}" y2="${y}" class="chart-grid-line"/><text x="${left-10}" y="${y+4}" class="chart-axis-label" text-anchor="end">${value}%</text>`;
    }).join("");
    const xLabels = series.map((item, index) => {
      const date = fromLocalISO(item.weekStart);
      const label = new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short" }).format(date).replace(".", "");
      return `<text x="${xAt(index)}" y="${height-13}" class="chart-axis-label" text-anchor="middle">${label}</text>`;
    }).join("");
    const points = valid.map(item => ({ ...item, x: xAt(item.index), y: yAt(item.percent) }));
    const path = points.length > 1 ? `<path d="${points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ")}" class="chart-line"/>` : "";
    const markers = points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="5" class="chart-point"><title>Semana del ${fmtDate(point.weekStart)}: ${point.percent}% (${point.completed}/${point.expected})</title></circle>`).join("");
    host.innerHTML = `<svg class="habit-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Gráfico de línea del porcentaje semanal de cumplimiento de hábitos">${grid}${path}${markers}${xLabels}</svg>`;
    const latest = valid[valid.length - 1];
    const closedWeeks = valid.filter(item => item.weekStart < currentWeekStart());
    const avg = closedWeeks.length ? Math.round(closedWeeks.reduce((sum, item) => sum + item.percent, 0) / closedWeeks.length) : latest.percent;
    const periodLabel = latest.weekStart === currentWeekStart() ? "Semana actual hasta hoy" : "Última semana registrada";
    const subject = selectedHabit ? `${selectedHabit.title}: ` : selectedCategory ? `${selectedCategory.name}: ` : "Todos los hábitos: ";
    summary.textContent = `${subject}${periodLabel.toLocaleLowerCase("es-CL")}: ${latest.percent}% · ${latest.completed} de ${latest.expected} registros · promedio del período: ${avg}%`;
  }

  function renderHabitChartOptions() {
    const pairs = [
      { category: "#habit-chart-category", habit: "#habit-chart-habit" },
      { category: "#dashboard-chart-category", habit: "#dashboard-chart-habit" }
    ];
    for (const pair of pairs) {
      const categorySelect = $(pair.category);
      const habitSelect = $(pair.habit);
      if (!categorySelect || !habitSelect) continue;
      const currentCategory = categorySelect.value || "all";
      categorySelect.innerHTML = `<option value="all">Todas las categorías</option><option value="none">Sin categoría</option>` + state.categories.map(category => `<option value="${category.id}">${escapeHtml(category.name)}</option>`).join("");
      categorySelect.value = ["all", "none", ...state.categories.map(category => category.id)].includes(currentCategory) ? currentCategory : "all";
      const currentHabit = habitSelect.value || "all";
      const filteredHabits = state.habits.filter(habit => categorySelect.value === "all" || (categorySelect.value === "none" ? !habit.category_id : habit.category_id === categorySelect.value));
      habitSelect.innerHTML = `<option value="all">Todos los hábitos</option>` + filteredHabits.map(habit => `<option value="${habit.id}">${escapeHtml(habit.title)}</option>`).join("");
      habitSelect.value = filteredHabits.some(habit => habit.id === currentHabit) ? currentHabit : "all";
    }
  }

  function renderDashboardAnalytics() {
    const history = buildHabitWeeklySeries(12).filter(item => item.expected > 0 && item.weekStart < currentWeekStart());
    const title = $("#dashboard-trend-title");
    const copy = $("#dashboard-trend-copy");
    if (!title || !copy) return;
    if (!history.length) {
      title.textContent = "Tu línea de base";
      copy.textContent = "Todavía no hay semanas completas para comparar. Registra tus hábitos y revisaremos la evolución cuando haya datos suficientes.";
    } else if (history.length === 1) {
      title.textContent = `Primera referencia: ${history[0].percent}%`;
      copy.textContent = `En la semana del ${fmtDate(history[0].weekStart)} completaste ${history[0].completed} de ${history[0].expected} registros programados. La próxima semana tendremos una comparación.`;
    } else {
      const previous = history[history.length - 2];
      const latest = history[history.length - 1];
      const delta = latest.percent - previous.percent;
      if (delta > 0) {
        title.textContent = `Mejoraste ${delta} puntos`;
        copy.textContent = `Tu cumplimiento subió de ${previous.percent}% a ${latest.percent}%. Identifica qué facilitó esa semana y procura repetirlo.`;
      } else if (delta < 0) {
        title.textContent = `Variación de ${Math.abs(delta)} puntos`;
        copy.textContent = `El cumplimiento pasó de ${previous.percent}% a ${latest.percent}%. Úsalo como información: quizá conviene cambiar el momento o reducir el primer paso.`;
      } else {
        title.textContent = `Ritmo estable: ${latest.percent}%`;
        copy.textContent = `Tu cumplimiento se mantuvo en ${latest.percent}%. Puedes conservar la meta y observar otra semana antes de modificarla.`;
      }
    }
    const breakdownHost = $("#dashboard-habit-breakdown");
    if (!breakdownHost) return;
    const breakdown = buildHabitWeekBreakdown();
    breakdownHost.innerHTML = breakdown.map(item => {
      const category = state.categories.find(categoryItem => categoryItem.id === item.habit.category_id);
      const habitColor = category?.color || DEFAULT_CATEGORY_COLOR;
      return `<div class="dashboard-habit-row" style="--habit-series-color:${escapeHtml(habitColor)}"><div class="dashboard-habit-row-head"><span title="${escapeHtml(item.habit.title)}">${escapeHtml(item.habit.title)}</span><strong>${item.percent}%</strong></div><div class="progress-track dashboard-habit-track"><span class="progress-fill" style="width:${item.percent}%"></span></div><small>${item.completed}/${item.expected} registros · ${item.habit.frequency === "weekly" ? "Semanal" : item.habit.frequency === "weekdays" ? "Lunes a viernes" : "Diario"}</small></div>`;
    }).join("") || `<div class="empty-state compact-empty">No hay hábitos programados para esta semana.</div>`;
  }

  async function prepareAvatarImage(file) {
    if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Elige una imagen PNG, JPG o WEBP.");
    }
    if (file.size > AVATAR_MAX_BYTES) throw new Error("La imagen supera el límite de 5 MB.");
    if (typeof createImageBitmap !== "function") throw new Error("Tu navegador no permite procesar esta imagen. Prueba con una versión actualizada.");
    const bitmap = await createImageBitmap(file);
    const maxSide = 512;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: true });
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob) throw new Error("No se pudo procesar la imagen seleccionada.");
    return blob;
  }

  function setAvatarBusy(busy) {
    $("#avatar-file").disabled = busy;
    $("#avatar-remove").disabled = busy;
    if (busy) $("#avatar-save-status").textContent = "Actualizando imagen…";
  }

  async function uploadAvatar(file) {
    if (!file) return;
    setAvatarBusy(true);
    try {
      const imageBlob = await prepareAvatarImage(file);
      const path = `${state.user.id}/avatar.webp`;
      const oldPath = state.user?.user_metadata?.avatar_path || null;
      const { error: uploadError } = await db.storage.from(AVATAR_BUCKET).upload(path, imageBlob, {
        contentType: "image/webp", upsert: true, cacheControl: "3600"
      });
      if (uploadError) throw uploadError;
      const metadata = { ...(state.user.user_metadata || {}), avatar_path: path, avatar_emoji: null, avatar_color: null };
      const { data, error } = await db.auth.updateUser({ data: metadata });
      if (error) throw error;
      state.user = data.user;
      if (oldPath && oldPath !== path) await db.storage.from(AVATAR_BUCKET).remove([oldPath]);
      await refreshAvatarUrl();
      $("#avatar-save-status").textContent = "Imagen de perfil guardada en tu cuenta.";
      setNotice("Imagen de perfil actualizada.");
    } catch (error) {
      $("#avatar-save-status").textContent = error.message || "No se pudo guardar la imagen.";
      handleError(error);
    } finally {
      $("#avatar-file").value = "";
      setAvatarBusy(false);
    }
  }

  async function resetAvatar() {
    const oldPath = state.user?.user_metadata?.avatar_path || null;
    if (!oldPath) { setNotice("Ya estás usando el avatar predeterminado.", "info"); return; }
    setAvatarBusy(true);
    try {
      const metadata = { ...(state.user.user_metadata || {}), avatar_path: null, avatar_emoji: null, avatar_color: null };
      const { data, error } = await db.auth.updateUser({ data: metadata });
      if (error) throw error;
      state.user = data.user;
      state.avatarUrl = null;
      renderAvatarImage();
      const { error: removeError } = await db.storage.from(AVATAR_BUCKET).remove([oldPath]);
      if (removeError) console.warn("La imagen anterior no se pudo eliminar del almacenamiento:", removeError);
      $("#avatar-save-status").textContent = "Avatar predeterminado restaurado.";
      setNotice("Avatar predeterminado restaurado.");
    } catch (error) {
      $("#avatar-save-status").textContent = "No se pudo restaurar el avatar.";
      handleError(error);
    } finally { setAvatarBusy(false); }
  }

  const PROJECT_TIER_LABELS = {
    standard: "Proyecto", advanced: "Avanzado", expert: "Experto", legendary: "Legendario"
  };

  function getProjectSteps(projectId) {
    return state.projectSteps.filter(step => step.project_id === projectId)
      .sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
  }

  function renderProjects() {
    const host = $("#project-list");
    if (!host) return;
    const projectXp = state.xpEvents.filter(event => ["project_step", "project_completion"].includes(event.source_type))
      .reduce((sum, event) => sum + Number(event.xp_amount || 0), 0);
    const activeCount = state.projects.filter(project => {
      const steps = getProjectSteps(project.id);
      return !steps.length || steps.some(step => !step.completed_at);
    }).length;
    $("#project-overview-count").textContent = state.projects.length.toLocaleString("es-CL");
    $("#project-overview-active").textContent = activeCount.toLocaleString("es-CL");
    $("#project-overview-xp").textContent = `${projectXp.toLocaleString("es-CL")} XP`;

    const sorted = [...state.projects].sort((a, b) => {
      const aDone = getProjectSteps(a.id).every(step => Boolean(step.completed_at));
      const bDone = getProjectSteps(b.id).every(step => Boolean(step.completed_at));
      return Number(aDone) - Number(bDone) || new Date(b.created_at) - new Date(a.created_at);
    });
    host.innerHTML = sorted.map(project => {
      const category = state.categories.find(item => item.id === project.category_id) || null;
      const steps = getProjectSteps(project.id);
      const completed = steps.filter(step => Boolean(step.completed_at)).length;
      const allDone = steps.length > 0 && completed === steps.length;
      const percent = steps.length ? Math.round((completed / steps.length) * 100) : 0;
      const stepIds = new Set(steps.map(step => step.id));
      const earnedStepXp = state.xpEvents
        .filter(event => event.source_type === "project_step" && stepIds.has(event.source_id))
        .reduce((sum, event) => sum + Number(event.xp_amount || 0), 0);
      const rewardClaimed = Boolean(project.bonus_awarded_at);
      const totalPossible = steps.reduce((sum, step) => sum + Number(step.xp_reward || 0), 0) + Number(project.completion_xp || 0);
      const stepMarkup = steps.map(step => `<label class="project-step-row ${step.completed_at ? "is-complete" : ""}">
        <input type="checkbox" data-project-step="${step.id}" data-project-id="${project.id}" ${step.completed_at ? "checked" : ""}>
        <span class="project-step-copy"><strong>${escapeHtml(step.title)}</strong>${step.description ? `<small>${escapeHtml(step.description)}</small>` : ""}</span>
        <strong class="project-step-reward">+${Number(step.xp_reward).toLocaleString("es-CL")} XP</strong>
      </label>`).join("");
      return `<article class="panel project-card category-themed" style="${categoryStyle(category)}" data-project-id="${project.id}">
        <div class="project-card-top"><div class="project-badges">${categoryRibbon(category)}<span class="project-tier-badge tier-${escapeHtml(project.difficulty_tier)}">${PROJECT_TIER_LABELS[project.difficulty_tier] || "Proyecto"}</span></div><div class="project-card-actions"><button class="icon-button" type="button" data-project-action="edit" title="Editar proyecto" aria-label="Editar proyecto">✎</button><button class="icon-button danger-text" type="button" data-project-action="delete" title="Eliminar proyecto" aria-label="Eliminar proyecto">×</button></div></div>
        <div class="project-card-title-row"><div><h3>${escapeHtml(project.title)}</h3>${project.description ? `<p>${escapeHtml(project.description)}</p>` : ""}</div><span class="project-completion-mark ${allDone ? "is-done" : ""}">${allDone ? "✓" : `${percent}%`}</span></div>
        <div class="project-progress-heading"><strong>${completed}/${steps.length} etapas</strong><span>${earnedStepXp.toLocaleString("es-CL")} XP de etapas</span></div>
        <div class="progress-track project-progress-track"><span class="progress-fill" style="width:${percent}%"></span></div>
        <div class="project-steps-list">${stepMarkup}</div>
        <div class="project-reward-footer"><div><small>Recompensa de cierre</small><strong>+${Number(project.completion_xp).toLocaleString("es-CL")} XP</strong>${rewardClaimed ? `<span class="project-reward-status claimed">Acreditada</span>` : `<span class="project-reward-status">Pendiente</span>`}</div><div class="project-total-reward"><small>Potencial total</small><strong>${totalPossible.toLocaleString("es-CL")} XP</strong></div></div>
        ${allDone ? `<div class="project-done-banner">${rewardClaimed ? "Proyecto completado · recompensa recibida" : "Etapas completadas"}</div>` : ""}
      </article>`;
    }).join("") || `<div class="empty-state project-empty"><strong>Todavía no tienes proyectos.</strong><span>Crea uno como “Preparar pie de limón” o “Construir una página de gestión” y divídelo en etapas.</span><button type="button" class="primary" id="project-empty-create">Crear primer proyecto</button></div>`;
  }

  function addProjectStepEditorRow(step = {}) {
    const host = $("#project-steps-editor");
    if (!host) return;
    const index = host.querySelectorAll("[data-project-step-row]").length + 1;
    const row = document.createElement("div");
    row.className = "project-step-editor-row";
    row.dataset.projectStepRow = "true";
    row.dataset.stepId = step.id || "";
    const xpInputLock = step.xp_awarded
      ? 'disabled title="La XP de esta etapa ya fue acreditada y no se puede modificar"'
      : "";
    const removeStepLock = step.xp_awarded
      ? 'disabled title="No se puede eliminar una etapa cuya XP ya fue acreditada"'
      : "";
    row.innerHTML = `<div class="project-step-editor-number">${index}</div><label>Etapa<input type="text" data-project-step-title maxlength="120" required placeholder="Ej. Comprar ingredientes" value="${escapeHtml(step.title || "")}"></label><label>XP<input type="number" data-project-step-xp min="1" max="5000" step="1" required value="${Number(step.xp_reward || 25)}" ${xpInputLock}></label><button type="button" class="icon-button danger-text" data-remove-project-step aria-label="Eliminar etapa" title="Eliminar etapa" ${removeStepLock}>×</button>`;
    host.append(row);
    updateProjectXpPreview();
  }

  function updateProjectXpPreview() {
    const stepXp = $$("[data-project-step-xp]", $("#project-steps-editor") || document)
      .reduce((sum, input) => sum + Math.max(0, Number(input.value) || 0), 0);
    const bonus = Number($("#project-completion-xp")?.value || 0);
    const host = $("#project-xp-preview");
    if (host) host.textContent = `Potencial del proyecto: ${stepXp.toLocaleString("es-CL")} XP en etapas + ${bonus.toLocaleString("es-CL")} XP al finalizar = ${(stepXp + bonus).toLocaleString("es-CL")} XP.`;
    const rows = $$("[data-project-step-row]", $("#project-steps-editor") || document);
    rows.forEach((row, index) => { const number = row.querySelector(".project-step-editor-number"); if (number) number.textContent = String(index + 1); });
  }

  function openProject(project = null) {
    const form = $("#project-form");
    form.reset();
    form.elements.id.value = project?.id || "";
    form.elements.title.value = project?.title || "";
    form.elements.description.value = project?.description || "";
    form.elements.category_id.value = project?.category_id || "";
    form.elements.difficulty_tier.value = project?.difficulty_tier || "advanced";
    form.elements.completion_xp.value = String(project?.completion_xp ?? 250);
    const projectStepIds = project ? new Set(getProjectSteps(project.id).map(step => step.id)) : new Set();
    const projectStarted = Boolean(project && state.xpEvents.some(event =>
      (event.source_type === "project_step" && projectStepIds.has(event.source_id)) ||
      (event.source_type === "project_completion" && event.source_id === project.id)
    ));
    form.elements.category_id.disabled = projectStarted;
    form.elements.difficulty_tier.disabled = projectStarted;
    form.elements.completion_xp.disabled = projectStarted;
    $("#project-dialog-title").textContent = project ? "Editar proyecto" : "Crear proyecto";
    $("#project-save-button").textContent = project ? "Guardar cambios" : "Crear proyecto";
    $("#project-steps-editor").innerHTML = "";
    if (project) getProjectSteps(project.id).forEach(step => addProjectStepEditorRow({
      ...step,
      xp_awarded: state.xpEvents.some(event => event.source_type === "project_step" && event.source_id === step.id)
    }));
    else {
      addProjectStepEditorRow({ title: "", xp_reward: 25 });
      addProjectStepEditorRow({ title: "", xp_reward: 25 });
      addProjectStepEditorRow({ title: "", xp_reward: 25 });
    }
    updateProjectXpPreview();
    openDialog("project-dialog");
  }

  async function saveProject(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const rows = $$("[data-project-step-row]", $("#project-steps-editor"));
    const steps = rows.map(row => ({
      id: row.dataset.stepId || null,
      title: row.querySelector("[data-project-step-title]").value.trim(),
      xp_reward: Number(row.querySelector("[data-project-step-xp]").value)
    }));
    if (!form.elements.title.value.trim()) return setNotice("Escribe un nombre para el proyecto.", "error");
    if (!steps.length || steps.some(step => !step.title)) return setNotice("Completa el nombre de todas las etapas o elimina las filas vacías.", "error");
    if (steps.some(step => !Number.isInteger(step.xp_reward) || step.xp_reward < 1 || step.xp_reward > 5000)) return setNotice("La XP de cada etapa debe estar entre 1 y 5.000.", "error");
    const completionXp = Number(form.elements.completion_xp.value);
    if (!Number.isInteger(completionXp) || completionXp < 1 || completionXp > 10000) return setNotice("La recompensa final debe estar entre 1 y 10.000 XP.", "error");
    const button = $("#project-save-button");
    button.disabled = true;
    const original = button.textContent;
    button.textContent = "Guardando…";
    try {
      const { error } = await db.rpc("save_personal_project", {
        p_project_id: form.elements.id.value || null,
        p_title: form.elements.title.value.trim(),
        p_description: form.elements.description.value.trim(),
        p_category_id: form.elements.category_id.value || null,
        p_difficulty_tier: form.elements.difficulty_tier.value,
        p_completion_xp: completionXp,
        p_steps: steps
      });
      if (error) throw error;
      closeDialog("project-dialog");
      setNotice(form.elements.id.value ? "Proyecto actualizado." : "Proyecto creado.");
      await loadData();
    } catch (error) {
      handleError(error);
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  }

  async function toggleProjectStep(projectId, stepId, completed) {
    try {
      if (completed) {
        const { data, error } = await db.rpc("complete_personal_project_step", { p_step_id: stepId, p_local_date: todayISO() });
        if (error) throw error;
        const stepXp = Number(data?.step_xp || 0);
        const bonusXp = Number(data?.bonus_xp || 0);
        const parts = [];
        if (stepXp) parts.push(`+${stepXp} XP por la etapa`);
        if (bonusXp) parts.push(`+${bonusXp} XP por finalizar el proyecto`);
        setNotice(parts.length ? parts.join(" · ") : "La etapa ya estaba registrada; no se duplicó la experiencia.");
      } else {
        const { error } = await db.rpc("reopen_personal_project_step", { p_step_id: stepId });
        if (error) throw error;
        setNotice("Etapa reabierta. La XP ya obtenida se conserva y la recompensa final no se repite.", "info");
      }
      await loadData();
    } catch (error) {
      handleError(error);
      await loadData();
    }
  }

  async function deleteProject(project) {
    if (!confirm(`¿Eliminar el proyecto “${project.title}”? Las XP ya obtenidas se conservarán en tu historial, pero se eliminarán sus etapas.`)) return;
    try {
      const { error } = await db.from("personal_projects").delete().eq("id", project.id);
      if (error) throw error;
      setNotice("Proyecto eliminado. Tu experiencia anterior se conserva.");
      await loadData();
    } catch (error) { handleError(error); }
  }

  function renderProgress() {
    const taskEvents = state.xpEvents.filter(e => e.source_type === "task");
    const habitEvents = state.xpEvents.filter(e => e.source_type === "habit" || e.source_type === "penalty");
    $("#progress-task-count").textContent = taskEvents.length;
    $("#progress-habit-count").textContent = state.habitLogs.length;
    $("#progress-project-count").textContent = state.projects.length;
    renderCategorySkillBars("#progress-category-skills", false);
    $("#xp-history").innerHTML = state.xpEvents.map(event => {
      const penalty = event.source_type === "penalty" || Number(event.xp_amount) < 0;
      const sourceLabels = {
        task: "Tarea completada", habit: "Hábito registrado", penalty: "Límite excedido",
        project_step: "Etapa de proyecto completada", project_completion: "Proyecto finalizado"
      };
      const icons = { task: "✓", habit: "↻", penalty: "−", project_step: "◆", project_completion: "★" };
      const label = sourceLabels[event.source_type] || "Experiencia obtenida";
      const icon = icons[event.source_type] || "✧";
      const amount = Number(event.xp_amount || 0);
      const categoryName = event.category_snapshot || state.categories.find(item => item.id === event.category_id)?.name;
      const categoryText = categoryName ? ` · ${escapeHtml(categoryName)}` : "";
      return `<div class="history-row"><div class="history-symbol ${penalty ? "penalty" : event.source_type}">${icon}</div><div class="history-main"><strong>${escapeHtml(event.title_snapshot)}</strong><small>${label} · ${fmtDate(event.event_date)}${categoryText}</small></div><strong class="history-xp ${penalty ? "history-xp-penalty" : ""}">${amount > 0 ? "+" : ""}${amount} XP</strong></div>`;
    }).join("") || `<div class="empty-state">Todavía no has ganado experiencia. Completa una tarea, registra un hábito o inicia un proyecto.</div>`;
    renderAvatarImage();
  }

  function getMissionStreakData() {
    const byWeek = new Map(state.missionWeeks.map(item => [item.week_start, item]));
    const currentWeek = currentWeekStart();
    const current = byWeek.get(currentWeek);
    // La semana en curso aún no rompe una racha; se evalúa al finalizar el domingo.
    let cursor = current?.is_complete ? currentWeek : addDaysISO(currentWeek, -7);
    let currentStreak = 0;
    if (!getActiveMissionTemplate()) cursor = null;
    while (cursor && byWeek.get(cursor)?.is_complete) {
      currentStreak += 1;
      cursor = addDaysISO(cursor, -7);
    }
    const sorted = [...state.missionWeeks].sort((a, b) => a.week_start.localeCompare(b.week_start));
    let bestStreak = 0, run = 0, previous = null;
    for (const week of sorted) {
      if (week.is_complete) {
        run = previous && addDaysISO(previous.week_start, 7) === week.week_start ? run + 1 : 1;
        bestStreak = Math.max(bestStreak, run);
      } else run = 0;
      previous = week;
    }
    return { currentStreak, bestStreak };
  }

  function getAchievements() {
    const unlocked = new Map(state.achievements.map(item => [item.achievement_key, item.unlocked_at]));
    return ACHIEVEMENTS.map(item => ({ ...item, unlocked: unlocked.has(item.id), unlockedAt: unlocked.get(item.id) || null }));
  }

  function renderMissionProgressMarkup(mission, compact = false) {
    const habit = state.habits.find(item => item.id === mission.habit_id);
    const title = mission.title_snapshot || (habit ? missionTitle(habit.title) : "Misión semanal");
    const progress = Math.min(Number(mission.completed_count || 0), Number(mission.target_count || 1));
    const target = Number(mission.target_count || 1);
    const percent = Math.min(100, Math.round((progress / target) * 100));
    return `<div class="mission-title-row"><strong>${escapeHtml(title)}</strong><span class="mission-progress-count">${progress}/${target}</span></div>
      <div class="progress-track mission-progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>
      <div class="mission-progress-meta"><span>${percent}% completado</span><span>${mission.is_complete ? "Objetivo alcanzado" : `${Math.max(0, target-progress)} acciones restantes`}</span></div>${compact ? "" : `<p class="muted mission-detail-line">${escapeHtml(habit?.title || mission.title_snapshot)} · ${formatWeek(mission.week_start, mission.week_end)}</p>`}`;
  }

  function renderMissionSummary() {
    const host = $("#dashboard-mission-content");
    if (!host) return;
    const mission = getCurrentMission();
    if (!mission) {
      host.innerHTML = `<div class="mission-empty"><div><strong>Empieza con una meta alcanzable.</strong><p class="muted">Elige un hábito y decide cuántas veces quieres realizarlo esta semana.</p></div><button class="primary small" data-open-mission>Crear misión</button></div>`;
      return;
    }
    const status = mission.is_complete ? "Objetivo alcanzado" : "En curso";
    host.innerHTML = `${renderMissionProgressMarkup(mission, true)}<div class="mission-dashboard-footer"><span class="mission-status ${mission.is_complete ? "is-complete" : ""}">${status}</span><button class="text-button" data-view-link="missions">Revisar misión →</button></div>`;
  }

  function renderMissions() {
    const current = getCurrentMission();
    const title = $("#mission-current-title"), status = $("#mission-current-state"), desc = $("#mission-current-description");
    const progressHost = $("#mission-current-progress"), dates = $("#mission-current-dates"), emptyAction = $("#mission-empty-action");
    if (!current) {
      title.textContent = "Todavía no tienes una misión";
      status.textContent = "Sin configurar"; status.className = "mission-status";
      desc.textContent = getMissionEligibleHabits().length ? "Elige un hábito positivo y define cuántas veces quieres realizarlo esta semana." : "Primero crea un hábito positivo. Los hábitos a reducir se siguen por separado y no se convierten en misiones.";
      progressHost.innerHTML = `<div class="mission-unconfigured">${getMissionEligibleHabits().length ? "Tu misión aparecerá aquí cuando definas tu objetivo." : "Por ejemplo: leer 15 minutos o realizar tu rutina de movilidad."}</div>`;
      dates.textContent = "Semana actual"; emptyAction.textContent = getMissionEligibleHabits().length ? "Crear misión" : "Crear hábito positivo";
    } else {
      const linkedHabit = state.habits.find(item => item.id === current.habit_id);
      title.textContent = current.title_snapshot || (linkedHabit ? missionTitle(linkedHabit.title) : "Misión semanal");
      status.textContent = current.is_complete ? "Completada" : "En curso";
      status.className = `mission-status ${current.is_complete ? "is-complete" : ""}`;
      desc.textContent = current.is_complete ? "Objetivo alcanzado. Puedes descansar el resto de la semana o mantener tu ritmo." : `${current.target_count} registros durante esta semana. No necesitas cumplirlo todos los días.`;
      progressHost.innerHTML = renderMissionProgressMarkup(current, false);
      dates.textContent = formatWeek(current.week_start, current.week_end);
      emptyAction.textContent = "Ajustar próxima semana";
    }

    const streaks = getMissionStreakData();
    $("#mission-current-streak").textContent = streaks.currentStreak;
    $("#mission-best-streak").textContent = streaks.bestStreak;
    $("#mission-streak-caption").textContent = current
      ? (streaks.currentStreak
        ? `Llevas ${streaks.currentStreak} semana${streaks.currentStreak === 1 ? "" : "s"} exitosa${streaks.currentStreak === 1 ? "" : "s"} consecutiva${streaks.currentStreak === 1 ? "" : "s"}. La semana actual sigue abierta.`
        : "Completa tu primera misión semanal para iniciar una racha.")
      : (streaks.bestStreak ? `Tu mejor racha registrada es de ${streaks.bestStreak} semanas. Configura una nueva misión para retomar el ritmo.` : "Las semanas exitosas consecutivas mantienen tu racha.");

    const nextMedal = MISSION_MEDALS.find(medal => streaks.bestStreak < medal.threshold);
    const medalProgress = nextMedal ? Math.min(100, Math.round((streaks.currentStreak / nextMedal.threshold) * 100)) : 100;
    const medalHost = $("#mission-medal-progress");
    if (medalHost) {
      medalHost.innerHTML = `<div class="medal-progress-heading"><strong>${nextMedal ? `Siguiente medalla: ${nextMedal.icon} ${nextMedal.name}` : "Colección de medallas completada"}</strong><span>${nextMedal ? `${streaks.currentStreak}/${nextMedal.threshold} semanas` : "Diamante desbloqueado"}</span></div><div class="progress-track medal-progress-track"><span class="progress-fill" style="width:${medalProgress}%"></span></div><div class="medal-threshold-list">${MISSION_MEDALS.map(medal => `<span class="medal-threshold ${streaks.bestStreak >= medal.threshold ? "is-earned" : ""}" title="${medal.threshold} misiones consecutivas">${medal.icon}<small>${medal.threshold}</small></span>`).join("")}</div>`;
    }

    const history = [...state.missionWeeks].sort((a, b) => b.week_start.localeCompare(a.week_start)).slice(0, 12);
    $("#mission-history").innerHTML = history.map(item => {
      const isCurrent = item.week_start === currentWeekStart();
      const stateLabel = item.is_complete ? "Completada" : isCurrent ? "En curso" : "No alcanzada";
      const stateClass = item.is_complete ? "done" : isCurrent ? "active" : "missed";
      return `<div class="mission-history-row"><div class="mission-history-symbol ${stateClass}">${item.is_complete ? "✓" : isCurrent ? "◷" : "–"}</div><div class="mission-history-copy"><strong>${escapeHtml(item.title_snapshot)}</strong><small>${formatWeek(item.week_start, item.week_end)}</small></div><span class="mission-history-progress">${Math.min(item.completed_count, item.target_count)}/${item.target_count}</span><span class="mission-history-state ${stateClass}">${stateLabel}</span></div>`;
    }).join("") || `<div class="empty-state">Tu historial aparecerá después de configurar tu primera misión.</div>`;

    const achievements = getAchievements();
    const earned = achievements.filter(item => item.unlocked).length;
    $("#achievement-count").textContent = `${earned} / ${achievements.length}`;
    $("#achievement-grid").innerHTML = achievements.map(item => `<article class="achievement-card ${item.unlocked ? "is-unlocked" : "is-locked"}"><span class="achievement-icon">${item.icon}</span><div><strong>${item.title}</strong><p>${item.description}</p><small>${item.unlocked ? `Desbloqueado${item.unlockedAt ? ` · ${fmtDate(item.unlockedAt)}` : ""}` : "Por desbloquear"}</small></div></article>`).join("");
  }

  function renderMissionOptions() {
    const select = $("#mission-habit");
    if (!select) return;
    const active = getActiveMissionTemplate();
    const eligible = getMissionEligibleHabits();
    select.innerHTML = eligible.map(habit => `<option value="${habit.id}">${escapeHtml(habit.title)} · ${habitFrequencyLabel(habit)}</option>`).join("");
    if (active && eligible.some(item => item.id === active.habit_id)) select.value = active.habit_id;
    updateMissionTargetHint();
  }

  function updateMissionTargetHint() {
    const select = $("#mission-habit"), input = $("#mission-target");
    if (!select || !input) return;
    const habit = state.habits.find(item => item.id === select.value);
    const max = missionExpectedMax(habit);
    input.max = String(max);
    if (Number(input.value) > max) input.value = String(max);
    if (Number(input.value) < 1) input.value = "1";
    $("#mission-target-hint").textContent = habit?.frequency === "weekly"
      ? "Este hábito se programa una vez por semana; su objetivo máximo es 1 registro semanal."
      : habit?.frequency === "weekdays"
        ? "Este hábito se programa de lunes a viernes; puedes fijar una meta de 1 a 5 registros."
        : "Puedes elegir una meta flexible de 1 a 7 registros. No es necesario realizarlo todos los días.";
  }

  function openMissionDialog() {
    if (!getMissionEligibleHabits().length) {
      setView("habits"); setNotice("Crea primero un hábito positivo para convertirlo en una misión. Los hábitos a reducir no se usan como misión semanal.", "info");
      $("[data-open-habit]")?.click();
      return;
    }
    const active = getActiveMissionTemplate();
    $("#mission-form").reset();
    renderMissionOptions();
    if (active) {
      $("#mission-habit").value = active.habit_id;
      $("#mission-target").value = active.target_count;
    } else {
      const selected = getMissionEligibleHabits()[0];
      $("#mission-habit").value = selected.id;
      $("#mission-target").value = selected.frequency === "weekly" ? 1 : selected.frequency === "weekdays" ? 3 : 4;
    }
    updateMissionTargetHint();
    $("#mission-save-button").textContent = "Guardar objetivo";
    openDialog("mission-dialog");
  }

  async function saveMission(event) {
    event.preventDefault();
    const habit = state.habits.find(item => item.id === $("#mission-habit").value);
    const target = Number($("#mission-target").value);
    if (!habit) return setNotice("Selecciona un hábito válido.", "error");
    if (!Number.isInteger(target) || target < 1 || target > missionExpectedMax(habit)) return setNotice("La meta no coincide con la frecuencia del hábito.", "error");
    const active = getActiveMissionTemplate();
    const currentWeek = currentWeekStart();
    const currentSnapshotExists = Boolean(getCurrentMission());
    const effectiveStart = currentSnapshotExists ? addDaysISO(currentWeek, 7) : currentWeek;
    const previousWeek = addDaysISO(effectiveStart, -7);
    const saveButton = $("#mission-save-button");
    saveButton.disabled = true;
    try {
      const payload = {
        user_id: state.user.id, habit_id: habit.id, title: missionTitle(habit.title),
        target_count: target, starts_on: effectiveStart, ends_on: null
      };
      if (active && active.starts_on >= effectiveStart) {
        // Si la plantilla ya estaba programada para el lunes siguiente, se edita sin crear otra versión.
        const { error } = await db.from("personal_mission_templates").update({ habit_id: habit.id, title: payload.title, target_count: target, starts_on: effectiveStart, ends_on: null }).eq("id", active.id);
        if (error) throw error;
      } else {
        if (active) {
          const { error } = await db.from("personal_mission_templates").update({ ends_on: previousWeek }).eq("id", active.id);
          if (error) throw error;
        }
        const { error } = await db.from("personal_mission_templates").insert(payload);
        if (error) throw error;
      }
      closeDialog("mission-dialog");
      setNotice(currentSnapshotExists ? "Misión guardada. El nuevo objetivo comenzará la próxima semana." : "Misión semanal configurada.");
      await loadData();
    } catch (error) { handleError(error); await loadData(); }
    finally { saveButton.disabled = false; }
  }

  function getReviewWeekChoices() {
    const current = currentWeekStart();
    return Array.from({ length: 12 }, (_, index) => {
      const start = addDaysISO(current, -(index * 7));
      return { start, end: addDaysISO(start, 6) };
    });
  }

  function getMissionAdjustment() {
    const past = [...state.missionWeeks]
      .filter(item => item.week_start < currentWeekStart())
      .sort((a, b) => b.week_start.localeCompare(a.week_start));
    const lastTwo = past.slice(0, 2);
    const hasConsecutiveWeeks = lastTwo.length >= 2 && addDaysISO(lastTwo[1].week_start, 7) === lastTwo[0].week_start;
    const template = getActiveMissionTemplate();
    const habit = template ? state.habits.find(item => item.id === template.habit_id) : null;
    const max = missionExpectedMax(habit);
    if (hasConsecutiveWeeks && lastTwo.every(item => item.is_complete) && template && template.target_count < max) {
      return "Has alcanzado tus dos últimas misiones. Si el objetivo actual te resultó cómodo, puedes probar una repetición adicional la próxima semana. No es obligatorio aumentar la meta.";
    }
    if (hasConsecutiveWeeks && lastTwo.every(item => !item.is_complete)) {
      return "Las dos últimas metas quedaron pendientes. Considera reducir el objetivo en una repetición o cambiar el momento que activa el hábito. La idea es encontrar una meta sostenible.";
    }
    if (lastTwo.length && lastTwo[0].is_complete) {
      return "La última misión se cumplió. Mantén el mismo objetivo una semana más para confirmar que encaja con tu rutina antes de aumentarlo.";
    }
    if (lastTwo.length) {
      return "Observa qué parte de la rutina dificultó el objetivo. Mantén la meta o ajústala ligeramente; no necesitas compensar lo que no se hizo.";
    }
    return "Usa esta semana como referencia. Empieza con una meta pequeña y concreta, y deja que los registros te ayuden a calibrarla.";
  }

  function getSuccessStackSuggestion() {
    const completedWeeks = getReviewWeekChoices().filter(item => item.start < currentWeekStart()).slice(0, 3);
    if (completedWeeks.length < 3 || !state.habits.length) {
      return "Cuando un hábito se mantenga durante unas tres semanas, prueba añadir una acción conectada que puedas iniciar en menos de dos minutos.";
    }
    const stableHabit = state.habits.filter(habit => (habit.habit_type || "positive") === "positive").find(habit => completedWeeks.every(week => {
      const createdOn = habitCreatedOn(habit);
      const end = week.end;
      let expected = 0, completed = 0;
      if (habit.frequency === "weekly") {
        if (createdOn <= end) {
          expected = 1;
          completed = state.habitLogs.some(log => log.habit_id === habit.id && log.period_start === week.start && log.is_success !== false) ? 1 : 0;
        }
      } else {
        for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
          const day = fromLocalISO(week.start); day.setDate(day.getDate() + dayOffset);
          const iso = toLocalISO(day);
          const scheduled = habit.frequency === "daily" || (habit.frequency === "weekdays" && ![0, 6].includes(day.getDay()));
          if (!scheduled || iso < createdOn) continue;
          expected += 1;
          if (state.habitLogs.some(log => log.habit_id === habit.id && log.completed_on === iso && log.is_success !== false)) completed += 1;
        }
      }
      const minimumExpected = habit.frequency === "weekly" ? 1 : habit.frequency === "weekdays" ? 3 : 5;
      return expected >= minimumExpected && (completed / expected) >= 0.8;
    }));
    return stableHabit
      ? `“${stableHabit.title}” muestra constancia durante las últimas tres semanas. Podrías conectar después una acción breve (1–2 minutos), en el mismo lugar o momento, sin añadirla como una obligación grande.`
      : "Todavía no hay un hábito con tres semanas estables. Mantén el foco en la rutina actual antes de añadir otra conducta.";
  }

  function renderWeeklyReview() {
    const select = $("#review-week-select");
    if (!select) return;
    const choices = getReviewWeekChoices();
    if (!state.reviewWeekStart || !choices.some(item => item.start === state.reviewWeekStart)) {
      state.reviewWeekStart = addDaysISO(currentWeekStart(), -7);
    }
    const previousValue = state.reviewWeekStart;
    select.innerHTML = choices.map(item => {
      const label = item.start === currentWeekStart() ? `Semana actual · ${formatWeek(item.start, item.end)}` : formatWeek(item.start, item.end);
      return `<option value="${item.start}">${label}</option>`;
    }).join("");
    select.value = choices.some(item => item.start === previousValue) ? previousValue : choices[0].start;
    state.reviewWeekStart = select.value;

    const weekStart = state.reviewWeekStart;
    const weekEnd = addDaysISO(weekStart, 6);
    const series = buildHabitWeeklySeries(12).find(item => item.weekStart === weekStart) || { expected: 0, completed: 0, percent: null };
    const tasksCompleted = state.tasks.filter(task => task.completed_at).filter(task => {
      const day = localDateFromTimestamp(task.completed_at);
      return day >= weekStart && day <= weekEnd;
    }).length;
    const xpTotal = state.xpEvents.filter(event => event.event_date >= weekStart && event.event_date <= weekEnd)
      .reduce((sum, event) => sum + Number(event.xp_amount || 0), 0);
    const mission = state.missionWeeks.find(item => item.week_start === weekStart) || null;
    const currentWeek = weekStart === currentWeekStart();

    $("#review-habit-rate").textContent = series.percent === null ? "—" : `${series.percent}%`;
    $("#review-habit-detail").textContent = series.expected ? `${series.completed} de ${series.expected} registros programados` : "Sin hábitos programados";
    $("#review-task-count").textContent = String(tasksCompleted);
    $("#review-xp-total").textContent = `${xpTotal} XP`;
    $("#review-mission-state").textContent = !mission ? "Sin misión" : mission.is_complete ? "Completada" : currentWeek ? "En curso" : "No alcanzada";
    $("#review-mission-detail").textContent = mission ? `${mission.completed_count}/${mission.target_count} · ${escapeHtml(mission.title_snapshot || "Misión semanal")}` : "No había una misión configurada.";

    const insightTitle = $("#review-insight-title");
    const insightCopy = $("#review-insight-copy");
    if (!series.expected) {
      insightTitle.textContent = "Todavía no hay una línea de base";
      insightCopy.textContent = "Crea un hábito pequeño y específico. Durante una o dos semanas observa qué tan fácil resulta cumplirlo antes de fijar una meta exigente.";
    } else if (series.percent >= 80) {
      insightTitle.textContent = "Tu rutina está encontrando su ritmo";
      insightCopy.textContent = `Cumpliste ${series.percent}% de los registros programados. Conserva lo que te ayudó a lograrlo y evita cambiar demasiadas cosas a la vez.`;
    } else if (series.percent >= 50) {
      insightTitle.textContent = "Hay una base sobre la que trabajar";
      insightCopy.textContent = `Completaste ${series.completed} de ${series.expected} registros. Revisa qué días o momentos facilitaron la actividad y cuáles la hicieron más difícil.`;
    } else {
      insightTitle.textContent = "La semana aporta información útil";
      insightCopy.textContent = `Se completó el ${series.percent}% de lo programado. Prueba un disparador más claro, reduce el primer paso o ajusta la frecuencia a tu rutina real.`;
    }
    $("#review-adjustment-copy").textContent = getMissionAdjustment();
    $("#review-stacking-copy").textContent = getSuccessStackSuggestion();
    const saved = state.weeklyReviews.find(item => item.week_start === weekStart);
    $("#review-what-worked").value = saved?.what_worked || "";
    $("#review-obstacle").value = saved?.obstacle || "";
    $("#review-next-adjustment").value = saved?.next_adjustment || "";
    $("#review-save-status").textContent = saved?.updated_at ? `Última actualización: ${fmtDateTime(saved.updated_at)}` : "Todavía no has guardado apuntes para esta semana.";
    $("#review-edit-mission").disabled = !state.habits.length;
  }

  async function saveWeeklyReview(event) {
    event.preventDefault();
    const button = $("#review-save-button");
    const payload = {
      user_id: state.user.id,
      week_start: state.reviewWeekStart,
      what_worked: $("#review-what-worked").value.trim(),
      obstacle: $("#review-obstacle").value.trim(),
      next_adjustment: $("#review-next-adjustment").value.trim()
    };
    button.disabled = true;
    try {
      const { data, error } = await db.from("personal_weekly_reviews")
        .upsert(payload, { onConflict: "user_id,week_start" }).select().single();
      if (error) throw error;
      state.weeklyReviews = [data, ...state.weeklyReviews.filter(item => item.week_start !== data.week_start)];
      $("#review-save-status").textContent = `Guardado: ${fmtDateTime(data.updated_at)}`;
      setNotice("Revisión semanal guardada.");
    } catch (error) { handleError(error); }
    finally { button.disabled = false; }
  }

  function renderDailyJournal() {
    const dateInput = $("#daily-journal-date");
    if (!dateInput) return;
    if (!dateInput.value) dateInput.value = state.journalSelectedDate || todayISO();
    state.journalSelectedDate = dateInput.value;
    const entry = state.dailyJournalEntries.find(item => item.entry_date === state.journalSelectedDate) || null;
    $("#daily-journal-title").value = entry?.title || "";
    $("#daily-journal-content").value = entry?.content || "";
    $("#daily-journal-status").textContent = entry?.updated_at
      ? `Última actualización: ${fmtDateTime(entry.updated_at)}`
      : "Sin entrada guardada para este día. Puedes escribir una nota breve o extensa.";
    const history = state.dailyJournalEntries.slice(0, 12);
    $("#daily-journal-history").innerHTML = history.map(item => {
      const preview = String(item.content || "").replace(/\s+/g, " ").trim();
      const title = item.title?.trim() || "Entrada del día";
      return `<button type="button" class="journal-history-entry ${item.entry_date === state.journalSelectedDate ? "is-selected" : ""}" data-journal-date="${item.entry_date}"><span class="journal-history-date">${fmtDate(item.entry_date)}</span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(preview.slice(0, 110))}${preview.length > 110 ? "…" : ""}</small></button>`;
    }).join("") || `<div class="empty-state">Tus notas diarias aparecerán aquí. Puedes empezar con la de hoy.</div>`;
  }

  async function saveDailyJournal(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $("#daily-journal-save");
    const entryDate = $("#daily-journal-date").value;
    const content = $("#daily-journal-content").value.trim();
    if (!entryDate) return setNotice("Selecciona la fecha de la entrada.", "error");
    if (!content) return setNotice("Escribe un mensaje antes de guardar.", "error");
    const payload = {
      user_id: state.user.id,
      entry_date: entryDate,
      title: $("#daily-journal-title").value.trim(),
      content
    };
    button.disabled = true;
    const previousLabel = button.textContent;
    button.textContent = "Guardando…";
    try {
      const { data, error } = await db.from("personal_daily_journal")
        .upsert(payload, { onConflict: "user_id,entry_date" }).select().single();
      if (error) throw error;
      state.dailyJournalEntries = [data, ...state.dailyJournalEntries.filter(item => item.entry_date !== data.entry_date)]
        .sort((a, b) => b.entry_date.localeCompare(a.entry_date));
      renderDailyJournal();
      setNotice("Entrada del diario guardada.");
    } catch (error) {
      handleError(error);
    } finally {
      button.disabled = false;
      button.textContent = previousLabel;
    }
  }

  function renderAll() {
    renderTopbar(); renderCategoryOptions(); renderLevel(); renderDashboard(); renderTasks(); renderProjects(); renderHabits(); renderProgress();
    renderHabitChartOptions();
    renderHabitChart("#dashboard-habit-chart", "#dashboard-habit-chart-summary", "#dashboard-chart-range", "#dashboard-chart-habit", "#dashboard-chart-category");
    renderMissionSummary(); renderMissions(); renderMissionOptions(); renderWeeklyReview(); renderDailyJournal();
  }

  function openDialog(id) { const dialog = document.getElementById(id); if (dialog && !dialog.open) dialog.showModal(); }
  function closeDialog(id) { const dialog = document.getElementById(id); if (dialog?.open) dialog.close(); }
  function resetTaskForm() { $("#task-form").reset(); $("#task-form").elements.id.value = ""; $("#task-dialog-title").textContent = "Crear tarea"; $("#task-xp-hint").textContent = "La experiencia se entrega una sola vez al completar la tarea."; }
  function openTask(task = null) {
    const form = $("#task-form"); form.reset(); form.elements.id.value = task?.id || "";
    $("#task-dialog-title").textContent = task ? "Editar tarea" : "Crear tarea";
    form.elements.title.value = task?.title || ""; form.elements.description.value = task?.description || "";
    form.elements.due_date.value = task?.due_date || ""; form.elements.due_time.value = task?.due_time ? String(task.due_time).slice(0, 5) : ""; form.elements.category_id.value = task?.category_id || "";
    form.elements.steps.value = getTaskSubtasks(task).map(step => step.title || "").join("\n");
    form.elements.difficulty_stars.value = String(getStars(task?.difficulty_stars ?? task?.difficulty));
    updateTaskXpHint(); openDialog("task-dialog");
  }
  function updateTaskXpHint() { const value = Number($("#task-difficulty").value); $("#task-xp-hint").textContent = `Dificultad ${value}/5 estrellas. Al completar esta misión recibirás ${xpForTask(value)} XP, una sola vez.`; }
  function openHabit(habit = null) {
    const form = $("#habit-form"); form.reset(); form.elements.id.value = habit?.id || "";
    $("#habit-dialog-title").textContent = habit ? "Editar hábito" : "Crear hábito";
    form.elements.title.value = habit?.title || ""; form.elements.description.value = habit?.description || "";
    form.elements.category_id.value = habit?.category_id || "";
    form.elements.frequency.value = habit?.frequency || "daily"; form.elements.difficulty_stars.value = String(getStars(habit?.difficulty_stars ?? habit?.difficulty));
    form.elements.habit_type.value = habit?.habit_type || "positive";
    form.elements.tracking_mode.value = habit?.tracking_mode || "simple";
    form.elements.target_value.value = habit?.target_value ?? 10;
    form.elements.max_value.value = habit?.max_value ?? 60;
    form.elements.unit.value = habit?.unit || (habit?.habit_type === "negative" ? "minutos" : "repeticiones");
    form.elements.steps.value = getHabitSteps(habit?.id).map(step => step.title).join("\n");
    updateHabitConfigFields(); updateHabitXpHint(); openDialog("habit-dialog");
  }

  function updateHabitConfigFields() {
    const form = $("#habit-form");
    const type = form.elements.habit_type.value;
    const modeSelect = form.elements.tracking_mode;
    if (type === "negative") { modeSelect.value = "quantity"; modeSelect.disabled = true; }
    else modeSelect.disabled = false;
    const mode = modeSelect.value;
    const targetInput = form.elements.namedItem("target_value");
    const targetIsActive = type === "positive" && mode === "quantity";
    if (targetInput) {
      targetInput.required = targetIsActive;
      targetInput.disabled = !targetIsActive;
    }
    $("#habit-quantity-fields").hidden = !targetIsActive;
    $("#habit-negative-fields").hidden = type !== "negative";
    $("#habit-steps-fields").hidden = type !== "positive" || mode !== "checklist";
    $("#habit-unit-fields").hidden = mode !== "quantity";
    $("#habit-target-value-label").textContent = "Objetivo por registro";
    $("#habit-type-help").textContent = type === "negative"
      ? "Registra cuánto tiempo o cuántas veces ocurrió. Mantenerte dentro del límite suma XP; superarlo aplica una penalización pequeña."
      : "Elige una forma de registrar la actividad. Puedes empezar con un check y cambiar a cantidad o subtareas cuando lo necesites.";
  }

  function updateHabitXpHint() {
    const form = $("#habit-form");
    const xp = xpForHabit(Number(form.elements.difficulty_stars.value));
    const type = form.elements.habit_type.value;
    const mode = type === "negative" ? "quantity" : form.elements.tracking_mode.value;
    const text = type === "negative"
      ? `Mantenerte dentro del límite entrega hasta ${xp} XP. Superarlo descuenta 5 XP como máximo y nunca reduce tu saldo por debajo de 0.`
      : mode === "quantity"
        ? `Alcanzar el objetivo entrega ${xp} XP. Un registro parcial entrega experiencia proporcional al avance.`
        : mode === "checklist"
          ? `Completar todas las subtareas entrega ${xp} XP. Los avances parciales también suman experiencia proporcional.`
          : `Al registrar este hábito recibirás ${xp} XP, una vez por período.`;
    $("#habit-xp-hint").textContent = text;
  }

  function openHabitLog(habit) {
    if (!habit) return;
    state.currentLoggingHabitId = habit.id;
    const form = $("#habit-log-form"); form.reset();
    $("#habit-log-title").textContent = habit.title;
    $("#habit-log-frequency").textContent = `${habitFrequencyLabel(habit)} · ${habitTrackingLabel(habit)}`;
    const periodStart = habit.frequency === "weekly" ? currentWeekStart() : todayISO();
    const existingLog = state.habitLogs.find(log => log.habit_id === habit.id && log.period_start === periodStart) || null;
    $("#habit-log-simple").hidden = habit.tracking_mode !== "simple";
    $("#habit-log-quantity").hidden = habit.tracking_mode !== "quantity";
    $("#habit-log-checklist").hidden = habit.tracking_mode !== "checklist";
    const quantityLogInput = $("#habit-log-quantity-value");
    quantityLogInput.required = habit.tracking_mode === "quantity";
    quantityLogInput.disabled = habit.tracking_mode !== "quantity";
    $("#habit-log-quantity-caption").textContent = habit.habit_type === "negative" ? `Cantidad registrada (${habit.unit || "unidades"})` : `Cantidad realizada (${habit.unit || "unidades"})`;
    $("#habit-log-quantity-value").value = existingLog?.quantity_value ?? "";
    $("#habit-log-quantity-value").min = "0";
    $("#habit-log-quantity-hint").textContent = habit.habit_type === "negative"
      ? `Límite permitido: ${Number(habit.max_value).toLocaleString("es-CL")} ${habit.unit || "unidades"}. El valor puede ser igual al límite.`
      : `Objetivo: ${Number(habit.target_value).toLocaleString("es-CL")} ${habit.unit || "unidades"}. Si haces menos, quedará registrado como avance parcial.`;
    if (habit.tracking_mode === "checklist") {
      const previousRows = state.habitLogSteps.filter(item => item.habit_log_id === existingLog?.id && item.is_checked);
      const previousChecked = new Set(previousRows.map(item => item.step_id).filter(Boolean));
      const previousTitles = new Set(previousRows.map(item => String(item.title_snapshot || "").trim().toLocaleLowerCase("es")));
      const steps = getHabitSteps(habit.id);
      $("#habit-log-checklist-items").innerHTML = steps.map(step => `<label class="habit-log-step"><input type="checkbox" value="${step.id}" ${previousChecked.has(step.id) || previousTitles.has(String(step.title).trim().toLocaleLowerCase("es")) ? "checked" : ""}><span>${escapeHtml(step.title)}</span></label>`).join("") || `<p class="muted">Este hábito no tiene subtareas configuradas. Edita el hábito para agregarlas.</p>`;
      $("#habit-log-save").disabled = steps.length === 0;
    } else {
      $("#habit-log-save").disabled = false;
    }
    $("#habit-log-save").textContent = existingLog ? "Actualizar registro" : "Guardar registro";
    if (habit.tracking_mode === "checklist") updateHabitChecklistProgress();
    openDialog("habit-log-dialog");
  }

  function updateHabitChecklistProgress() {
    const inputs = $$("#habit-log-checklist-items input[type=checkbox]");
    const total = inputs.length;
    const checked = inputs.filter(input => input.checked).length;
    const percent = total ? Math.round((checked / total) * 100) : 0;
    const complete = total > 0 && checked === total;
    const panel = $("#habit-log-checklist-progress");
    if (panel) {
      panel.innerHTML = `<div class="habit-checklist-progress-top"><strong>${checked} de ${total} subtareas</strong><span>${percent}%</span></div><div class="progress-track habit-checklist-progress-track"><span class="progress-fill" style="width:${percent}%"></span></div><small>${complete ? "Rutina completa: al guardar se completará el hábito." : "Marca las actividades que realizaste."}</small>`;
    }
    const button = $("#habit-log-save");
    if (button) {
      button.disabled = total === 0;
      button.textContent = complete ? "Completar hábito" : "Guardar avance";
    }
  }

  async function saveHabitLog(event) {
    event.preventDefault();
    const habit = state.habits.find(item => item.id === state.currentLoggingHabitId);
    if (!habit) return;
    let quantity = null;
    let checkedStepIds = [];
    if (habit.tracking_mode === "quantity") {
      const input = $("#habit-log-quantity-value");
      if (!input) return setNotice("No se encontró el campo de cantidad. Cierra y vuelve a abrir el registro.", "error");
      const raw = input.value.trim();
      if (raw === "" || !Number.isFinite(Number(raw)) || Number(raw) < 0) return setNotice("Ingresa una cantidad válida, igual o mayor que cero.", "error");
      quantity = Number(raw);
    }
    if (habit.tracking_mode === "checklist") {
      checkedStepIds = $$("#habit-log-checklist-items input:checked").map(input => input.value);
      if (!getHabitSteps(habit.id).length) return setNotice("Agrega subtareas antes de registrar este hábito.", "error");
    }
    const button = $("#habit-log-save");
    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = "Guardando…";
    try {
      const { data, error } = await db.rpc("record_personal_habit", {
        p_habit_id: habit.id,
        p_local_date: todayISO(),
        p_quantity: quantity,
        p_checked_step_ids: checkedStepIds
      });
      if (error) throw error;

      const delta = Number(data || 0);
      state.recentlyUpdatedHabitId = habit.id;
      closeDialog("habit-log-dialog");
      if (delta > 0) setNotice(`Registro guardado: +${delta} XP.`);
      else if (delta < 0) {
        const overLimit = habit.habit_type === "negative" && quantity !== null && quantity > Number(habit.max_value);
        setNotice(overLimit ? `Límite excedido: ${delta} XP. El registro quedó guardado.` : `Registro actualizado: ${delta} XP de ajuste.`, "info");
      } else setNotice("Registro guardado. No hubo cambios de XP en esta actualización.", "info");

      try {
        await loadData();
      } catch (refreshError) {
        console.error("El registro se guardó, pero no se pudo actualizar la vista:", refreshError);
        setNotice("El registro se guardó. Recarga la página para actualizar los datos visibles.", "info");
      }
    } catch (error) {
      // No se recarga la aplicación al fallar el RPC: el diálogo conserva los checks/cantidad
      // y el botón se libera inmediatamente para permitir corregir y volver a intentar.
      handleError(error);
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  }

  async function saveTask(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    const stars = Number(form.elements.difficulty_stars.value);
    const seenStepTitles = new Set();
    const stepTitles = form.elements.steps.value.split(/\r?\n/).map(item => item.trim()).filter(title => {
      const normalized = title.toLocaleLowerCase("es");
      if (!title || seenStepTitles.has(normalized)) return false;
      seenStepTitles.add(normalized);
      return true;
    });
    if (stepTitles.length > 12) return setNotice("Una tarea puede tener como máximo 12 subtareas.", "error");
    if (stepTitles.some(title => title.length > 120)) return setNotice("Cada subtarea debe tener como máximo 120 caracteres.", "error");
    const existingTask = id ? state.tasks.find(task => task.id === id) : null;
    const previousSteps = getTaskSubtasks(existingTask);
    const subtasks = stepTitles.map((title, index) => {
      const previous = previousSteps.find(step => String(step.title || "").toLocaleLowerCase("es") === title.toLocaleLowerCase("es"));
      return { title, is_completed: Boolean(previous?.is_completed), sort_order: index };
    });
    const dueDate = form.elements.due_date.value || null;
    const dueTime = form.elements.due_time.value || null;
    if (dueTime && !dueDate) return setNotice("Para asignar una hora, primero selecciona una fecha.", "error");
    const payload = {
      user_id: state.user.id,
      title: form.elements.title.value.trim(),
      description: form.elements.description.value.trim(),
      due_date: dueDate,
      due_time: dueTime,
      category_id: form.elements.category_id.value || null,
      difficulty_stars: stars,
      difficulty: legacyDifficultyForStars(stars),
      subtasks
    };
    if (!payload.title) return;
    const button = $("#task-save-button");
    button.disabled = true;
    try {
      const result = id
        ? await db.from("personal_tasks").update(payload).eq("id", id).select().single()
        : await db.from("personal_tasks").insert(payload).select().single();
      if (result.error) throw result.error;
      form.elements.id.value = result.data.id;
      closeDialog("task-dialog");
      setNotice(id ? "Tarea actualizada." : "Tarea creada.");
      await loadData();
    } catch (error) {
      handleError(error);
    } finally {
      button.disabled = false;
    }
  }

  function openCategory(category = null) {
    const form = $("#category-form");
    const dialog = $("#category-dialog");
    if (!form || !dialog) {
      setNotice("No se encontró el formulario de categorías. Recarga la página e inténtalo nuevamente.", "error");
      console.error("Falta #category-form o #category-dialog en index.html.");
      return;
    }

    // Usamos querySelector por nombre para evitar ambigüedades de propiedades
    // heredadas del formulario (por ejemplo, form.name o form.id).
    const idField = form.querySelector('[name="id"]');
    const nameField = form.querySelector('[name="name"]');
    const colorField = form.querySelector('[name="color"]');
    form.reset();
    idField.value = category?.id || "";
    nameField.value = category?.name || "";
    colorField.value = category?.color || DEFAULT_CATEGORY_COLOR;
    $("#category-dialog-title").textContent = category ? "Editar categoría" : "Nueva categoría";

    try {
      if (!dialog.open) dialog.showModal();
    } catch (error) {
      console.error("No se pudo abrir el diálogo de categorías:", error);
      setNotice("No se pudo abrir el formulario de categorías. Prueba recargando la página.", "error");
    }
  }

  async function saveCategory(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.querySelector('[name="id"]').value;
    const name = form.querySelector('[name="name"]').value.trim();
    const color = form.querySelector('[name="color"]').value || DEFAULT_CATEGORY_COLOR;
    if (!state.user?.id) return setNotice("Tu sesión no está disponible. Vuelve a iniciar sesión.", "error");
    if (!name) return setNotice("Escribe un nombre para la categoría.", "error");

    const payload = {
      user_id: state.user.id,
      name,
      color,
      sort_order: id ? (state.categories.find(item => item.id === id)?.sort_order ?? 0) : state.categories.length
    };
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = "Guardando…";
    try {
      const result = id
        ? await db.from("personal_categories").update({ name, color }).eq("id", id).select().single()
        : await db.from("personal_categories").insert(payload).select().single();
      if (result.error) {
        if (result.error.code === "23505") throw new Error("Ya existe una categoría con ese nombre.");
        throw result.error;
      }

      closeDialog("category-dialog");
      form.reset();
      setNotice(id ? "Categoría actualizada." : "Categoría creada.");
      try {
        await loadData();
      } catch (refreshError) {
        console.error("La categoría se guardó, pero no se pudo actualizar la vista:", refreshError);
        setNotice("La categoría se guardó. Recarga la página para actualizar las listas.", "info");
      }
    } catch (error) {
      handleError(error);
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
  async function saveHabit(event) {
    event.preventDefault(); const form = event.currentTarget; const id = form.elements.id.value;
    const habitType = form.elements.habit_type.value;
    const trackingMode = habitType === "negative" ? "quantity" : form.elements.tracking_mode.value;
    const unit = form.elements.unit.value.trim() || (habitType === "negative" ? "minutos" : "unidades");
    const targetInput = form.elements.namedItem("target_value");
    if (trackingMode === "quantity" && habitType === "positive" && !targetInput) return setNotice("No se encontró el objetivo de cantidad. Recarga la página e inténtalo de nuevo.", "error");
    const targetValue = trackingMode === "quantity" && habitType === "positive" ? Number(targetInput.value) : 1;
    const maxValue = habitType === "negative" ? Number(form.elements.max_value.value) : null;
    const stepTitles = trackingMode === "checklist" ? [...new Set(form.elements.steps.value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))] : [];
    if (trackingMode === "quantity" && habitType === "positive" && (!Number.isFinite(targetValue) || targetValue <= 0)) return setNotice("El objetivo debe ser mayor que cero.", "error");
    if (habitType === "negative" && (!Number.isFinite(maxValue) || maxValue < 0)) return setNotice("El límite máximo debe ser igual o mayor que cero.", "error");
    if (trackingMode === "checklist" && (stepTitles.length < 1 || stepTitles.length > 12)) return setNotice("Agrega entre 1 y 12 subtareas diferentes.", "error");
    if (stepTitles.some(step => step.length > 100)) return setNotice("Cada subtarea debe tener como máximo 100 caracteres.", "error");
    const payload = {
      user_id: state.user.id, title: form.elements.title.value.trim(), description: form.elements.description.value.trim(),
      category_id: form.elements.category_id.value || null,
      frequency: form.elements.frequency.value, difficulty_stars: Number(form.elements.difficulty_stars.value), difficulty: legacyDifficultyForStars(Number(form.elements.difficulty_stars.value)), is_active: true,
      habit_type: habitType, tracking_mode: trackingMode, target_value: targetValue, max_value: maxValue,
      unit, penalty_xp: 5
    };
    if (!payload.title) return;
    const saveButton = form.querySelector('button[type="submit"]'); saveButton.disabled = true;
    try {
      const result = id
        ? await db.from("personal_habits").update(payload).eq("id", id).select().single()
        : await db.from("personal_habits").insert(payload).select().single();
      if (result.error) throw result.error;
      const savedHabit = result.data;
      const { error: stepsError } = await db.rpc("replace_personal_habit_steps", { p_habit_id: savedHabit.id, p_titles: stepTitles });
      if (stepsError) throw stepsError;
      closeDialog("habit-dialog"); setNotice(id ? "Hábito actualizado." : "Hábito creado."); await loadData();
    } catch (error) { handleError(error); }
    finally { saveButton.disabled = false; }
  }

  async function toggleTask(task) {
    try {
      if (task.completed_at) {
        const { error } = await db.from("personal_tasks").update({ completed_at: null }).eq("id", task.id);
        if (error) throw error;
        setNotice("Tarea reabierta. La experiencia ya ganada se conserva.");
      } else {
        const { data, error } = await db.rpc("complete_personal_task", { p_task_id: task.id, p_local_date: todayISO() });
        if (error) throw error;
        setNotice(data > 0 ? `Tarea completada: +${data} XP.` : "Tarea completada. Esta tarea ya había entregado XP.");
      }
      await loadData();
    } catch (error) { handleError(error); await loadData(); }
  }
  async function toggleTaskSubtask(task, index, isCompleted) {
    const currentSteps = getTaskSubtasks(task);
    if (!Number.isInteger(index) || index < 0 || index >= currentSteps.length) return;
    const subtasks = currentSteps.map((step, stepIndex) => ({
      ...step,
      is_completed: stepIndex === index ? Boolean(isCompleted) : Boolean(step.is_completed),
      sort_order: stepIndex
    }));
    try {
      const { error } = await db.from("personal_tasks").update({ subtasks }).eq("id", task.id);
      if (error) throw error;
      await loadData();
    } catch (error) {
      handleError(error);
      await loadData();
    }
  }
  function completeHabit(habit) { openHabitLog(habit); }
  async function archiveTask(task) {
    try { const { error } = await db.from("personal_tasks").update({ archived_at: new Date().toISOString() }).eq("id", task.id); if (error) throw error; setNotice("Tarea archivada."); await loadData(); }
    catch (error) { handleError(error); }
  }
  async function restoreTask(task) {
    try { const { error } = await db.from("personal_tasks").update({ archived_at: null }).eq("id", task.id); if (error) throw error; setNotice("Tarea restaurada."); await loadData(); }
    catch (error) { handleError(error); }
  }
  async function deleteTask(task) {
    if (!confirm(`¿Eliminar definitivamente “${task.title}”? La experiencia obtenida anteriormente se conservará en el historial.`)) return;
    try { const { error } = await db.from("personal_tasks").delete().eq("id", task.id); if (error) throw error; setNotice("Tarea eliminada."); await loadData(); }
    catch (error) { handleError(error); }
  }
  async function deleteCategory(id) {
    const category = state.categories.find(item => item.id === id); if (!category) return;
    if (!confirm(`¿Eliminar la categoría “${category.name}”? Las tareas y hábitos asociados quedarán sin categoría. Sus registros no se eliminarán.`)) return;
    try { const { error } = await db.from("personal_categories").delete().eq("id", id); if (error) throw error; setNotice("Categoría eliminada."); await loadData(); }
    catch (error) { handleError(error); }
  }
  async function deleteHabit(habit) {
    if (!confirm(`¿Eliminar el hábito “${habit.title}”? Sus registros de experiencia anteriores se conservarán.`)) return;
    try { const { error } = await db.from("personal_habits").delete().eq("id", habit.id); if (error) throw error; setNotice("Hábito eliminado."); await loadData(); }
    catch (error) { handleError(error); }
  }

  function handleTaskAction(event) {
    const button = event.target.closest("[data-action]"); const row = event.target.closest("[data-task-id]");
    if (!button || !row) return;
    const task = state.tasks.find(item => item.id === row.dataset.taskId); if (!task) return;
    switch (button.dataset.action) {
      case "edit-task": openTask(task); break;
      case "archive-task": archiveTask(task); break;
      case "restore-task": restoreTask(task); break;
      case "delete-task": deleteTask(task); break;
    }
  }
  function handleHabitAction(event) {
    const button = event.target.closest("[data-action]"); const card = event.target.closest("[data-habit-id]");
    if (!button || !card) return;
    const habit = state.habits.find(item => item.id === card.dataset.habitId); if (!habit) return;
    if (button.dataset.action === "toggle-habit-chart") {
      const panel = card.querySelector("[data-habit-chart-panel]");
      if (!panel) return;
      const willExpand = panel.hidden;
      panel.hidden = !willExpand;
      button.setAttribute("aria-expanded", String(willExpand));
      button.textContent = willExpand ? "Ocultar evolución" : "Ver evolución";
      return;
    }
    if (button.dataset.action === "complete-habit" || button.dataset.action === "record-habit") completeHabit(habit);
    if (button.dataset.action === "edit-habit") openHabit(habit);
    if (button.dataset.action === "delete-habit") deleteHabit(habit);
  }

  function bindEvents() {
    $$(".nav-item").forEach(button => button.addEventListener("click", () => setView(button.dataset.view)));
    document.addEventListener("click", event => {
      const link = event.target.closest('[data-view-link]');
      if (!link) return;
      event.preventDefault();
      setView(link.dataset.viewLink);
    });
    $$('[data-open-task]').forEach(button => button.addEventListener("click", () => openTask()));
    $$('[data-open-habit]').forEach(button => button.addEventListener("click", () => openHabit()));
    $$('[data-close]').forEach(button => button.addEventListener("click", () => closeDialog(button.dataset.close)));
    // Delegación: cualquier botón con data-open-category abre el mismo formulario.
    // Así evitamos depender de IDs distintos según la sección desde donde se invoque.
    document.addEventListener("click", event => {
      const trigger = event.target.closest("[data-open-category]");
      if (!trigger) return;
      event.preventDefault();
      openCategory();
    });
    $("#task-form").addEventListener("submit", saveTask);
    $("#project-form").addEventListener("submit", saveProject);
    $("#project-create-open").addEventListener("click", () => openProject());
    $("#project-step-add").addEventListener("click", () => addProjectStepEditorRow());
    $("#project-steps-editor").addEventListener("click", event => {
      const remove = event.target.closest("[data-remove-project-step]");
      if (!remove) return;
      remove.closest("[data-project-step-row]")?.remove();
      updateProjectXpPreview();
    });
    $("#project-steps-editor").addEventListener("input", event => {
      if (event.target.matches("[data-project-step-xp]")) updateProjectXpPreview();
    });
    $("#project-completion-xp").addEventListener("input", updateProjectXpPreview);
    $("#project-difficulty").addEventListener("change", event => {
      const option = event.target.selectedOptions[0];
      $("#project-completion-xp").value = option?.dataset.bonus || "250";
      updateProjectXpPreview();
    });
    $("#project-list").addEventListener("click", event => {
      if (event.target.closest("#project-empty-create")) { openProject(); return; }
      const button = event.target.closest("[data-project-action]");
      if (!button) return;
      const projectId = button.closest("[data-project-id]")?.dataset.projectId;
      const project = state.projects.find(item => item.id === projectId);
      if (!project) return;
      if (button.dataset.projectAction === "edit") openProject(project);
      if (button.dataset.projectAction === "delete") deleteProject(project);
    });
    $("#project-list").addEventListener("change", event => {
      const checkbox = event.target.closest("[data-project-step]");
      if (!checkbox) return;
      toggleProjectStep(checkbox.dataset.projectId, checkbox.dataset.projectStep, checkbox.checked);
    });
    $("#category-form").addEventListener("submit", saveCategory);
    $("#habit-form").addEventListener("submit", saveHabit);
    $("#habit-log-form").addEventListener("submit", saveHabitLog);
    $("#habit-log-checklist-items").addEventListener("change", updateHabitChecklistProgress);
    $("#habit-checklist-select-all").addEventListener("click", () => { $$("#habit-log-checklist-items input[type=checkbox]").forEach(input => { input.checked = true; }); updateHabitChecklistProgress(); });
    $("#habit-checklist-clear").addEventListener("click", () => { $$("#habit-log-checklist-items input[type=checkbox]").forEach(input => { input.checked = false; }); updateHabitChecklistProgress(); });
    $("#task-difficulty").addEventListener("change", updateTaskXpHint);
    $("#habit-form").elements.difficulty_stars.addEventListener("change", updateHabitXpHint);
    $("#habit-form").elements.habit_type.addEventListener("change", () => { updateHabitConfigFields(); updateHabitXpHint(); });
    $("#habit-form").elements.tracking_mode.addEventListener("change", () => { updateHabitConfigFields(); updateHabitXpHint(); });
    $("#task-search").addEventListener("input", renderTasks);
    $("#task-filter").addEventListener("change", renderTasks);
    $("#task-category-filter").addEventListener("change", renderTasks);
    $("#habit-category-filter").addEventListener("change", renderHabits);
    $("#task-list").addEventListener("click", handleTaskAction);
    $("#category-strip").addEventListener("click", event => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const category = state.categories.find(item => item.id === button.dataset.categoryId);
      if (!category) return;
      if (button.dataset.action === "delete-category") deleteCategory(category.id);
      if (button.dataset.action === "edit-category") openCategory(category);
    });
    $("#habit-list").addEventListener("click", handleHabitAction);
    $("#dashboard-task-list").addEventListener("change", event => { const checkbox = event.target.closest('[data-action="toggle-task"]'); if (checkbox) { const row = checkbox.closest("[data-task-id]"); const task = state.tasks.find(item => item.id === row.dataset.taskId); if (task) toggleTask(task); } });
    $("#task-list").addEventListener("change", event => {
      const row = event.target.closest("[data-task-id]");
      if (!row) return;
      const task = state.tasks.find(item => item.id === row.dataset.taskId);
      if (!task) return;
      const subtaskCheckbox = event.target.closest('[data-action="toggle-task-step"]');
      if (subtaskCheckbox) {
        toggleTaskSubtask(task, Number(subtaskCheckbox.dataset.stepIndex), subtaskCheckbox.checked);
        return;
      }
      const checkbox = event.target.closest('[data-action="toggle-task"]');
      if (checkbox) toggleTask(task);
    });
    $("#dashboard-habit-list").addEventListener("click", handleHabitAction);
    $("#dashboard-chart-range").addEventListener("change", () => renderHabitChart("#dashboard-habit-chart", "#dashboard-habit-chart-summary", "#dashboard-chart-range", "#dashboard-chart-habit", "#dashboard-chart-category"));
    $("#dashboard-chart-habit").addEventListener("change", () => renderHabitChart("#dashboard-habit-chart", "#dashboard-habit-chart-summary", "#dashboard-chart-range", "#dashboard-chart-habit", "#dashboard-chart-category"));
    $("#dashboard-chart-category").addEventListener("change", () => { renderHabitChartOptions(); renderHabitChart("#dashboard-habit-chart", "#dashboard-habit-chart-summary", "#dashboard-chart-range", "#dashboard-chart-habit", "#dashboard-chart-category"); });
    $("#mission-config-open").addEventListener("click", openMissionDialog);
    $("#mission-empty-action").addEventListener("click", () => { if (!state.habits.length) { setView("habits"); $("[data-open-habit]")?.click(); } else openMissionDialog(); });
    $("#mission-form").addEventListener("submit", saveMission);
    $("#dashboard-mission-content").addEventListener("click", event => {
      if (event.target.closest("[data-open-mission]")) openMissionDialog();
    });
    $("#mission-habit").addEventListener("change", updateMissionTargetHint);
    $("#mission-target").addEventListener("input", updateMissionTargetHint);
    $("#avatar-file").addEventListener("change", event => uploadAvatar(event.target.files?.[0] || null));
    $("#avatar-remove").addEventListener("click", resetAvatar);
    $("#avatar").addEventListener("click", () => setView("progress"));
    $("#review-week-select").addEventListener("change", event => { state.reviewWeekStart = event.target.value; renderWeeklyReview(); });
    $("#weekly-review-form").addEventListener("submit", saveWeeklyReview);
    $("#daily-journal-form").addEventListener("submit", saveDailyJournal);
    $("#daily-journal-date").addEventListener("change", () => { state.journalSelectedDate = $("#daily-journal-date").value; renderDailyJournal(); });
    $("#daily-journal-history").addEventListener("click", event => {
      const entryButton = event.target.closest("[data-journal-date]");
      if (!entryButton) return;
      state.journalSelectedDate = entryButton.dataset.journalDate;
      $("#daily-journal-date").value = state.journalSelectedDate;
      renderDailyJournal();
    });
    $("#review-edit-mission").addEventListener("click", openMissionDialog);
    $("#logout-button").addEventListener("click", async () => { await db.auth.signOut(); location.replace("login.html"); });
    document.addEventListener("keydown", event => { if (event.key === "Escape") $$("dialog[open]").forEach(dialog => dialog.close()); });
  }

  async function initialize() {
    showGate("Comprobando tu sesión…", true);
    try {
      const user = await requireSession(); if (!user) return;
      bindEvents();
      await refreshAvatarUrl();
      await loadData();
      setView("dashboard");
      showGate("", false);
      db.auth.onAuthStateChange((event, session) => { if (event === "SIGNED_OUT" || !session) location.replace("login.html"); });
    } catch (error) {
      console.error(error); showGate(error.message || "No se pudo preparar tu espacio.", true);
      $("#app-gate-message").textContent = `${error.message || "Error de conexión."} Revisa las migraciones de tu versión instalada y, para esta actualización, ejecuta 03_migration_category_skills_projects.sql en Supabase.`;
    }
  }
  initialize();
})();
