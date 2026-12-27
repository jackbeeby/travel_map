// Where the app is reached, such as https://maps.example.com. Passkeys only work on the
// address they were made for, so this cannot be guessed from a request.
const DEFAULT = 'http://localhost:3000'

function read() {
  try {
    return new URL(process.env.APP_URL || DEFAULT)
  } catch {
    console.error('APP_URL is not a full address, such as https://maps.example.com')
    return new URL(DEFAULT)
  }
}

export const appUrl = read()
