// Tells every open browser that something on a map changed, so they can reload the list.
// This works in memory, which is fine while the app runs as a single container.
const listeners = (globalThis.mapListeners ??= new Map()) // map id -> functions

export function subscribe(mapId, listener) {
  if (!listeners.has(mapId)) listeners.set(mapId, new Set())
  const ofMap = listeners.get(mapId)
  ofMap.add(listener)
  return () => {
    ofMap.delete(listener)
    if (ofMap.size === 0 && listeners.get(mapId) === ofMap) listeners.delete(mapId)
  }
}

export function broadcastChange(mapId) {
  for (const listener of [...(listeners.get(mapId) || [])]) listener()
}
