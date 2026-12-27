// Shows how a task from useTask ended.
export default function TaskMessage({ task }) {
  if (task.error) return <p className="error" role="alert">{task.error}</p>
  return task.done ? <p className="done" role="status">{task.done}</p> : null
}
