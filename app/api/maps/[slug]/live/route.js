import { mapApi } from '../../../../../lib/api.js'
import { subscribe } from '../../../../../lib/live.js'

export const dynamic = 'force-dynamic'

// A connection that stays open. The browser gets a message on every change
// (Server-Sent Events), which is what keeps two devices in step.
export const GET = mapApi('look', async ({ request, map }) => {
  const encoder = new TextEncoder()
  let stop = () => {}

  const stream = new ReadableStream({
    start(controller) {
      const send = (text) => {
        try {
          controller.enqueue(encoder.encode(text))
        } catch {
          stop() // The browser has gone away.
        }
      }
      const unsubscribe = subscribe(map.id, () => send('data: changed\n\n'))
      // Regular traffic stops proxies from closing a quiet connection.
      const heartbeat = setInterval(() => send(': still here\n\n'), 25000)
      stop = () => {
        clearInterval(heartbeat)
        unsubscribe()
      }
      request.signal.addEventListener('abort', () => stop())
      send(': connected\n\n')
    },
    cancel() {
      stop()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
})
