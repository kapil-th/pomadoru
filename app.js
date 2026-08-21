const STORAGE_KEY = 'daymark.todo.v1';
const defaultSettings = { focus: 25, shortBreak: 5, longBreak: 15, sessionsPerCycle: 4 };
const defaultTimer = { phase: 'focus', remaining: 1500, isRunning: false, startedAt: null, completedSessions: 0, selectedTaskId: null };
let state = loadState();
let activeFilter = 'all';
let smartFilter = 'all';
let timerInterval;
let toastTimeout;

const $ = (selector) => document.querySelector(selector);
const taskDialog = $('#taskDialog');
const settingsDialog = $('#settingsDialog');

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) return { tasks: saved.tasks || [], settings: { ...defaultSettings, ...saved.settings }, timer: { ...defaultTimer, ...saved.timer } };
  } catch (error) { console.warn('Could not restore Pomadoru data.', error); }
  return { tasks: [], settings: { ...defaultSettings }, timer: { ...defaultTimer } };
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function uid() { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function escapeHtml(value = '') { return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character])); }
function formatDate(dateString) { if (!dateString) return ''; return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${dateString}T12:00:00`)); }
function isOverdue(task) { return task.dueDate && !task.completed && new Date(`${task.dueDate}T23:59:59`) < new Date(); }
function dateKey(date = new Date()) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-'); }
function isToday(task) { return task.dueDate === dateKey(); }
function isUpcoming(task) { return task.dueDate && task.dueDate > dateKey() && !isOverdue(task); }
function categoryClass(category = '') { const normalized = category.toLowerCase(); if (/learn|study|course/.test(normalized)) return 'category-learning'; if (/work|career|job|project/.test(normalized)) return 'category-work'; if (/personal|home|life/.test(normalized)) return 'category-personal'; if (/health|fitness|wellness/.test(normalized)) return 'category-health'; return 'category-other'; }
function showToast(message) { const toast = $('#toast'); toast.textContent = message; toast.classList.add('is-visible'); clearTimeout(toastTimeout); toastTimeout = setTimeout(() => toast.classList.remove('is-visible'), 2600); }

function render() {
  renderSummary();
  renderTasks();
  renderTimer();
}
function renderSummary() {
  const total = state.tasks.length; const completed = state.tasks.filter((task) => task.completed).length;
  $('#totalCount').textContent = total; $('#completedCount').textContent = completed; $('#allCount').textContent = total;
  $('#activeCount').textContent = total - completed; $('#doneCount').textContent = completed;
  $('#weekSessions').textContent = state.timer.completedSessions; $('#weekTasks').textContent = completed;
}
function getVisibleTasks() {
  const search = $('#searchInput').value.trim().toLowerCase();
  const sortBy = $('#sortSelect').value;
  return state.tasks.filter((task) => {
    const matchesFilter = activeFilter === 'all' || (activeFilter === 'active' && !task.completed) || (activeFilter === 'completed' && task.completed);
    const matchesSmartFilter = smartFilter === 'all' || (smartFilter === 'today' && isToday(task)) || (smartFilter === 'upcoming' && isUpcoming(task)) || (smartFilter === 'overdue' && isOverdue(task));
    const haystack = `${task.title} ${task.category} ${task.notes}`.toLowerCase();
    return matchesFilter && matchesSmartFilter && (!search || haystack.includes(search));
  }).sort((first, second) => {
    if (first.completed !== second.completed) return Number(first.completed) - Number(second.completed);
    if (sortBy === 'dueDate') return (first.dueDate || '9999').localeCompare(second.dueDate || '9999');
    if (sortBy === 'created') return second.createdAt - first.createdAt;
    const priority = { high: 0, medium: 1, low: 2 }; return priority[first.priority] - priority[second.priority] || second.createdAt - first.createdAt;
  });
}
function renderTasks() {
  const visibleTasks = getVisibleTasks(); const taskList = $('#taskList');
  const statusLabel = activeFilter === 'all' ? 'All tasks' : activeFilter === 'active' ? 'Active tasks' : 'Completed tasks';
  const smartLabel = smartFilter === 'all' ? '' : ` · ${smartFilter[0].toUpperCase()}${smartFilter.slice(1)}`;
  $('#listLabel').textContent = `${statusLabel}${smartLabel}`;
  if (!visibleTasks.length) { taskList.innerHTML = `<div class="empty-state"><strong>${state.tasks.length ? 'Nothing matches this view' : 'A clear desk awaits'}</strong><span>${state.tasks.length ? 'Try another filter or search term.' : 'Add your first task and make today count.'}</span></div>`; return; }
  taskList.innerHTML = visibleTasks.map((task) => {
    const subtasksDone = task.subtasks.filter((item) => item.done).length;
    const meta = [task.dueDate ? `<span class="${isOverdue(task) ? 'overdue' : ''}">${isOverdue(task) ? 'Overdue · ' : ''}${formatDate(task.dueDate)}</span>` : '', task.category ? `<span class="task-tag ${categoryClass(task.category)}">${escapeHtml(task.category)}</span>` : '', task.subtasks.length ? `<span>${subtasksDone}/${task.subtasks.length} subtasks</span>` : ''].filter(Boolean).join('');
    const subtasksMarkup = task.subtasks.length ? `<div class="task-subtasks">${task.subtasks.map((subtask) => `<label class="task-subtask ${subtask.done ? 'is-done' : ''}"><input type="checkbox" data-action="subtask" data-subtask-id="${subtask.id}" ${subtask.done ? 'checked' : ''}><span>${escapeHtml(subtask.title)}</span></label>`).join('')}</div>` : '';
    return `<article class="task-card ${task.completed ? 'is-complete' : ''} ${task.id === state.timer.selectedTaskId ? 'is-selected' : ''}" data-id="${task.id}">
      <button class="check-button" type="button" data-action="toggle" aria-label="${task.completed ? 'Mark incomplete' : 'Mark complete'} ${escapeHtml(task.title)}">${task.completed ? '✓' : ''}</button>
      <div class="task-body"><p class="task-title">${escapeHtml(task.title)}</p><div class="task-details"><span class="priority-label priority-${task.priority}">${task.priority}</span>${meta}</div>${subtasksMarkup}</div>
      <div class="task-actions"><button class="task-action" type="button" data-action="focus">${task.id === state.timer.selectedTaskId ? 'Focused' : 'Focus'}</button><button class="task-action" type="button" data-action="edit">Edit</button><button class="task-action" type="button" data-action="delete">Delete</button></div>
    </article>`;
  }).join('');
}

function openTaskDialog(task = null) {
  $('#taskForm').reset(); $('#taskId').value = task?.id || ''; $('#dialogTitle').textContent = task ? 'Edit task' : 'Add a task';
  if (task) { $('#taskTitle').value = task.title; $('#taskPriority').value = task.priority; $('#taskDueDate').value = task.dueDate || ''; $('#taskCategory').value = task.category || ''; $('#taskNotes').value = task.notes || ''; }
  renderSubtasks(task?.subtasks || []); taskDialog.showModal(); $('#taskTitle').focus();
}
function renderSubtasks(subtasks) { $('#subtaskInputs').innerHTML = subtasks.map((subtask) => `<div class="subtask-row"><input type="text" data-id="${subtask.id}" data-done="${subtask.done}" value="${escapeHtml(subtask.title)}" maxlength="100" aria-label="Subtask"><button class="remove-subtask" type="button" aria-label="Remove subtask">×</button></div>`).join(''); }
function collectSubtasks() { return [...document.querySelectorAll('#subtaskInputs input')].map((input) => ({ id: input.dataset.id || uid(), title: input.value.trim(), done: input.dataset.done === 'true' })).filter((subtask) => subtask.title); }
function saveTask(event) {
  event.preventDefault(); const id = $('#taskId').value; const existing = state.tasks.find((task) => task.id === id);
  const task = { id: id || uid(), title: $('#taskTitle').value.trim(), priority: $('#taskPriority').value, dueDate: $('#taskDueDate').value, category: $('#taskCategory').value.trim(), notes: $('#taskNotes').value.trim(), subtasks: collectSubtasks(), completed: existing?.completed || false, createdAt: existing?.createdAt || Date.now() };
  if (!task.title) return; if (existing) Object.assign(existing, task); else state.tasks.unshift(task); saveState(); taskDialog.close(); render(); showToast(existing ? 'Task updated' : 'Task added');
}
function deleteTask(task) { if (!confirm(`Delete “${task.title}”?`)) return; state.tasks = state.tasks.filter((item) => item.id !== task.id); if (state.timer.selectedTaskId === task.id) state.timer.selectedTaskId = null; saveState(); render(); showToast('Task deleted'); }
function handleTaskAction(event) { const button = event.target.closest('[data-action]'); const card = event.target.closest('.task-card'); if (!button || !card) return; const task = state.tasks.find((item) => item.id === card.dataset.id); if (!task) return;
  if (button.dataset.action === 'toggle') task.completed = !task.completed;
  if (button.dataset.action === 'subtask') { const subtask = task.subtasks.find((item) => item.id === button.dataset.subtaskId); if (subtask) subtask.done = button.checked; }
  if (button.dataset.action === 'focus') { state.timer.selectedTaskId = task.id; showToast('Task selected for focus'); }
  if (button.dataset.action === 'edit') { openTaskDialog(task); return; }
  if (button.dataset.action === 'delete') { deleteTask(task); return; }
  saveState(); render();
}

function timerDuration(phase = state.timer.phase) { return state.settings[phase === 'focus' ? 'focus' : phase === 'shortBreak' ? 'shortBreak' : 'longBreak'] * 60; }
function currentRemaining() { if (!state.timer.isRunning || !state.timer.startedAt) return state.timer.remaining; return Math.max(0, state.timer.remaining - Math.floor((Date.now() - state.timer.startedAt) / 1000)); }
function renderTimer() { const remaining = currentRemaining(); const duration = timerDuration(); const minutes = Math.floor(remaining / 60).toString().padStart(2, '0'); const seconds = (remaining % 60).toString().padStart(2, '0');
  $('#timerDisplay').textContent = `${minutes}:${seconds}`; $('#phaseLabel').textContent = state.timer.phase === 'focus' ? 'FOCUS SESSION' : state.timer.phase === 'shortBreak' ? 'SHORT BREAK' : 'LONG BREAK'; $('#timerMainButton').classList.toggle('is-running', state.timer.isRunning); $('#timerMainButton').innerHTML = state.timer.isRunning ? '<span aria-hidden="true">Ⅱ</span> Pause' : '<span aria-hidden="true">▶</span> Start focus';
  const task = state.tasks.find((item) => item.id === state.timer.selectedTaskId); $('#focusTask').textContent = task ? task.title : state.timer.phase === 'focus' ? 'Choose a task to begin a focused session.' : 'Take a moment to reset and return refreshed.';
  const completedInCycle = state.timer.completedSessions % state.settings.sessionsPerCycle; $('#sessionLabel').textContent = `SESSION ${completedInCycle + 1} / ${state.settings.sessionsPerCycle}`; $('#sessionDots').innerHTML = Array.from({ length: state.settings.sessionsPerCycle }, (_, index) => `<i class="${index < completedInCycle ? 'is-complete' : ''}" aria-hidden="true"></i>`).join(''); $('#cycleLabel').textContent = `${state.timer.completedSessions} session${state.timer.completedSessions === 1 ? '' : 's'} completed today`; $('#timerRing').style.setProperty('--progress', `${Math.max(0, Math.min(360, ((duration - remaining) / duration) * 360))}deg`);
  if (state.timer.isRunning) { clearInterval(timerInterval); timerInterval = setInterval(tickTimer, 1000); } else clearInterval(timerInterval);
}
function tickTimer() { const remaining = currentRemaining(); if (remaining <= 0) { finishPhase(); return; } $('#timerDisplay').textContent = `${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}`; const duration = timerDuration(); $('#timerRing').style.setProperty('--progress', `${((duration - remaining) / duration) * 360}deg`); }
function toggleTimer() { if (state.timer.isRunning) { state.timer.remaining = currentRemaining(); state.timer.isRunning = false; state.timer.startedAt = null; } else { state.timer.startedAt = Date.now(); state.timer.isRunning = true; } saveState(); renderTimer(); }
function finishPhase() { if (state.timer.phase === 'focus') state.timer.completedSessions += 1; const isFocus = state.timer.phase === 'focus'; state.timer.phase = isFocus ? (state.timer.completedSessions % state.settings.sessionsPerCycle === 0 ? 'longBreak' : 'shortBreak') : 'focus'; state.timer.remaining = timerDuration(); state.timer.isRunning = false; state.timer.startedAt = null; saveState(); render(); showToast(isFocus ? 'Focus session complete. Time for a break.' : 'Break complete. Ready to focus?'); if ('Notification' in window && Notification.permission === 'granted') new Notification('Pomadoru', { body: isFocus ? 'Focus session complete. Take a break.' : 'Break complete. Ready to focus?' }); try { new AudioContext().close(); } catch (error) { /* Audio is optional. */ } }
function resetTimer() { state.timer.remaining = timerDuration(); state.timer.isRunning = false; state.timer.startedAt = null; saveState(); renderTimer(); }
function skipTimer() { state.timer.remaining = 0; finishPhase(); }
function openSettings() { $('#focusMinutes').value = state.settings.focus; $('#shortBreakMinutes').value = state.settings.shortBreak; $('#longBreakMinutes').value = state.settings.longBreak; $('#sessionsPerCycle').value = state.settings.sessionsPerCycle; settingsDialog.showModal(); }
function saveSettings(event) { event.preventDefault(); state.settings = { focus: Number($('#focusMinutes').value), shortBreak: Number($('#shortBreakMinutes').value), longBreak: Number($('#longBreakMinutes').value), sessionsPerCycle: Number($('#sessionsPerCycle').value) }; if (!state.timer.isRunning) state.timer.remaining = timerDuration(); saveState(); settingsDialog.close(); renderTimer(); showToast('Timer settings saved'); }

$('#todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' }).format(new Date());
$('#addTaskButton').addEventListener('click', () => openTaskDialog()); $('#taskForm').addEventListener('submit', saveTask); $('#cancelTaskButton').addEventListener('click', () => taskDialog.close()); $('#closeTaskButton').addEventListener('click', () => taskDialog.close()); $('#taskList').addEventListener('click', handleTaskAction); $('#searchInput').addEventListener('input', renderTasks); $('#sortSelect').addEventListener('change', renderTasks);
document.querySelectorAll('.filter-tab').forEach((button) => button.addEventListener('click', () => { activeFilter = button.dataset.filter; document.querySelectorAll('.filter-tab').forEach((tab) => { const selected = tab === button; tab.classList.toggle('is-active', selected); tab.setAttribute('aria-selected', selected); }); renderTasks(); }));
$('#addSubtaskButton').addEventListener('click', () => { const row = document.createElement('div'); row.className = 'subtask-row'; row.innerHTML = '<input type="text" maxlength="100" aria-label="Subtask" placeholder="Break this task down..."><button class="remove-subtask" type="button" aria-label="Remove subtask">×</button>'; $('#subtaskInputs').append(row); row.querySelector('input').focus(); }); $('#subtaskInputs').addEventListener('click', (event) => { if (event.target.matches('.remove-subtask')) event.target.closest('.subtask-row').remove(); });
document.querySelectorAll('.smart-filter').forEach((button) => button.addEventListener('click', () => { smartFilter = button.dataset.smartFilter; document.querySelectorAll('.smart-filter').forEach((tab) => { const selected = tab === button; tab.classList.toggle('is-active', selected); tab.setAttribute('aria-selected', selected); }); renderTasks(); }));
$('#exportButton').addEventListener('click', () => { const payload = JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2); const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' })); link.download = `pomadoru-backup-${dateKey()}.json`; link.click(); URL.revokeObjectURL(link.href); showToast('Backup exported'); });
$('#importInput').addEventListener('change', async (event) => { const [file] = event.target.files; if (!file) return; try { const imported = JSON.parse(await file.text()); if (!Array.isArray(imported.tasks)) throw new Error('Invalid backup'); state = { tasks: imported.tasks, settings: { ...defaultSettings, ...imported.settings }, timer: { ...defaultTimer, ...imported.timer, isRunning: false, startedAt: null } }; saveState(); render(); showToast('Backup imported'); } catch (error) { showToast('That backup file could not be imported'); } event.target.value = ''; });
$('#timerMainButton').addEventListener('click', toggleTimer); $('#resetTimerButton').addEventListener('click', resetTimer); $('#skipTimerButton').addEventListener('click', skipTimer); $('#settingsButton').addEventListener('click', openSettings); $('#openSettingsLink').addEventListener('click', openSettings); $('#settingsForm').addEventListener('submit', saveSettings); $('#cancelSettingsButton').addEventListener('click', () => settingsDialog.close()); $('#closeSettingsButton').addEventListener('click', () => settingsDialog.close());
document.addEventListener('keydown', (event) => { if (event.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName) && !taskDialog.open && !settingsDialog.open) { event.preventDefault(); toggleTimer(); } });
if ('Notification' in window && Notification.permission === 'default') document.addEventListener('click', () => Notification.requestPermission(), { once: true });
render();
