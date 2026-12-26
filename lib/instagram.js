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

// Returns [{ sourceId, url, caption, error }] for the reels and posts in a message.
export function readReels(payload) {
  if (payload?.object !== 'instagram') return []
  return (payload.entry || [])
    .flatMap((entry) => entry.messaging || [])
    .filter(({ message }) => message?.mid && !message.is_echo && !message.is_deleted)
    .flatMap(({ message }) => readMessage(message))
}

function readMessage({ mid, attachments = [], is_unsupported }) {
  const noVideo = { url: '', error: 'Instagram did not include this video. Save it yourself and add it with "Add a video".' }
  if (is_unsupported) return [{ sourceId: mid, caption: '', ...noVideo }]

  return attachments
    .filter(({ type }) => MEDIA_TYPES.includes(type))
    .map(({ payload }, index) => {
      const hasLink = String(payload?.url).startsWith('https://')
      return {
        // The same reel has the same ID in every message, so it is saved once.
        sourceId: payload?.reel_video_id ? `reel:${payload.reel_video_id}` : `${mid}:${index}`,
        caption: String(payload?.title || '').slice(0, 5000),
        ...(hasLink ? { url: payload.url, error: '' } : noVideo),
      }
    })
}
