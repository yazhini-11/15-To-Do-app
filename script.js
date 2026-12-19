
const DAY = 86400000;
function toISO(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function daysFromToday(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISO(d);
}

let tasks = [
  { id: 1, text: "Finished Deposit at baank", completed: true,  due: daysFromToday(-3) },
  { id: 2, text: "Submit OD form at College", completed: false, due: daysFromToday(-2) },
  { id: 3, text: "Do Painting",       completed: false, due: daysFromToday(0) },
  { id: 4, text: "Go to Art gallery",     completed: false, due: daysFromToday(3) },
  { id: 5, text: "Buy a New phone",        completed: false, due: "" }
];
let nextId = 6, currentFilter = "all", editingId = null, pendingAction = null;


const $ = function (id) { return document.getElementById(id); };
const el = function (tag, props) { return Object.assign(document.createElement(tag), props || {}); };
const taskInput = $("taskInput"), dueInput = $("dueInput"), errorEl = $("error");
const searchInput = $("searchInput"), sortSelect = $("sortSelect");
const listEl = $("taskList"), emptyEl = $("empty");
const filterButtons = document.querySelectorAll("[data-filter]");
const clearCompletedBtn = $("clearCompletedBtn"), clearAllBtn = $("clearAllBtn");
const confirmBar = $("confirmBar"), confirmText = $("confirmText");

const normalize = function (t) { return t.trim().toLowerCase(); };
const findTask = function (id) { return tasks.find(function (t) { return t.id === id; }); };
function isDuplicate(text, ignoreId) {
  const w = normalize(text);
  return tasks.some(function (t) { return t.id !== ignoreId && normalize(t.text) === w; });
}


function parseISO(iso) {
  const p = iso.split("-").map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}
function startOfToday() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function formatDate(date) {
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function diffDays(task) {
  return Math.round((parseISO(task.due) - startOfToday()) / DAY);
}
function isOverdue(task) {
  return !task.completed && task.due !== "" && diffDays(task) < 0;
}
function dueBadge(task) {
  if (!task.due) return null;
  const diff = diffDays(task);
  const date = formatDate(parseISO(task.due));
  if (task.completed) return { label: "Due " + date, cls: "" };
  if (diff < 0) return { label: "Overdue by " + (-diff) + (diff === -1 ? " day" : " days"), cls: "overdue" };
  if (diff === 0) return { label: "Due today", cls: "today" };
  if (diff === 1) return { label: "Due tomorrow", cls: "" };
  return { label: "Due " + date, cls: "" };
}


function ask(message, action) {
  pendingAction = action;
  confirmText.textContent = message;
  confirmBar.hidden = false;
  $("yesBtn").focus();
}
function closeAsk() { pendingAction = null; confirmBar.hidden = true; }
$("yesBtn").addEventListener("click", function () { const fn = pendingAction; closeAsk(); if (fn) fn(); });
$("noBtn").addEventListener("click", closeAsk);


function getVisibleTasks() {
  const query = normalize(searchInput.value);
  const list = tasks.filter(function (t) {
    if (currentFilter === "pending" && t.completed) return false;
    if (currentFilter === "completed" && !t.completed) return false;
    return query === "" || normalize(t.text).includes(query);
  });

  const sorters = {
    newest: function (a, b) { return b.id - a.id; },
    oldest: function (a, b) { return a.id - b.id; },
    az: function (a, b) { return a.text.localeCompare(b.text); },
    pending: function (a, b) { return (a.completed - b.completed) || (b.id - a.id); },
    due: function (a, b) {
      if (!a.due && !b.due) return b.id - a.id;
      if (!a.due) return 1;                     // tasks without a date go last
      if (!b.due) return -1;
      return a.due.localeCompare(b.due);
    }
  };
  return list.sort(sorters[sortSelect.value]);
}


function createTaskItem(task) {
  const li = el("li", { className: "task" });
  li.dataset.id = task.id;


  if (task.id === editingId) {
    const wrap = el("div", { className: "edit-wrap" }), row = el("div", { className: "edit-row" });
    const text = el("input", { type: "text", className: "edit-text", value: task.text, autocomplete: "off" });
    text.setAttribute("aria-label", "Edit task text");
    const due = el("input", { type: "date", className: "edit-due", value: task.due });
    due.setAttribute("aria-label", "Edit due date");
    const save = el("button", { type: "button", className: "primary", textContent: "Save" });
    save.dataset.action = "save";
    const cancel = el("button", { type: "button", textContent: "Cancel" });
    cancel.dataset.action = "cancel";
    const err = el("p", { className: "edit-error" });
    err.setAttribute("role", "alert");
    row.append(text, due, save, cancel);
    wrap.append(row, err);
    li.appendChild(wrap);
    return li;
  }

  if (task.completed) li.classList.add("completed");
  if (isOverdue(task)) li.classList.add("overdue");

  const cb = el("input", { type: "checkbox", checked: task.completed });
  cb.setAttribute("aria-label", "Mark “" + task.text + "” as completed");

  const body = el("div", { className: "body" });
  const meta = el("div", { className: "meta" });
  meta.appendChild(el("span", { className: "badge", textContent: "#" + task.id }));
  const badge = dueBadge(task);
  if (badge) meta.appendChild(el("span", { className: "badge " + badge.cls, textContent: badge.label }));
  body.append(el("div", { className: "text", textContent: task.text }), meta);

  const actions = el("div", { className: "actions" });
  const edit = el("button", { type: "button", textContent: "Edit" });
  edit.dataset.action = "edit";
  const del = el("button", { type: "button", className: "danger", textContent: "Delete" });
  del.dataset.action = "delete";
  actions.append(edit, del);

  li.append(cb, body, actions);
  return li;
}

function render() {
  const visible = getVisibleTasks();
  listEl.textContent = "";
  visible.forEach(function (t) { listEl.appendChild(createTaskItem(t)); });

  if (visible.length === 0) {
    const q = searchInput.value.trim();
    emptyEl.textContent = q !== "" ? "No tasks match “" + q + "”."
      : tasks.length === 0 ? "No tasks yet. Add your first task above."
      : currentFilter === "pending" ? "Nothing pending. Nice work!" : "No completed tasks yet.";
    emptyEl.hidden = false;
  } else {
    emptyEl.hidden = true;
  }

 
  const done = tasks.filter(function (t) { return t.completed; }).length;
  const overdue = tasks.filter(isOverdue).length;
  const pct = tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100);
  $("totalCount").textContent = tasks.length;
  $("completedCount").textContent = done;
  $("pendingCount").textContent = tasks.length - done;
  $("overdueCount").textContent = overdue;
  $("overdueChip").hidden = overdue === 0;
  $("bar").style.width = pct + "%";
  $("progress").setAttribute("aria-valuenow", pct);
  $("pct").textContent = pct + "% complete";

  filterButtons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.filter === currentFilter)); });
  clearCompletedBtn.disabled = done === 0;
  clearAllBtn.disabled = tasks.length === 0;

  if (editingId !== null) {
    const input = listEl.querySelector(".edit-text");
    if (input) { input.focus(); input.select(); }
  }
}


