import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { isFromInstagram, readReels } from '../lib/instagram.js'

const wrap = (message) => ({ object: 'instagram', entry: [{ id: '1', messaging: [{ sender: { id: '2' }, message }] }] })
const reel = { type: 'ig_reel', payload: { reel_video_id: 123, title: 'Best ramen in Osaka', url: 'https://example.com/reel' } }

test('only messages with the right signature are from Instagram', () => {
  const sign = (body, secret) => `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`
  assert.ok(isFromInstagram('{"é":1}', sign('{"é":1}', 'secret'), 'secret'))
  for (const wrong of [sign('{}', 'other'), sign('{"a":1}', 'secret'), 'sha256=', '', null]) {
    assert.ok(!isFromInstagram('{}', wrong, 'secret'), String(wrong))
  }
})

test('a shared reel is read with its caption', () => {
  assert.deepEqual(readReels(wrap({ mid: 'm1', attachments: [reel] })), [
    { sourceId: 'reel:123', url: 'https://example.com/reel', caption: 'Best ramen in Osaka', error: '' },
  ])
})

test('a reel without its video is kept, with the reason', () => {
  const [missing] = readReels(wrap({ mid: 'm1', attachments: [{ type: 'ig_reel', payload: { title: 'Hi' } }] }))
  assert.equal(missing.url, '')
  assert.match(missing.error, /did not include/)
  assert.match(readReels(wrap({ mid: 'm2', is_unsupported: true }))[0].error, /did not include/)
})

test('other messages are ignored', () => {
  assert.deepEqual(readReels(wrap({ mid: 'm1', text: 'Hello' })), [])
  assert.deepEqual(readReels(wrap({ mid: 'm1', is_echo: true, attachments: [reel] })), [])
  assert.deepEqual(readReels(wrap({ mid: 'm1', attachments: [{ type: 'audio', payload: { url: 'https://a.b' } }] })), [])
  assert.deepEqual(readReels({ object: 'page', entry: [] }), [])
  assert.deepEqual(readReels(null), [])
})
