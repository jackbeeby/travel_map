import { describeMessage, isFromInstagram, parseMessage, readReels } from '../../../lib/instagram.js'
import { broadcastChange } from '../../../lib/live.js'
import { addReel, convertWaiting } from '../../../lib/media.js'
import { hasStorage } from '../../../lib/storage.js'

// Instagram calls this, so it must be reachable from the internet. See docs/INSTAGRAM.md.
export const dynamic = 'force-dynamic'

const MAX_SIZE = 1024 * 1024 // messages are text, so 1 MB is plenty
const refuse = (status) => new Response(null, { status })

// Meta calls this once, to check that the address is ours.
export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const token = process.env.INSTAGRAM_VERIFY_TOKEN
  if (!token || searchParams.get('hub.verify_token') !== token) return refuse(403)
  return new Response(searchParams.get('hub.challenge'), { headers: { 'Content-Type': 'text/plain' } })
}

// Meta calls this for every message. It only queues the work, as Meta wants a quick
// answer. Anything but 200 makes it try again later.
export async function POST(request) {
  const secret = process.env.INSTAGRAM_APP_SECRET
  if (!secret || !hasStorage) {
    console.error('Instagram: refused, INSTAGRAM_APP_SECRET or the S3 settings are missing')
    return refuse(503)
  }

  const body = await readText(request.body)
  if (body === null) return refuse(413)
  if (!isFromInstagram(body, request.headers.get('x-hub-signature-256'), secret)) {
    console.error('Instagram: refused, the signature does not match INSTAGRAM_APP_SECRET')
    return refuse(403)
  }

  const message = parseMessage(body)
  const reels = readReels(message)
  console.log(`Instagram: ${describeMessage(message)}, ${reels.length} to save`)
  for (const reel of reels) await addReel(reel)
  if (reels.length > 0) {
    broadcastChange()
    convertWaiting()
  }
  return new Response('OK')
}

// Returns null when it is too long. Stops reading then, as anyone can call this.
async function readText(stream) {
  const chunks = []
  let size = 0
  for await (const chunk of stream || []) {
    size += chunk.length
    if (size > MAX_SIZE) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString()
}
