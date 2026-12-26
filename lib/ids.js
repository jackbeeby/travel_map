// Turns the id in an address into a number, or null when it cannot be one.
export function readId(text) {
  return /^\d{1,9}$/.test(text) ? Number(text) : null
}
