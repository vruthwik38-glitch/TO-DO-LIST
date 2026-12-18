// Advanced To-Do List
// One array of tasks is the single source of truth. render() rebuilds the
// list from it; save()/load() keep it in localStorage as JSON text.

const STORAGE_KEY = "tasks";
const THEME_KEY = "theme";
const PRIORITIES = ["low", "medium", "high"];
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const $ = (id) => document.getElementById(id);
const form = $("form"), input = $("text"), prioritySel = $("priority"), dueInput = $("due");
const errorMsg = $("error"), list = $("list"), emptyMsg = $("empty"), hint = $("hint");
const countEl = $("count"), clearBtn = $("clear-btn");
const searchInput = $("search"), sortSel = $("sort");
const bar = $("bar"), progressText = $("progress-text");
const filterBar = document.querySelector(".filters");
const toast = $("toast"), toastText = $("toast-text"), undoBtn = $("undo-btn");
const themeBtn = $("theme-btn");

let tasks = load();
let filter = "all";      // all | active | done
let query = "";          // search text
let sortMode = "manual"; // manual | due | priority | newest
let editingId = null;    // id of the task being edited
let dragId = null;       // id of the task being dragged
let lastDeleted = null;  // { task, index } for Undo
let toastTimer = null;

// ---------- localStorage ----------
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(data)) return [];
    return data
      .filter((t) => t && typeof t.id === "number" && typeof t.text === "string" && t.text.trim())
      .map((t) => ({
        id: t.id,
        text: t.text,
        done: t.done === true,
        priority: PRIORITIES.includes(t.priority) ? t.priority : "medium",
        due: typeof t.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : "",
      }));
  } catch (e) {
    return []; // corrupted or unavailable storage -> start empty
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (e) {
    /* storage blocked or full: the app still works for this visit */
  }
}

// ---------- helpers ----------
function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

function formatDate(str) {
  const d = new Date(str + "T00:00:00");
  return isNaN(d) ? str : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function newId() {
  let id = Date.now();
  while (tasks.some((t) => t.id === id)) id++; // ids stay unique
  return id;
}

function visibleTasks() {
  const q = query.trim().toLowerCase();
  let shown = tasks.filter((t) => {
    if (filter === "active" && t.done) return false;
    if (filter === "done" && !t.done) return false;
    return !q || t.text.toLowerCase().includes(q);
  });
  if (sortMode === "due") {
    shown.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  } else if (sortMode === "priority") {
    shown.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  } else if (sortMode === "newest") {
    shown.sort((a, b) => b.id - a.id);
  }
  return shown;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent: safe from injected HTML
  return node;
}

// ---------- render ----------
function render() {
  list.innerHTML = ""; // clearing only; user text never goes through innerHTML
  const today = todayString();
  const canDrag = sortMode === "manual" && !query.trim();

  visibleTasks().forEach((t) => {
    const li = el("li", "task" + (t.done ? " done" : "") + (canDrag && editingId !== t.id ? " draggable" : ""));
    li.dataset.id = t.id;
    li.dataset.priority = t.priority;
    li.draggable = canDrag && editingId !== t.id;

    const main = el("div", "main");

    if (editingId === t.id) {
      const editBox = el("input", "edit-input");
      editBox.type = "text";
      editBox.value = t.text;
      editBox.maxLength = 120;
      editBox.dataset.edit = "true";
      editBox.setAttribute("aria-label", "Edit task");
      main.append(editBox);
      li.append(main);
      const save_ = el("button", "btn", "Save"); save_.type = "button"; save_.dataset.action = "save";
      const cancel = el("button", "btn", "Cancel"); cancel.type = "button"; cancel.dataset.action = "cancel";
      li.append(save_, cancel);
      list.append(li);
      setTimeout(() => { editBox.focus(); editBox.select(); }, 0);
      return;
    }

    main.append(el("span", "label", t.text));
    const meta = el("div", "meta");
    meta.append(el("span", "tag " + t.priority, t.priority));
    if (t.due) {
      const overdue = !t.done && t.due < today;
      meta.append(el("span", "tag" + (overdue ? " overdue" : ""), (overdue ? "Overdue: " : "Due ") + formatDate(t.due)));
    }
    main.append(meta);

    const toggle = el("button", "btn", t.done ? "Undo" : "Done");
    toggle.type = "button"; toggle.dataset.action = "toggle";
    const edit = el("button", "btn", "Edit");
    edit.type = "button"; edit.dataset.action = "edit";
    const del = el("button", "delete", "\u00d7");
    del.type = "button"; del.dataset.action = "delete";
    del.setAttribute("aria-label", "Delete task: " + t.text);

    li.append(main, toggle, edit, del);
    list.append(li);
  });

  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.done).length;
  const left = total - doneCount;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  countEl.textContent = left + (left === 1 ? " task left" : " tasks left");
  bar.style.width = pct + "%";
  progressText.textContent = pct + "% complete (" + doneCount + " of " + total + ")";
  $("n-all").textContent = total;
  $("n-active").textContent = left;
  $("n-done").textContent = doneCount;
  emptyMsg.hidden = list.children.length > 0;
  emptyMsg.textContent = total && !list.children.length ? "No tasks match." : "No tasks here yet.";
  hint.hidden = !(total > 1 && canDrag);
  clearBtn.hidden = doneCount === 0;
}

