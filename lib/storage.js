import { openAsBlob } from 'node:fs'
import { AwsClient } from 'aws4fetch'

// Keeps files in S3 storage. Made for Cloudflare R2, but any S3 service works, as
// long as browsers can reach its address too. The bucket stays private.
const LINK_TIME = 3600 // seconds that a link to a file works

const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env

export const hasStorage = Boolean(S3_ENDPOINT && S3_BUCKET && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY)

export const NO_STORAGE = 'Photos and videos cannot be saved here yet: storage is not set up. See docs/STORAGE.md.'

const client = hasStorage && new AwsClient({
  accessKeyId: S3_ACCESS_KEY_ID,
  secretAccessKey: S3_SECRET_ACCESS_KEY,
  service: 's3',
  region: 'auto',
})

const getAddress = (key) => `${S3_ENDPOINT.replace(/\/+$/, '')}/${S3_BUCKET}/${key}`

export async function putFile(key, path, type) {
  // A file never changes under the same name, so browsers may keep it.
  await send('PUT', key, { 'Content-Type': type, 'Cache-Control': 'private, max-age=31536000, immutable' }, await openAsBlob(path))
}

export async function deleteFile(key) {
  await send('DELETE', key)
}

// A link that works for a while, also for someone without the keys.
export async function getLink(key) {
  const signed = await client.sign(`${getAddress(key)}?X-Amz-Expires=${LINK_TIME}`, { aws: { signQuery: true } })
  return signed.url
}

async function send(method, key, headers, body) {
  const signed = await client.sign(getAddress(key), { method, headers })
  const response = await fetch(signed.url, {
    method,
    headers: signed.headers,
    body,
    cache: 'no-store',
    signal: AbortSignal.timeout(10 * 60 * 1000),
  })
  if (!response.ok) throw new Error(`The storage answered ${response.status}: ${(await response.text()).slice(0, 300)}`)
}
