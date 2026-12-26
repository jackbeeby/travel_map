import { createHmac, timingSafeEqual } from 'node:crypto'

// Reads what Instagram sends us when someone messages our account.
// https://developers.facebook.com/documentation/business-messaging/instagram-messaging/webhooks

// The kinds of attachments that hold a post, a reel, or an own photo or video.
const MEDIA_TYPES = ['ig_reel', 'reel', 'ig_post', 'share', 'video', 'image']

// Instagram signs each message with our app secret. Anyone can find the address, so
// this is what tells real messages from fake ones.
export function isFromInstagram(body, signature, secret) {
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`)
  const received = Buffer.from(signature || '')
  return expected.length === received.length && timingSafeEqual(expected, received)
}

// Reads a message. Instagram's IDs can have more digits than a number in JavaScript
// can hold, which would make different reels look the same. Those are kept as text.
export function parseMessage(body) {
  return JSON.parse(body, (key, value, { source }) =>
    typeof value === 'number' && !Number.isSafeInteger(value) ? source : value)
}

// The page of a reel or post, without anything extra in the address. Empty for other links.
export function getReelPage(url) {
  const [page] = String(url).match(/^https:\/\/www\.instagram\.com\/(?:reel|p|tv)\/[\w-]+/) || []
  return page ? `${page}/` : ''
}

// Returns [{ sourceId, url, link, caption, error }] for the reels and posts in a message.
// Instagram sends either the address of the file (`url`) or of its page (`link`).
export function readReels(payload) {
  if (payload?.object !== 'instagram') return []
  return (payload.entry || [])
    .flatMap((entry) => entry.messaging || [])
    .filter(({ message }) => message?.mid && !message.is_echo && !message.is_deleted)
    .flatMap(({ message }) => readMessage(message))
}

// For the log: what kind of message it is, without what people wrote or secret links.
export function describeMessage(payload) {
  const messages = (payload?.entry || []).flatMap((entry) => entry.messaging || [])
  const attachments = messages.flatMap(({ message }) => message?.attachments || [])
  const parts = attachments.map(({ type, payload }) => {
    const address = URL.canParse(payload?.url) ? new URL(payload.url) : null
    return `${type} (${Object.keys(payload || {}).join(', ')}) at ${address ? address.host + address.pathname : 'no link'}`
  })
  if (messages.some(({ message }) => message?.is_unsupported)) parts.push('marked as unsupported')
  return parts.join('; ') || 'a message without attachments'
}

function readMessage({ mid, attachments = [], is_unsupported }) {
  const noVideo = { url: '', link: '', error: 'Instagram did not include this video. Save it yourself and add it with "Add a video".' }
  if (is_unsupported) return [{ sourceId: mid, caption: '', ...noVideo }]

  return attachments
    .filter(({ type }) => MEDIA_TYPES.includes(type))
    .map(({ payload }, index) => {
      const link = getReelPage(payload?.url)
      const hasFile = !link && String(payload?.url).startsWith('https://')
      return {
        // The same reel has the same ID in every message, so it is saved once.
        sourceId: payload?.reel_video_id ? `reel:${payload.reel_video_id}` : `${mid}:${index}`,
        caption: String(payload?.title || '').slice(0, 5000),
        ...(link ? { url: '', link, error: '' } : hasFile ? { url: payload.url, link: '', error: '' } : noVideo),
      }
    })
}