// ---------- undo toast ----------
function showToast(message) {
  toastText.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; lastDeleted = null; }, 6000);
}

undoBtn.addEventListener("click", () => {
  if (!lastDeleted) return;
  tasks.splice(Math.min(lastDeleted.index, tasks.length), 0, lastDeleted.task);
  lastDeleted = null;
  toast.hidden = true;
  save();
  render();
});

// ---------- events ----------
// Submit covers both the Add button click and the Enter key.
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) { errorMsg.hidden = false; input.focus(); return; } // empty tasks rejected
  errorMsg.hidden = true;
  tasks.push({ id: newId(), text: text, done: false, priority: prioritySel.value, due: dueInput.value });
  input.value = "";
  dueInput.value = "";
  save();
  render();
  input.focus();
});
input.addEventListener("input", () => { errorMsg.hidden = true; });

// Event delegation: one click listener on the list handles every task button.
list.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const li = btn.closest("li");
  const id = Number(li.dataset.id);
  const action = btn.dataset.action;

  if (action === "delete") {
    const index = tasks.findIndex((t) => t.id === id);
    if (index > -1) {
      lastDeleted = { task: tasks[index], index: index };
      tasks.splice(index, 1);
      showToast("Task deleted");
    }
  } else if (action === "toggle") {
    tasks.forEach((t) => { if (t.id === id) t.done = !t.done; });
  } else if (action === "edit") {
    editingId = id;
    render();
    return;
  } else if (action === "save") {
    commitEdit(li);
    return;
  } else if (action === "cancel") {
    editingId = null;
    render();
    return;
  }
  save();
  render();
});

function commitEdit(li) {
  const box = li.querySelector("[data-edit]");
  const text = box ? box.value.trim() : "";
  if (!text) { box.focus(); return; } // keep editing until text is valid
  tasks.forEach((t) => { if (t.id === editingId) t.text = text; });
  editingId = null;
  save();
  render();
}

// Double-click a task to edit it. Enter saves, Escape cancels while editing.
list.addEventListener("dblclick", (e) => {
  const label = e.target.closest(".label");
  if (!label) return;
  editingId = Number(label.closest("li").dataset.id);
  render();
});

list.addEventListener("keydown", (e) => {
  if (!e.target.matches("[data-edit]")) return;
  if (e.key === "Enter") { e.preventDefault(); commitEdit(e.target.closest("li")); }
  if (e.key === "Escape") { editingId = null; render(); }
});

// Drag and drop reordering (manual order, no search active)
list.addEventListener("dragstart", (e) => {
  const li = e.target.closest("li");
  if (!li) return;
  dragId = Number(li.dataset.id);
  li.classList.add("dragging");
  e.dataTransfer.effectAllowed = "move";
  try { e.dataTransfer.setData("text/plain", String(dragId)); } catch (err) { /* some browsers refuse */ }
});
list.addEventListener("dragover", (e) => {
  if (dragId === null) return;
  e.preventDefault();
  const li = e.target.closest("li");
  list.querySelectorAll(".over").forEach((n) => n.classList.remove("over"));
  if (li) li.classList.add("over");
});
list.addEventListener("drop", (e) => {
  if (dragId === null) return;
  e.preventDefault();
  const li = e.target.closest("li");
  if (li) {
    const targetId = Number(li.dataset.id);
    const from = tasks.findIndex((t) => t.id === dragId);
    if (from > -1 && targetId !== dragId) {
      const [moved] = tasks.splice(from, 1);
      const to = tasks.findIndex((t) => t.id === targetId);
      tasks.splice(to, 0, moved);
      save();
    }
  }
  dragId = null;
  render();
});
list.addEventListener("dragend", () => { dragId = null; render(); });

// Filters, search, sort
filterBar.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-filter]");
  if (!btn) return;
  filter = btn.dataset.filter;
  filterBar.querySelectorAll(".filter").forEach((b) => b.classList.toggle("active", b === btn));
  render();
});
searchInput.addEventListener("input", () => { query = searchInput.value; render(); });
sortSel.addEventListener("change", () => { sortMode = sortSel.value; render(); });

clearBtn.addEventListener("click", () => {
  tasks = tasks.filter((t) => !t.done);
  save();
  render();
});

// ---------- dark mode ----------
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}
function initTheme() {
  let theme = null;
  try { theme = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
  if (theme !== "dark" && theme !== "light") {
    theme = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  applyTheme(theme);
}
themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
});

// Keep several open tabs in sync
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY) { tasks = load(); render(); }
});

initTheme();
render();