function addTask() {
  const text = taskInput.value.trim();
  if (text === "") { errorEl.textContent = "Please enter a task."; taskInput.focus(); return; }
  if (isDuplicate(text, null)) { errorEl.textContent = "That task already exists."; taskInput.focus(); return; }
  errorEl.textContent = "";
  tasks.push({ id: nextId++, text: text, completed: false, due: dueInput.value });
  taskInput.value = "";
  dueInput.value = "";
  taskInput.focus();
  render();
}
$("addBtn").addEventListener("click", addTask);
taskInput.addEventListener("keydown", function (e) { if (e.key === "Enter") addTask(); });
taskInput.addEventListener("input", function () { errorEl.textContent = ""; });


function saveEdit(li) {
  const id = Number(li.dataset.id);
  const input = li.querySelector(".edit-text"), err = li.querySelector(".edit-error");
  const text = input.value.trim();
  if (text === "") { err.textContent = "Task cannot be empty."; input.focus(); return; }
  if (isDuplicate(text, id)) { err.textContent = "That task already exists."; input.focus(); return; }
  const task = findTask(id);
  task.text = text;
  task.due = li.querySelector(".edit-due").value;
  editingId = null;
  render();
}
function cancelEdit() { editingId = null; render(); }

listEl.addEventListener("click", function (e) {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const li = btn.closest("li"), id = Number(li.dataset.id), action = btn.dataset.action;
  if (action === "edit") { closeAsk(); editingId = id; render(); }
  else if (action === "save") saveEdit(li);
  else if (action === "cancel") cancelEdit();
  else if (action === "delete") {
    const task = findTask(id);
    ask("Delete “" + task.text + "”?", function () {
      tasks = tasks.filter(function (t) { return t.id !== id; });
      if (editingId === id) editingId = null;
      render();
    });
  }
});
listEl.addEventListener("change", function (e) {
  if (e.target.matches("input[type=checkbox]")) {
    findTask(Number(e.target.closest("li").dataset.id)).completed = e.target.checked;
    render();
  }
});
listEl.addEventListener("keydown", function (e) {
  if (!e.target.matches(".edit-text, .edit-due")) return;
  if (e.key === "Enter") saveEdit(e.target.closest("li"));
  else if (e.key === "Escape") cancelEdit();
});


searchInput.addEventListener("input", function () { editingId = null; render(); });
sortSelect.addEventListener("change", function () { editingId = null; render(); });
filterButtons.forEach(function (b) {
  b.addEventListener("click", function () { currentFilter = b.dataset.filter; editingId = null; render(); });
});


clearCompletedBtn.addEventListener("click", function () {
  const n = tasks.filter(function (t) { return t.completed; }).length;
  if (n === 0) return;
  ask("Delete all " + n + " completed task" + (n === 1 ? "" : "s") + "?", function () {
    tasks = tasks.filter(function (t) { return !t.completed; });
    editingId = null;
    render();
  });
});
clearAllBtn.addEventListener("click", function () {
  if (tasks.length === 0) return;
  ask("Delete all " + tasks.length + " task" + (tasks.length === 1 ? "" : "s") + "? This can’t be undone.", function () {
    tasks = [];
    editingId = null;
    render();
  });
});

$("today").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
render();