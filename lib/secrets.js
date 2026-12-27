import { createHash, randomBytes, randomInt } from 'node:crypto'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

export const makeToken = () => randomBytes(32).toString('base64url')
export const makeCode = () => String(randomInt(1000000)).padStart(6, '0')
// An address nobody can guess.
export const makeAddress = () => Array.from({ length: 16 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
export const hash = (text) => createHash('sha256').update(text).digest('hex')
