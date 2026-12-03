(function () {
  const TASKS_STORAGE_KEY = 'todo_static_tasks_v1';
  const SORT_STORAGE_KEY = 'todo_express_sort_mode';
  const CATEGORIES_STORAGE_KEY = 'todo_express_categories';
  const DEFAULT_CATEGORIES = ['Task', 'Study', 'Travel', 'Work', 'Personal'];

  const addForm = document.getElementById('add-form');
  const titleInput = document.getElementById('task-title-input');
  const categorySelect = document.getElementById('category-select');
  const prioritySelect = document.getElementById('priority-select');
  const dueDateInput = document.getElementById('due-date-input');
  const categoryPillsEl = document.getElementById('category-pills');
  const newCategoryInput = document.getElementById('new-category-input');
  const addCategoryBtn = document.getElementById('add-category-btn');
  const filterTabs = document.querySelectorAll('.filter-tab');
  const searchInput = document.getElementById('search-input');
  const sortSelect = document.getElementById('sort-select');
  const taskListEl = document.getElementById('task-list');
  const taskCounterEl = document.getElementById('task-counter');
  const clearCompletedBtn = document.getElementById('clear-completed-btn');
  const exportBtn = document.getElementById('export-btn');
  const reminderBannersEl = document.getElementById('reminder-banners');
  const errorBannerEl = document.getElementById('error-banner');

  let tasks = loadTasks();
  let categories = loadCategories();
  let currentCategory = 'all';
  let currentFilter = 'all';
  let searchQuery = '';
  let sortMode = loadSortMode();
  let editingTaskId = null;
  let draggedTaskId = null;
  let audioContext = null;

  // Tracks task IDs that have already triggered an alert in this session
  const alertedTaskIds = new Set(
    tasks.filter((task) => task.reminded).map((task) => task.id)
  );

  sortSelect.value = sortMode;
  categories = mergeCategories(
    categories,
    tasks.map((task) => task.category || 'Task')
  );
  saveCategories();

  /**
   * Load tasks from browser localStorage so tasks persist across refreshes.
   */
  function loadTasks() {
    try {
      const raw = localStorage.getItem(TASKS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  /**
   * Save tasks array to browser localStorage.
   */
  function saveTasks() {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (err) {
      showError('Could not save tasks to browser storage.');
    }
  }

  function loadSortMode() {
    try {
      const saved = localStorage.getItem(SORT_STORAGE_KEY);
      if (saved === 'newest' || saved === 'oldest' || saved === 'due' || saved === 'custom') {
        return saved;
      }
    } catch (err) {
      // Ignore storage access errors
    }
    return 'newest';
  }

  function saveSortMode(mode) {
    try {
      localStorage.setItem(SORT_STORAGE_KEY, mode);
    } catch (err) {
      // Ignore storage access errors
    }
  }

  function loadCategories() {
    try {
      const saved = JSON.parse(localStorage.getItem(CATEGORIES_STORAGE_KEY) || '[]');
      if (Array.isArray(saved) && saved.length > 0) {
        return mergeCategories(DEFAULT_CATEGORIES, saved);
      }
    } catch (err) {
      // Ignore storage access errors
    }
    return DEFAULT_CATEGORIES.slice();
  }

  function saveCategories() {
    try {
      localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch (err) {
      // Ignore storage access errors
    }
  }

  function mergeCategories(baseList, extraList) {
    const merged = [];
    const seen = new Set();
    [...baseList, ...extraList].forEach((cat) => {
      if (typeof cat !== 'string') return;
      const trimmed = cat.trim().slice(0, 30);
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(trimmed);
      }
    });
    return merged;
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'task_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
  }

  function showError(message) {
    if (!message) {
      errorBannerEl.hidden = true;
      errorBannerEl.textContent = '';
      return;
    }
    errorBannerEl.textContent = message;
    errorBannerEl.hidden = false;
  }

  function renderCategoryControls() {
    const previousValue = categorySelect.value;
    categorySelect.innerHTML = '';

    categories.forEach((cat) => {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      categorySelect.appendChild(option);
    });

    if (categories.includes(previousValue)) {
      categorySelect.value = previousValue;
    } else if (currentCategory !== 'all' && categories.includes(currentCategory)) {
      categorySelect.value = currentCategory;
    }

    categoryPillsEl.innerHTML = '';

    const allPill = document.createElement('button');
    allPill.type = 'button';
    allPill.className = 'category-pill' + (currentCategory === 'all' ? ' active' : '');
    allPill.textContent = 'All (' + tasks.length + ')';
    allPill.setAttribute('role', 'tab');
    allPill.setAttribute('aria-selected', String(currentCategory === 'all'));
    allPill.addEventListener('click', () => {
      currentCategory = 'all';
      renderCategoryControls();
      render();
    });
    categoryPillsEl.appendChild(allPill);

    categories.forEach((cat) => {
      const count = tasks.filter((t) => (t.category || 'Task') === cat).length;
      const pill = document.createElement('button');
      pill.type = 'button';
      const isActive = currentCategory === cat;
      pill.className = 'category-pill' + (isActive ? ' active' : '');
      pill.textContent = cat + ' (' + count + ')';
      pill.setAttribute('role', 'tab');
      pill.setAttribute('aria-selected', String(isActive));
      pill.addEventListener('click', () => {
        currentCategory = cat;
        categorySelect.value = cat;
        renderCategoryControls();
        render();
      });
      categoryPillsEl.appendChild(pill);
    });
  }

  // Unlock Web Audio API on first user interaction so scheduled reminders can beep
  function unlockAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContext) {
        audioContext = new AudioCtx();
      }
      if (audioContext.state === 'suspended') {
        audioContext.resume();
      }
    } catch (err) {
      // Ignore audio initialization failures
    }
  }

  // Play a short beep using the Web Audio API when a task reminder fires
  function playReminderBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContext) {
        audioContext = new AudioCtx();
      }
      if (audioContext.state === 'suspended') {
        audioContext.resume();
      }

      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, now);

      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(now);
      oscillator.stop(now + 0.26);
    } catch (err) {
      // Ignore playback failures when audio is blocked by the browser
    }
  }

  function showReminderBanner(taskTitle) {
    const banner = document.createElement('div');
    banner.className = 'reminder-banner';

    const message = document.createElement('span');
    message.textContent = 'Reminder: "' + taskTitle + '" is due now.';

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'reminder-banner-dismiss';
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.addEventListener('click', () => {
      banner.remove();
    });

    banner.appendChild(message);
    banner.appendChild(dismissBtn);
    reminderBannersEl.appendChild(banner);
  }

  /**
   * Reminder check: runs every minute, finds tasks that have a due date,
   * are not done, and have not already triggered an alert. Plays a short
   * Web Audio beep, shows a notification banner with the task name, and
   * persists reminded: true in localStorage so each task alerts only once.
   */
  function checkDueReminders() {
    const now = Date.now();
    const dueTasks = tasks.filter((task) => {
      if (task.done || task.reminded || alertedTaskIds.has(task.id) || !task.dueDate) {
        return false;
      }
      const dueTimestamp = new Date(task.dueDate).getTime();
      return !Number.isNaN(dueTimestamp) && dueTimestamp <= now;
    });

    if (dueTasks.length === 0) return;

    playReminderBeep();

    dueTasks.forEach((task) => {
      alertedTaskIds.add(task.id);
      task.reminded = true;
      showReminderBanner(task.title);
    });

    saveTasks();

    if (!editingTaskId) {
      render();
    }
  }

  function isTaskOverdue(task) {
    if (task.done || !task.dueDate) return false;
    const dueTimestamp = new Date(task.dueDate).getTime();
    return !Number.isNaN(dueTimestamp) && dueTimestamp < Date.now();
  }

  function formatDueDate(dueDate) {
    if (!dueDate) return '';
    const date = new Date(dueDate);
    if (Number.isNaN(date.getTime())) return dueDate;
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getOrderedTasks(list) {
    const copy = list.slice();
    if (sortMode === 'newest') {
      copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else if (sortMode === 'oldest') {
      copy.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    } else if (sortMode === 'due') {
      copy.sort((a, b) => {
        const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        const aValid = Number.isNaN(aTime) ? Infinity : aTime;
        const bValid = Number.isNaN(bTime) ? Infinity : bTime;
        if (aValid !== bValid) return aValid - bValid;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    }
    return copy;
  }

  function getVisibleTasks() {
    const ordered = getOrderedTasks(tasks);
    const query = searchQuery.trim().toLowerCase();

    return ordered.filter((task) => {
      const taskCategory = task.category || 'Task';
      if (currentCategory !== 'all' && taskCategory !== currentCategory) return false;
      if (currentFilter === 'active' && task.done) return false;
      if (currentFilter === 'completed' && !task.done) return false;
      if (query && !task.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }

  function updateFooterState() {
    const activeCount = tasks.filter((task) => !task.done).length;
    taskCounterEl.textContent =
      activeCount === 1 ? '1 task left' : activeCount + ' tasks left';

    const hasCompleted = tasks.some((task) => task.done);
    clearCompletedBtn.disabled = !hasCompleted;
    exportBtn.disabled = tasks.length === 0;
  }

  function clearDragIndicators() {
    taskListEl.querySelectorAll('.task-item').forEach((item) => {
      item.classList.remove('drag-over-top', 'drag-over-bottom');
    });
  }

  function render() {
    const visibleTasks = getVisibleTasks();
    taskListEl.innerHTML = '';

    if (visibleTasks.length === 0) {
      const emptyEl = document.createElement('li');
      emptyEl.className = 'empty-state';
      emptyEl.textContent =
        tasks.length === 0
          ? 'No tasks yet. Add one above.'
          : 'No matching tasks found.';
      taskListEl.appendChild(emptyEl);
      updateFooterState();
      return;
    }

    visibleTasks.forEach((task) => {
      const li = document.createElement('li');
      const priority =
        task.priority === 'High' || task.priority === 'Low' ? task.priority : 'Medium';
      li.className =
        'task-item priority-' + priority.toLowerCase() + (task.done ? ' done' : '');
      li.dataset.id = task.id;
      li.draggable = editingTaskId !== task.id;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-checkbox';
      checkbox.checked = Boolean(task.done);
      checkbox.setAttribute('aria-label', 'Mark task as completed');
      checkbox.addEventListener('change', () => {
        task.done = checkbox.checked;
        saveTasks();
        render();
      });

      const body = document.createElement('div');
      body.className = 'task-body';

      if (editingTaskId === task.id) {
        const editInput = document.createElement('input');
        editInput.type = 'text';
        editInput.className = 'task-edit-input';
        editInput.value = task.title;
        editInput.setAttribute('aria-label', 'Edit task title');

        let cancelled = false;
        let finished = false;

        const commitEdit = () => {
          if (finished) return;
          finished = true;

          if (cancelled) {
            editingTaskId = null;
            render();
            return;
          }

          const trimmed = editInput.value.trim();
          editingTaskId = null;

          if (trimmed && trimmed !== task.title) {
            task.title = trimmed;
            saveTasks();
          }
          render();
        };

        editInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitEdit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelled = true;
            commitEdit();
          }
        });

        editInput.addEventListener('blur', commitEdit);
        body.appendChild(editInput);

        queueMicrotask(() => {
          editInput.focus();
          editInput.select();
        });
      } else {
        const titleSpan = document.createElement('span');
        titleSpan.className = 'task-title';
        titleSpan.textContent = task.title;
        titleSpan.title = 'Double-click to edit';
        titleSpan.addEventListener('dblclick', () => {
          editingTaskId = task.id;
          render();
        });
        body.appendChild(titleSpan);
      }

      const meta = document.createElement('div');
      meta.className = 'task-meta';

      const categoryBadge = document.createElement('span');
      categoryBadge.className = 'task-category-badge';
      categoryBadge.textContent = task.category || 'Task';
      meta.appendChild(categoryBadge);

      const prioritySpan = document.createElement('span');
      prioritySpan.className = 'task-priority-label';
      prioritySpan.textContent = priority + ' priority';
      meta.appendChild(prioritySpan);

      if (task.dueDate) {
        const dueSpan = document.createElement('span');
        const overdue = isTaskOverdue(task);
        dueSpan.className = 'task-due' + (overdue ? ' overdue' : '');
        dueSpan.textContent =
          (overdue ? 'Overdue: ' : 'Due: ') + formatDueDate(task.dueDate);
        meta.appendChild(dueSpan);
      }

      body.appendChild(meta);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'task-delete-btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', 'Delete task');
      deleteBtn.addEventListener('click', () => {
        tasks = tasks.filter((item) => item.id !== task.id);
        if (editingTaskId === task.id) editingTaskId = null;
        saveTasks();
        renderCategoryControls();
        render();
      });

      li.addEventListener('dragstart', (e) => {
        if (editingTaskId === task.id) {
          e.preventDefault();
          return;
        }
        draggedTaskId = task.id;
        li.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', task.id);
        }
      });

      li.addEventListener('dragover', (e) => {
        if (!draggedTaskId || draggedTaskId === task.id) return;
        e.preventDefault();
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = 'move';
        }
        clearDragIndicators();
        const rect = li.getBoundingClientRect();
        const inTopHalf = e.clientY < rect.top + rect.height / 2;
        li.classList.add(inTopHalf ? 'drag-over-top' : 'drag-over-bottom');
      });

      li.addEventListener('dragleave', () => {
        li.classList.remove('drag-over-top', 'drag-over-bottom');
      });

      li.addEventListener('drop', (e) => {
        e.preventDefault();
        const sourceId =
          draggedTaskId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : null);
        clearDragIndicators();
        if (!sourceId || sourceId === task.id) return;

        const rect = li.getBoundingClientRect();
        const insertBefore = e.clientY < rect.top + rect.height / 2;

        // Materialize the current visual order before applying the drag-and-drop move
        const ordered = getOrderedTasks(tasks);
        const fromIndex = ordered.findIndex((item) => item.id === sourceId);
        if (fromIndex === -1) return;

        const [movedTask] = ordered.splice(fromIndex, 1);
        let targetIndex = ordered.findIndex((item) => item.id === task.id);
        if (targetIndex === -1) {
          ordered.push(movedTask);
        } else {
          if (!insertBefore) targetIndex += 1;
          ordered.splice(targetIndex, 0, movedTask);
        }

        tasks = ordered;
        sortMode = 'custom';
        sortSelect.value = 'custom';
        saveSortMode('custom');
        saveTasks();
        render();
      });

      li.addEventListener('dragend', () => {
        draggedTaskId = null;
        li.classList.remove('dragging');
        clearDragIndicators();
      });

      li.appendChild(checkbox);
      li.appendChild(body);
      li.appendChild(deleteBtn);
      taskListEl.appendChild(li);
    });

    updateFooterState();
  }

  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    unlockAudio();

    const title = titleInput.value.trim();
    if (!title) {
      showError('Please enter a task title.');
      titleInput.focus();
      return;
    }

    showError('');
    const newTask = {
      id: generateId(),
      title: title,
      category: categorySelect.value || 'Task',
      priority: prioritySelect.value || 'Medium',
      dueDate: dueDateInput.value || null,
      done: false,
      reminded: false,
      createdAt: Date.now()
    };

    tasks.unshift(newTask);
    saveTasks();

    titleInput.value = '';
    dueDateInput.value = '';
    titleInput.focus();
    renderCategoryControls();
    render();
  });

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      currentFilter = tab.dataset.filter || 'all';
      filterTabs.forEach((btn) => {
        const isActive = btn === tab;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
      });
      render();
    });
  });

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    render();
  });

  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    saveSortMode(sortMode);
    render();
  });

  clearCompletedBtn.addEventListener('click', () => {
    tasks = tasks.filter((task) => !task.done);
    saveTasks();
    renderCategoryControls();
    render();
  });

  function handleAddCategory() {
    const raw = newCategoryInput.value.trim().slice(0, 30);
    if (!raw) {
      newCategoryInput.focus();
      return;
    }

    const existing = categories.find((c) => c.toLowerCase() === raw.toLowerCase());
    if (existing) {
      categorySelect.value = existing;
      currentCategory = existing;
      newCategoryInput.value = '';
      renderCategoryControls();
      render();
      return;
    }

    categories.push(raw);
    saveCategories();
    categorySelect.value = raw;
    currentCategory = raw;
    newCategoryInput.value = '';
    renderCategoryControls();
    render();
  }

  addCategoryBtn.addEventListener('click', handleAddCategory);
  newCategoryInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCategory();
    }
  });

  exportBtn.addEventListener('click', () => {
    const ordered = getOrderedTasks(tasks);
    const lines = ordered.map((task) => {
      const status = task.done ? '[x]' : '[ ]';
      const categoryPart = '[' + (task.category || 'Task') + ']';
      const duePart = task.dueDate ? ' | Due: ' + formatDueDate(task.dueDate) : '';
      return status + ' ' + task.title + ' ' + categoryPart + ' (' + task.priority + ')' + duePart;
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'todo-list.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });

  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('keydown', unlockAudio, { once: true });

  // Check for due reminders every 60 seconds
  setInterval(checkDueReminders, 60000);

  renderCategoryControls();
  render();
})();
