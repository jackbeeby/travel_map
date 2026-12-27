import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isAccepted } from '../lib/uploads.js'

test('only photos and videos can be dropped', () => {
  assert.ok(isAccepted({ type: 'image/jpeg' }, 'image/*,video/*'))
  assert.ok(isAccepted({ type: 'video/quicktime' }, 'image/*,video/*'))
  assert.ok(isAccepted({ type: '' }, 'video/*')) // the server decides
  assert.ok(!isAccepted({ type: 'image/jpeg' }, 'video/*'))
  assert.ok(!isAccepted({ type: 'application/pdf' }, 'image/*,video/*'))
})
