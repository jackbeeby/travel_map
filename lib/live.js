// Tells every open browser that the data changed, so they can reload the list.
// This works in memory, which is fine while the app runs as a single container.
const listeners = (globalThis.liveListeners ??= new Set())

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function broadcastChange() {
  for (const listener of listeners) listener()
}
