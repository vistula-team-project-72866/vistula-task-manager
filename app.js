let config = null;
let editingId = null;
let tasks = [];

const form = document.getElementById('task-form');
const titleInput = document.getElementById('task-title');
const descInput = document.getElementById('task-description');
const submitBtn = document.getElementById('task-submit');
const listEl = document.getElementById('task-list');
const statusEl = document.getElementById('status-message');

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = type || '';
}

function api(path, options = {}) {
  const url = `${config.supabaseUrl}/rest/v1/${config.tableName}${path}`;
  const headers = {
    apikey: config.supabasePublishableKey,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  return fetch(url, { ...options, headers }).then(async (res) => {
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).message || ''; } catch (e) { /* ignore */ }
      throw new Error(`Request failed (${res.status}) ${detail}`.trim());
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  });
}

async function loadTasks() {
  try {
    tasks = await api('?select=*&order=id.asc');
    renderTasks();
  } catch (err) {
    showStatus('Could not load tasks: ' + err.message, 'error');
  }
}

function renderTasks() {
  listEl.innerHTML = '';
  if (tasks.length === 0) {
    showStatus('No tasks yet. Add your first one above.', '');
  }
  tasks.forEach((task) => {
    const item = document.createElement('div');
    item.className = 'task-item' + (task.completed ? ' completed' : '');
    item.dataset.id = task.id;

    const title = document.createElement('div');
    title.className = 'task-title';
    title.textContent = task.title;

    const desc = document.createElement('div');
    desc.className = 'task-description';
    desc.textContent = task.description || '';

    const status = document.createElement('div');
    status.className = 'task-status';
    status.textContent = task.completed ? 'Completed' : 'Not completed';

    const toggle = document.createElement('button');
    toggle.className = 'toggle-task';
    toggle.type = 'button';
    toggle.textContent = task.completed ? 'Mark incomplete' : 'Mark complete';

    const edit = document.createElement('button');
    edit.className = 'edit-task';
    edit.type = 'button';
    edit.textContent = 'Edit';

    const del = document.createElement('button');
    del.className = 'delete-task';
    del.type = 'button';
    del.textContent = 'Delete';

    item.append(title, desc, status, toggle, edit, del);
    listEl.appendChild(item);
  });
}

function resetForm() {
  editingId = null;
  form.reset();
  submitBtn.textContent = 'Add task';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const description = descInput.value.trim();
  if (!title) {
    showStatus('Title is required.', 'error');
    return;
  }
  try {
    if (editingId === null) {
      await api('', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ title, description, completed: false })
      });
      showStatus('Task added.', 'ok');
    } else {
      await api(`?id=eq.${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, description })
      });
      showStatus('Task updated.', 'ok');
    }
    resetForm();
    await loadTasks();
  } catch (err) {
    showStatus('Could not save task: ' + err.message, 'error');
  }
});

listEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const item = btn.closest('.task-item');
  if (!item) return;
  const id = Number(item.dataset.id);
  const task = tasks.find((t) => t.id === id);
  if (!task) return;

  try {
    if (btn.classList.contains('delete-task')) {
      await api(`?id=eq.${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      showStatus('Task deleted.', 'ok');
      await loadTasks();
    } else if (btn.classList.contains('toggle-task')) {
      await api(`?id=eq.${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !task.completed })
      });
      showStatus('Task status changed.', 'ok');
      await loadTasks();
    } else if (btn.classList.contains('edit-task')) {
      editingId = id;
      titleInput.value = task.title;
      descInput.value = task.description || '';
      submitBtn.textContent = 'Save changes';
      titleInput.focus();
    }
  } catch (err) {
    showStatus('Operation failed: ' + err.message, 'error');
  }
});

async function init() {
  try {
    const res = await fetch('config.json');
    if (!res.ok) throw new Error('config.json not found');
    config = await res.json();
  } catch (err) {
    showStatus('Could not load configuration: ' + err.message, 'error');
    return;
  }
  await loadTasks();
}

init();
