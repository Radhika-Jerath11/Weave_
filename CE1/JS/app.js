/* ==========================================================================
   Weave / TaskFlow — Application Controller & Dependency Engine
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

  const esc = Utils.escapeHTML; // escape user text before it goes into innerHTML

  // 1. Session Detection
  // FIXED: login.js writes the session to sessionStorage under 'weaveSession'.
  // This was previously reading localStorage.getItem('taskflow_current_user'),
  // which is a different storage area AND a different key — so it never found
  // the session that login.html actually created.
  let currentUser = Storage.getSession();

  let tasks = Storage.loadTasks(currentUser);
  let activities = Storage.loadActivities(currentUser);

  function persistTasks() { Storage.saveTasks(currentUser, tasks); }
  function persistActivities() { Storage.saveActivities(currentUser, activities); }

  // Track which task (if any) is currently being edited, and which task
  // the details modal is currently showing — both start as "none".
  let editingTaskId = null;
  let currentDetailsTaskId = null;

  // Validates the create/edit task form. Returns an error string if invalid,
  // or null if the form is good to submit.


  function showFormError(message) {
    const el = document.getElementById('taskFormError');
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.style.display = 'block';
    } else {
      el.textContent = '';
      el.style.display = 'none';
    }
  }

  // 2. Auth State Sync
  function updateAuthNavbar() {
    const navAuth = document.getElementById('navAuthActions');
    const navUser = document.getElementById('navUserGroup');
    const navAvatar = document.getElementById('navUserAvatar');
    const navName = document.getElementById('navUserName');
    const sidebarLogout = document.getElementById('sidebarLogoutItem');
    const welcomeTitle = document.getElementById('welcomeTitle');

    if (currentUser) {
      if (navAuth) navAuth.style.display = 'none';
      if (navUser) navUser.style.display = 'flex';
      if (sidebarLogout) sidebarLogout.style.display = 'block';

      const displayName = currentUser.name || currentUser.email.split('@')[0];
      if (navName) navName.textContent = displayName;
      if (navAvatar) navAvatar.textContent = displayName.charAt(0).toUpperCase();
      if (welcomeTitle) welcomeTitle.textContent = `${displayName}'s Board`;

      const assigneeInput = document.getElementById('taskAssignee');
      if (assigneeInput) assigneeInput.value = displayName;
    } else {
      if (navAuth) navAuth.style.display = 'flex';
      if (navUser) navUser.style.display = 'none';
      if (sidebarLogout) sidebarLogout.style.display = 'none';
      if (welcomeTitle) welcomeTitle.textContent = 'Dashboard';
    }
  }

  DueDateNotifier.requestPermission();

  if (currentUser) {
    DueDateNotifier.notifyDueTomorrow(tasks, (task) => {
      showToast('Due Tomorrow', `"${task.title}" is due tomorrow.`);
    });
  }

  // FIXED: clear the same key getCurrentUser() actually reads
  // (previously removed 'taskflow_current_user' from localStorage,
  // which was never the key that held the session).
  document.getElementById('logoutBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    Storage.clearSession();
    window.location.href = 'login.html';
  });

  // 2b. Notifications Dropdown
  // Reuses the same activity log as the Activity page — the bell was
  // previously just a static icon with no click handler at all.
  const notifBtn = document.getElementById('notifBtn');
  const notifDropdown = document.getElementById('notifDropdown');
  const notifBadge = document.getElementById('notifBadge');
  // const notifSeenKey = currentUser ? `taskflow_notif_seen_${currentUser.email}` : null;

  function getDueNotifications() {
  const overdue = DueDateNotifier.getOverdueTasks(tasks).map(t => ({
    icon: 'icon-blocked', symbol: '⚠', text: `"${t.title}" is overdue`
  }));
  const dueTomorrow = DueDateNotifier.getTasksDueTomorrow(tasks).map(t => ({
    icon: 'icon-blocked', symbol: '⏰', text: `"${t.title}" is due tomorrow`
  }));
  return [...overdue, ...dueTomorrow];
}

function renderNotifDropdown() {
  const list = document.getElementById('notifDropdownList');
  if (!list) return;

  const items = getDueNotifications();
  if (items.length === 0) {
    list.innerHTML = `<div class="notif-dropdown-empty">No due or overdue tasks right now.</div>`;
    return;
  }

  list.innerHTML = items.map(item => `
    <div class="activity-item">
      <div class="activity-main">
        <div class="activity-icon ${item.icon}">${item.symbol}</div>
        <span class="activity-text">${esc(item.text)}</span>
      </div>
    </div>
  `).join('');
}

function updateNotifBadge() {
  if (!notifBadge) return;
  notifBadge.classList.toggle('hidden', getDueNotifications().length === 0);
}

  if (notifBtn && notifDropdown) {
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const opening = !notifDropdown.classList.contains('open');
      notifDropdown.classList.toggle('open', opening);
      if (opening) renderNotifDropdown();
    });

    document.addEventListener('click', (e) => {
      if (!notifDropdown.contains(e.target) && e.target !== notifBtn) {
        notifDropdown.classList.remove('open');
      }
    });
  }

  updateNotifBadge();

  // 3. Sidebar Toggle Handler (Desktop Collapse + Mobile Slide-over)
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.querySelector('.main-content');

  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        sidebar?.classList.toggle('mobile-open');
      } else {
        sidebar?.classList.toggle('collapsed');
        mainContent?.classList.toggle('expanded');
      }
    });
  }

  // 4. Dependency Validation
  function isTaskLocked(task) {
    if (!task.dependencies || task.dependencies.length === 0) return false;
    return task.dependencies.some(depId => {
      const depTask = tasks.find(t => t.id === depId);
      return !depTask || depTask.status !== 'DONE';
    });
  }

  function getUnmetDependencies(task) {
    if (!task.dependencies) return [];
    return task.dependencies
      .map(depId => tasks.find(t => t.id === depId))
      .filter(depTask => depTask && depTask.status !== 'DONE');
  }

  function updateSummaryStats() {
    document.getElementById('statTotal').textContent = tasks.length;
    document.getElementById('statTodo').textContent = tasks.filter(t => t.status === 'TODO').length;
    document.getElementById('statInProgress').textContent = tasks.filter(t => t.status === 'IN_PROGRESS').length;
    document.getElementById('statDone').textContent = tasks.filter(t => t.status === 'DONE').length;

    document.getElementById('countTodo').textContent = tasks.filter(t => t.status === 'TODO').length;
    document.getElementById('countInProgress').textContent = tasks.filter(t => t.status === 'IN_PROGRESS').length;
    document.getElementById('countReview').textContent = tasks.filter(t => t.status === 'REVIEW').length;
    document.getElementById('countDone').textContent = tasks.filter(t => t.status === 'DONE').length;
  }

  function renderKanbanBoard(searchTerm = '') {
    const columns = {
      TODO: document.getElementById('colTodo'),
      IN_PROGRESS: document.getElementById('colInProgress'),
      REVIEW: document.getElementById('colReview'),
      DONE: document.getElementById('colDone')
    };

    Object.values(columns).forEach(col => { if (col) col.innerHTML = ''; });

    const filtered = tasks.filter(t =>
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    filtered.forEach(task => {
      const card = createTaskCard(task);
      if (columns[task.status]) columns[task.status].appendChild(card);
    });

    Object.keys(columns).forEach(status => {
      const container = columns[status];
      if (container && container.children.length === 0) {
        container.innerHTML = `
          <div class="empty-column">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            <span>No tasks here</span>
          </div>
        `;
      }
    });

    updateSummaryStats();
  }

  function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.setAttribute('draggable', 'true');
    card.dataset.id = task.id;

    const locked = isTaskLocked(task);
    const isDone = task.status === 'DONE';

    if (isDone) card.classList.add('is-done');
    else if (locked) card.classList.add('is-locked');
    else if (task.dependencies && task.dependencies.length > 0) card.classList.add('is-unlocked');

    let statusBadge = isDone
      ? `<span class="badge badge-done">✓ DONE</span>`
      : locked
      ? `<span class="badge badge-locked">🔒 LOCKED</span>`
      : task.dependencies?.length > 0
      ? `<span class="badge badge-ready">🔓 READY</span>`
      : '';

    let dependencyHtml = '';
    if (task.dependencies && task.dependencies.length > 0) {
      const items = task.dependencies.map(depId => {
        const dTask = tasks.find(t => t.id === depId);
        if (!dTask) return '';
        const met = dTask.status === 'DONE';
        return `<div class="dep-item ${met ? 'met' : 'unmet'}"><span>${met ? '✓' : '❌'}</span><span>${esc(dTask.title)}</span></div>`;
      }).join('');
      dependencyHtml = `<div class="card-dependencies"><div class="dep-label">Depends on:</div>${items}</div>`;
    }

    const formattedDate = task.dueDate ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date';
    const initial = (task.assignee || 'U').charAt(0).toUpperCase();

    card.innerHTML = `
      <div class="task-card-header"><h4 class="task-title">${esc(task.title)}</h4>${statusBadge}</div>
      <p class="task-desc">${esc(task.description || 'No description provided.')}</p>
      ${dependencyHtml}
      <div class="task-card-footer">
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="badge badge-priority-${esc(task.priority)}">${esc(task.priority)}</span>
          <span class="task-date">${esc(isDone && task.completedAt ? 'Completed ' + task.completedAt : formattedDate)}</span>
        </div>
        <div class="avatar" style="width:24px;height:24px;font-size:0.75rem;">${esc(initial)}</div>
      </div>
    `;

    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', task.id);
    });

    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('click', () => openTaskDetailsModal(task));

    return card;
  }

  function renderActivity() {
    const list = document.getElementById('activityList');
    if (!list) return;

    if (activities.length === 0) {
      list.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;padding:8px 0;">No recent activities yet. Start by creating a task!</div>`;
      return;
    }

    list.innerHTML = activities.map(act => `
      <div class="activity-item">
        <div class="activity-main">
          <div class="activity-icon ${act.icon}">${act.symbol}</div>
          <span class="activity-text">${esc(act.text)}</span>
        </div>
        <span class="activity-time">${act.time}</span>
      </div>
    `).join('');
  }

  // Same rendering as renderActivity(), but targets the dedicated
  // Activity page instead of the dashboard's short preview list.
  function renderActivityFull() {
    const list = document.getElementById('activityListFull');
    if (!list) return;

    if (activities.length === 0) {
      list.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;padding:8px 0;">No activity yet. Actions like creating, editing, moving, and deleting tasks will show up here.</div>`;
      return;
    }

    list.innerHTML = activities.map(act => `
      <div class="activity-item">
        <div class="activity-main">
          <div class="activity-icon ${act.icon}">${act.symbol}</div>
          <span class="activity-text">${esc(act.text)}</span>
        </div>
        <span class="activity-time">${act.time}</span>
      </div>
    `).join('');
  }

  function renderDependencyTree() {
    const container = document.getElementById('dependencyTree');
    if (!container) return;

    if (tasks.length === 0) {
      container.innerHTML = `<div style="color:var(--text-muted);text-align:center;">No tasks created yet.</div>`;
      return;
    }

    container.innerHTML = tasks.map(task => {
      const locked = isTaskLocked(task);
      const isDone = task.status === 'DONE';
      let stateBadge = isDone
        ? `<span class="badge badge-done">✓ DONE</span>`
        : locked
        ? `<span class="badge badge-locked">🔒 LOCKED</span>`
        : `<span class="badge badge-ready">🔓 READY</span>`;

      const deps = (task.dependencies || []).map(dId => {
        const dt = tasks.find(t => t.id === dId);
        return dt ? dt.title : dId;
      }).join(', ') || 'None';

      return `
        <div class="dep-node-row">
          <div class="dep-node-title">${esc(task.title)}</div>
          <div>${stateBadge}</div>
          <div class="dep-arrow">← Prerequisite Tasks:</div>
          <div style="font-size:0.9rem;color:var(--text-muted);">${esc(deps)}</div>
        </div>
      `;
    }).join('');
  }

  function renderGraphView() {
    const container = document.getElementById('dependencyGraphView');
    GraphView.render(container, tasks, isTaskLocked);
  }

  function addActivityEntry(icon, symbol, text) {
    activities.unshift({ icon, symbol, text, time: 'Just now' });
    if (activities.length > 8) activities.pop();
    persistActivities();
    renderActivity();
    renderActivityFull();
    if (typeof updateNotifBadge === 'function') updateNotifBadge();
  }

  // 5. Drag and Drop Handling
  document.querySelectorAll('.task-list').forEach(col => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
      col.classList.add('drag-over');
    });

    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));

    col.addEventListener('drop', (e) => {
      e.preventDefault();
      col.classList.remove('drag-over');

      const draggedId = e.dataTransfer.getData('text/plain');
      if (!draggedId) return;

      const targetStatus = col.parentElement.dataset.status;
      const task = tasks.find(t => t.id === draggedId);
      if (!task) return;
      if (task.status === 'DONE' && targetStatus !== 'DONE') {
        showToast('Task Completed', `'${task.title}' is already Done and can't be moved back.`);
        return;
      }

      if (isTaskLocked(task) && targetStatus !== 'TODO') {
        const unmet = getUnmetDependencies(task).map(u => `'${u.title}'`).join(', ');
        showToast('Task Locked', `Complete ${unmet} before moving to In Progress.`);
        addActivityEntry('icon-blocked', '⚠', `Movement blocked: '${task.title}' is locked.`);
        return;
      }

      if (task.status !== targetStatus) {
        task.status = targetStatus;
        if (targetStatus === 'DONE') {
          task.completedAt = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          addActivityEntry('icon-done', '✓', `'${task.title}' marked Done`);
        } else {
          addActivityEntry('icon-unlocked', '➔', `'${task.title}' moved to ${targetStatus.replace('_', ' ')}`);
        }

        persistTasks();
        renderKanbanBoard();
        renderDependencyTree();
        renderGraphView();
      }
    });
  });

  function showToast(title, message) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<div class="toast-title">${esc(title)}</div><div class="toast-message">${esc(message)}</div>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // 6. Create Task Modal Logic
  const createModal = document.getElementById('createTaskModal');
  const openCreateBtn = document.getElementById('openCreateModalBtn');

  if (openCreateBtn) {
    openCreateBtn.addEventListener('click', () => {
      if (!currentUser) {
        window.location.href = 'login.html';
        return;
      }
      editingTaskId = null;
      document.getElementById('createModalTitle').textContent = 'Create New Task';
      document.getElementById('taskFormSubmitBtn').textContent = 'Create Task';
      showFormError(null);
      document.getElementById('createTaskForm')?.reset();

      const selector = document.getElementById('dependencySelector');
      if (selector) {
        selector.innerHTML = tasks.length === 0
          ? `<span style="font-size:0.8rem;color:var(--text-muted);padding:4px;">No prerequisite tasks yet.</span>`
          : tasks.map(t => `<label class="checkbox-option"><input type="checkbox" name="deps" value="${esc(t.id)}"><span>${esc(t.title)} (${esc(t.status)})</span></label>`).join('');
      }
      createModal?.classList.add('active');
    });
  }

  // Opens the same modal used for creating, but pre-fills it with an
  // existing task's data and switches it into "edit" mode.
  function openEditModal(task) {
    editingTaskId = task.id;
    document.getElementById('createModalTitle').textContent = 'Edit Task';
    document.getElementById('taskFormSubmitBtn').textContent = 'Save Changes';
    showFormError(null);

    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDesc').value = task.description || '';
    document.getElementById('taskAssignee').value = task.assignee || '';
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDueDate').value = task.dueDate || '';
    document.getElementById('taskStatus').value = task.status;

    // A task can never depend on itself, so it's excluded from its own
    // dependency list here.
    const selector = document.getElementById('dependencySelector');
    const otherTasks = tasks.filter(t => t.id !== task.id);
    if (selector) {
      selector.innerHTML = otherTasks.length === 0
        ? `<span style="font-size:0.8rem;color:var(--text-muted);padding:4px;">No other tasks to depend on yet.</span>`
        : otherTasks.map(t => {
            const checked = task.dependencies && task.dependencies.includes(t.id) ? 'checked' : '';
            return `<label class="checkbox-option"><input type="checkbox" name="deps" value="${esc(t.id)}" ${checked}><span>${esc(t.title)} (${esc(t.status)})</span></label>`;
          }).join('');
    }

    detailsModal?.classList.remove('active');
    createModal?.classList.add('active');
  }

  // Removes a task, but only if nothing else currently depends on it —
  // deleting it out from under a dependent task would leave that task
  // permanently locked against a dependency ID that no longer exists.
  function deleteTask(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // const dependents = tasks.filter(t => t.dependencies && t.dependencies.includes(taskId));
    const dependents = TaskManager.getDependents(tasks, taskId);
    if (dependents.length > 0) {
      const names = dependents.map(t => `'${t.title}'`).join(', ');
      showToast('Cannot Delete', `${names} still depend${dependents.length === 1 ? 's' : ''} on this task. Remove that dependency first.`);
      return;
    }

    const confirmed = window.confirm(`Delete '${task.title}'? This can't be undone.`);
    if (!confirmed) return;

    tasks = tasks.filter(t => t.id !== taskId);
    persistTasks();

    renderKanbanBoard();
    renderDependencyTree();
    renderGraphView();
    addActivityEntry('icon-blocked', '−', `Deleted task '${task.title}'`);

    detailsModal?.classList.remove('active');
  }

  function closeCreate() {
    createModal?.classList.remove('active');
    document.getElementById('createTaskForm')?.reset();
    showFormError(null);
    editingTaskId = null;
    document.getElementById('createModalTitle').textContent = 'Create New Task';
    document.getElementById('taskFormSubmitBtn').textContent = 'Create Task';
  }

  document.getElementById('closeCreateModalBtn')?.addEventListener('click', closeCreate);
  document.getElementById('cancelCreateModalBtn')?.addEventListener('click', closeCreate);

  document.getElementById('createTaskForm')?.addEventListener('submit', (e) => {
  e.preventDefault();

  const titleVal = document.getElementById('taskTitle').value;
  const assigneeVal = document.getElementById('taskAssignee')?.value || currentUser.name;

  const errorMsg = TaskManager.validate(tasks, titleVal, assigneeVal, editingTaskId);
  if (errorMsg) {
    showFormError(errorMsg);
    return;
  }
  showFormError(null);

  const selectedDeps = Array.from(document.querySelectorAll('input[name="deps"]:checked')).map(cb => cb.value);
  const taskIdForCheck = editingTaskId || 'task-' + Date.now();

  if (DependencyGraph.wouldCreateCycle(tasks, taskIdForCheck, selectedDeps)) {
    showFormError('This dependency would create a circular chain — a task cannot depend on something that (directly or indirectly) depends on it.');
    return;
  }

  const formData = {
    title: titleVal,
    description: document.getElementById('taskDesc').value,
    assignee: assigneeVal,
    priority: document.getElementById('taskPriority').value,
    dueDate: document.getElementById('taskDueDate').value,
    status: document.getElementById('taskStatus').value,
    dependencies: selectedDeps
  };

  if (editingTaskId) {
    const task = tasks.find(t => t.id === editingTaskId);
    if (task) {
      TaskManager.applyEdits(task, formData);
      persistTasks();
      renderKanbanBoard();
      renderDependencyTree();
      renderGraphView();
      addActivityEntry('icon-unlocked', '✎', `Updated task '${task.title}'`);
    }
    closeCreate();
    return;
  }

  const newTask = TaskManager.buildNewTask(formData);
  tasks.push(newTask);
  persistTasks();

  renderKanbanBoard();
  renderDependencyTree();
  renderGraphView();
  addActivityEntry('icon-unlocked', '+', `Created new task '${newTask.title}'`);
  closeCreate();
});
  // 7. Task Details Modal
  const detailsModal = document.getElementById('taskDetailsModal');
  const detailsBody = document.getElementById('detailsModalBody');

  function openTaskDetailsModal(task) {
    if (!detailsBody) return;
    currentDetailsTaskId = task.id;
    const locked = isTaskLocked(task);
    const unmet = getUnmetDependencies(task).map(u => `'${u.title}'`).join(', ');

    detailsBody.innerHTML = `
      <div style="margin-bottom:12px;">
        <span class="badge badge-priority-${esc(task.priority)}">${esc(task.priority)} PRIORITY</span>
        <span class="badge ${locked ? 'badge-locked' : 'badge-ready'}" style="margin-left:8px;">${locked ? '🔒 LOCKED' : '🔓 READY'}</span>
      </div>
      <h3 style="font-family:var(--font-serif);font-size:1.3rem;margin-bottom:8px;">${esc(task.title)}</h3>
      <p style="color:var(--text-muted);font-size:0.9rem;margin-bottom:16px;">${esc(task.description || 'No description provided.')}</p>
      ${locked ? `<div class="warning-box"><strong>Cannot move to In Progress</strong><br>Complete ${esc(unmet)} first.</div>` : ''}
    `;
    detailsModal?.classList.add('active');
  }

  document.getElementById('closeDetailsModalBtn')?.addEventListener('click', () => detailsModal?.classList.remove('active'));
  document.getElementById('closeDetailsModalFooterBtn')?.addEventListener('click', () => detailsModal?.classList.remove('active'));

  document.getElementById('editTaskBtn')?.addEventListener('click', () => {
    const task = tasks.find(t => t.id === currentDetailsTaskId);
    if (task) openEditModal(task);
  });

  document.getElementById('deleteTaskBtn')?.addEventListener('click', () => {
    if (currentDetailsTaskId) deleteTask(currentDetailsTaskId);
  });

  // 8. Search and Navigation
  document.getElementById('searchInput')?.addEventListener('input', (e) => renderKanbanBoard(e.target.value));

  document.querySelectorAll('.nav-item[data-target]').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      const target = item.dataset.target;
      document.querySelectorAll('.content-view').forEach(view => view.classList.remove('active'));

      if (target === 'dependencies') {
        document.getElementById('view-dependencies')?.classList.add('active');
        renderDependencyTree();
        renderGraphView();
      } else if (target === 'activity') {
        document.getElementById('view-activity')?.classList.add('active');
        renderActivityFull();
      } else {
        document.getElementById('view-dashboard')?.classList.add('active');
      }
    });
  });

  // 9. Bootstrap
  updateAuthNavbar();
  renderKanbanBoard();
  renderActivity();
  renderActivityFull();
});