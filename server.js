const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const TASKS_FILE = path.join(__dirname, 'tasks.json');
const VALID_PRIORITIES = new Set(['High', 'Medium', 'Low']);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Load all tasks from tasks.json on disk.
 * Creates an empty tasks.json file if it does not exist yet.
 */
function loadTasks() {
  try {
    if (!fs.existsSync(TASKS_FILE)) {
      fs.writeFileSync(TASKS_FILE, '[]\n', 'utf8');
      return [];
    }
    const raw = fs.readFileSync(TASKS_FILE, 'utf8').trim();
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load tasks from tasks.json:', err.message);
    return [];
  }
}

/**
 * Save the current tasks array to tasks.json on disk
 * so changes persist across server restarts.
 */
function saveTasks(tasks) {
  fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2) + '\n', 'utf8');
}

// Keep tasks in memory synchronized with tasks.json
let tasks = loadTasks();

// GET /api/tasks - Return all stored tasks
app.get('/api/tasks', (req, res) => {
  res.json(tasks);
});

// POST /api/tasks - Create a new task (rejects empty titles with 400)
app.post('/api/tasks', (req, res) => {
  const { title, priority, dueDate, category } = req.body || {};
  const trimmedTitle = typeof title === 'string' ? title.trim() : '';

  if (!trimmedTitle) {
    return res.status(400).json({ error: 'Task title is required.' });
  }

  const normalizedPriority = VALID_PRIORITIES.has(priority) ? priority : 'Medium';
  const normalizedCategory =
    typeof category === 'string' && category.trim()
      ? category.trim().slice(0, 30)
      : 'Task';
  const normalizedDueDate =
    typeof dueDate === 'string' && dueDate.trim() ? dueDate.trim() : null;

  const newTask = {
    id: crypto.randomUUID(),
    title: trimmedTitle,
    category: normalizedCategory,
    priority: normalizedPriority,
    dueDate: normalizedDueDate,
    done: false,
    reminded: false,
    createdAt: Date.now()
  };

  tasks.unshift(newTask);
  saveTasks(tasks);
  return res.status(201).json(newTask);
});

// PUT /api/tasks/reorder - Persist a new drag-and-drop task order
app.put('/api/tasks/reorder', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) {
    return res.status(400).json({ error: 'An array of task ids is required.' });
  }

  const taskMap = new Map(tasks.map((task) => [task.id, task]));
  const reordered = [];

  for (const id of ids) {
    if (taskMap.has(id)) {
      reordered.push(taskMap.get(id));
      taskMap.delete(id);
    }
  }

  // Append any remaining tasks not included in ids (e.g., if filtered)
  for (const remainingTask of taskMap.values()) {
    reordered.push(remainingTask);
  }

  tasks = reordered;
  saveTasks(tasks);
  return res.json(tasks);
});

// PUT /api/tasks/:id - Update a task's title, category, priority, dueDate, done, or reminded status
app.put('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const task = tasks.find((item) => item.id === id);

  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }

  const { title, category, priority, dueDate, done, reminded } = req.body || {};

  if (title !== undefined) {
    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    if (!trimmedTitle) {
      return res.status(400).json({ error: 'Task title cannot be empty.' });
    }
    task.title = trimmedTitle;
  }

  if (category !== undefined) {
    task.category =
      typeof category === 'string' && category.trim()
        ? category.trim().slice(0, 30)
        : 'Task';
  }

  if (priority !== undefined && VALID_PRIORITIES.has(priority)) {
    task.priority = priority;
  }

  if (dueDate !== undefined) {
    const nextDue =
      typeof dueDate === 'string' && dueDate.trim() ? dueDate.trim() : null;
    if (nextDue !== task.dueDate) {
      task.dueDate = nextDue;
      task.reminded = false;
    }
  }

  if (typeof done === 'boolean') {
    task.done = done;
  }

  if (typeof reminded === 'boolean') {
    task.reminded = reminded;
  }

  saveTasks(tasks);
  return res.json(task);
});

// DELETE /api/tasks/completed - Remove all tasks marked as done
app.delete('/api/tasks/completed', (req, res) => {
  const beforeCount = tasks.length;
  tasks = tasks.filter((task) => !task.done);
  saveTasks(tasks);
  return res.json({ removed: beforeCount - tasks.length, tasks });
});

// DELETE /api/tasks/:id - Delete a specific task by id
app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  const index = tasks.findIndex((item) => item.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'Task not found.' });
  }

  const [deleted] = tasks.splice(index, 1);
  saveTasks(tasks);
  return res.json(deleted);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`To-Do List server running at http://localhost:${PORT}`);
  });
}

module.exports = { app, loadTasks, saveTasks };
