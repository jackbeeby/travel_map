import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { describeMessage, getReelPage, isFromInstagram, parseMessage, readReels } from '../lib/instagram.js'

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
    { sourceId: 'reel:123', url: 'https://example.com/reel', link: '', caption: 'Best ramen in Osaka', error: '' },
  ])
})

test('a link to the page of a reel is kept as a link', () => {
  const page = { ...reel, payload: { ...reel.payload, url: 'https://www.instagram.com/reel/Ab_1-x/?igsh=abc' } }
  assert.deepEqual(readReels(wrap({ mid: 'm1', attachments: [page] })), [
    { sourceId: 'reel:123', url: '', link: 'https://www.instagram.com/reel/Ab_1-x/', caption: 'Best ramen in Osaka', error: '' },
  ])
  for (const other of ['https://www.instagram.com/someone/', 'https://www.instagram.com.evil.com/reel/a/', 'http://www.instagram.com/reel/a/', undefined]) {
    assert.equal(getReelPage(other), '', String(other))
  }
})

test('reels whose long IDs differ only in the last digit stay apart', () => {
  const read = (id) => {
    const body = JSON.stringify(wrap({ mid: 'm1', attachments: [reel] })).replace(':123,', `:${id},`)
    return readReels(parseMessage(body))[0].sourceId
  }
  assert.equal(read('17900000000000001'), 'reel:17900000000000001')
  assert.equal(read('17900000000000002'), 'reel:17900000000000002')
  assert.equal(read('123'), 'reel:123')
})

test('a reel without its video is kept, with the reason', () => {
  const [missing] = readReels(wrap({ mid: 'm1', attachments: [{ type: 'ig_reel', payload: { title: 'Hi' } }] }))
  assert.equal(missing.url, '')
  assert.match(missing.error, /did not include/)
  assert.match(readReels(wrap({ mid: 'm2', is_unsupported: true }))[0].error, /did not include/)
})

test('the log says what arrived, without private details', () => {
  const secret = { ...reel, payload: { ...reel.payload, url: 'https://example.com/reel?signature=abc' } }
  assert.equal(describeMessage(wrap({ mid: 'm1', attachments: [secret] })), 'ig_reel (reel_video_id, title, url) at example.com/reel')
  assert.equal(describeMessage(wrap({ mid: 'm1', text: 'Hello' })), 'a message without attachments')
  assert.equal(describeMessage(null), 'a message without attachments')
})

test('other messages are ignored', () => {
  assert.deepEqual(readReels(wrap({ mid: 'm1', text: 'Hello' })), [])
  assert.deepEqual(readReels(wrap({ mid: 'm1', is_echo: true, attachments: [reel] })), [])
  assert.deepEqual(readReels(wrap({ mid: 'm1', attachments: [{ type: 'audio', payload: { url: 'https://a.b' } }] })), [])
  assert.deepEqual(readReels({ object: 'page', entry: [] }), [])
  assert.deepEqual(readReels(null), [])
})
