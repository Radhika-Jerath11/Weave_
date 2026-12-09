import { useState } from 'react';
import { validateTask } from '../utils/taskManager';

function TaskModalForm({
  editingTask,
  tasks,
  defaultAssignee,
  collaborators,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(
    editingTask?.description || ''
  );
  const [assignee, setAssignee] = useState(
    editingTask ? editingTask.assignee || '' : defaultAssignee || ''
  );
  const [priority, setPriority] = useState(editingTask?.priority || 'MEDIUM');
  const [dueDate, setDueDate] = useState(
    editingTask?.dueDate ? editingTask.dueDate.slice(0, 10) : ''
  );
  const [status, setStatus] = useState(editingTask?.status || 'TODO');
  const [selectedDeps, setSelectedDeps] = useState(
    editingTask?.dependencies || []
  );
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const availableDeps = editingTask
    ? tasks.filter((t) => t.id !== editingTask.id)
    : tasks;

  function toggleDep(depId) {
    setSelectedDeps((prev) =>
      prev.includes(depId) ? prev.filter((id) => id !== depId) : [...prev, depId]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanAssignee = assignee || defaultAssignee;
    const validationErr = validateTask(
      tasks,
      title,
      cleanAssignee,
      editingTask?.id
    );
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        title,
        description,
        assignee: cleanAssignee,
        priority,
        dueDate,
        status,
        selectedDeps,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal">
      <div className="modal-header">
        <h2 className="modal-title">
          {editingTask ? 'Edit Task' : 'Create New Task'}
        </h2>
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close modal"
        >
          &times;
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          {error && <div className="form-error">{error}</div>}

          <div className="form-group">
            <label htmlFor="taskTitle" className="form-label">
              Task Title
            </label>
            <input
              type="text"
              id="taskTitle"
              className="form-control"
              placeholder="e.g. Build Login API"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="taskDesc" className="form-label">
              Description
            </label>
            <textarea
              id="taskDesc"
              className="form-control"
              rows="3"
              placeholder="Short summary of task objectives..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="taskAssignee" className="form-label">
                Assigned To
              </label>
              <input
                type="text"
                id="taskAssignee"
                className="form-control"
                list="assigneeList"
                placeholder="Select or type member name"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                required
              />
              <datalist id="assigneeList">
                {collaborators.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="form-group">
              <label htmlFor="taskPriority" className="form-label">
                Priority
              </label>
              <select
                id="taskPriority"
                className="form-control"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="taskDueDate" className="form-label">
                Due Date
              </label>
              <input
                type="date"
                id="taskDueDate"
                className="form-control"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="taskStatus" className="form-label">
                Initial Column
              </label>
              <select
                id="taskStatus"
                className="form-control"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="TODO">TODO</option>
                <option value="IN_PROGRESS">IN PROGRESS</option>
                <option value="REVIEW">REVIEW</option>
                <option value="DONE">DONE</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Prerequisite Dependencies</label>
            <p className="form-help">
              Task will remain LOCKED until all selected tasks are moved to
              DONE.
            </p>
            <div className="dependency-selector">
              {availableDeps.length === 0 ? (
                <span
                  style={{
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                    padding: 4,
                    display: 'block',
                  }}
                >
                  {editingTask
                    ? 'No other tasks to depend on yet.'
                    : 'No prerequisite tasks yet.'}
                </span>
              ) : (
                availableDeps.map((t) => (
                  <label key={t.id} className="checkbox-option">
                    <input
                      type="checkbox"
                      checked={selectedDeps.includes(t.id)}
                      onChange={() => toggleDep(t.id)}
                    />
                    <span>
                      {t.title} ({t.status})
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {editingTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function TaskModal({
  isOpen,
  editingTask,
  tasks,
  defaultAssignee,
  collaborators = [],
  onClose,
  onSubmit,
}) {
  return (
    <div
      className={`modal-backdrop${isOpen ? ' active' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {isOpen && (
        <TaskModalForm
          key={editingTask?.id || 'create'}
          editingTask={editingTask}
          tasks={tasks}
          defaultAssignee={defaultAssignee}
          collaborators={collaborators}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </div>
  );
}
