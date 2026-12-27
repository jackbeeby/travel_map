// The address of a map: the part after the /, as in maps.example.com/mypublicmap.
// Also used in the browser.

// Pages of the app itself, and names that would confuse people or programs.
const RESERVED = [
  'api', 'settings', 'signin', 'signup', 'signout', 'sign-in', 'login', 'logout', 'account', 'admin',
  'maps', 'map', 'new', 'mcp', 'oauth', 'about', 'help', 'privacy', 'terms', 'static', 'public', 'assets',
]

// Returns what is wrong with an address, or an empty text when it is fine.
export function getAddressProblem(address) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/.test(address)) {
    return 'Use 3 to 40 letters, digits, - or _, and start with a letter or digit.'
  }
  if (RESERVED.includes(address.toLowerCase())) return 'That address is used by the app itself. Choose another one.'
  return ''
}
