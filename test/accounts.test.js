import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { getAddressProblem } from '../lib/address.js'
import { canEdit } from '../lib/maps.js'
import { getInitials } from '../lib/people.js'
import { makeAddress, makeCode } from '../lib/secrets.js'
import { cleanEmail } from '../lib/signIn.js'

test('an address is letters, digits, - and _, and not a page of the app', () => {
  for (const fine of ['mypublicmap', 'Japan-2027', 'w5TestAddrDXDgL0', 'a_b']) assert.equal(getAddressProblem(fine), '', fine)
  for (const wrong of ['', 'ab', 'a/b', 'a b', '-abc', 'a.b.c', 'é-map', 'x'.repeat(41), 'api', 'Settings', 'signin']) {
    assert.ok(getAddressProblem(wrong), wrong)
  }
})

// Fails when a page is added that a map could take the address of.
test('every page of the app is a reserved address', () => {
  const pages = readdirSync(new URL('../app', import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('[')).map((entry) => entry.name)
  for (const page of pages) assert.ok(getAddressProblem(page), page)
})

test('made up addresses and codes are valid', () => {
  for (let i = 0; i < 50; i++) {
    assert.equal(getAddressProblem(makeAddress()), '')
    assert.match(makeCode(), /^\d{6}$/)
  }
})

test('visitors edit public maps only, members and the owner always', () => {
  assert.ok(canEdit({ is_public: true }, 'visitor'))
  assert.ok(!canEdit({ is_public: false }, 'visitor'))
  assert.ok(canEdit({ is_public: false }, 'member'))
  assert.ok(canEdit({ is_public: false }, 'owner'))
})

test('emails are tidied, and only one at a time is allowed', () => {
  assert.equal(cleanEmail(' Me@Example.com '), 'me@example.com')
  for (const wrong of ['', 'me', 'me@example', 'a@b.cc, d@e.ff', 'a@b.cc\nBcc: d@e.ff', null]) assert.throws(() => cleanEmail(wrong), /email/, String(wrong))
})

test('initials come from the first and last name', () => {
  assert.equal(getInitials('Ada Lovelace'), 'AL')
  assert.equal(getInitials(' ada  king lovelace '), 'AL')
  assert.equal(getInitials('Sam'), 'S')
})
