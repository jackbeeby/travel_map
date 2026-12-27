// Whether a dropped file fits an `accept` such as "image/*,video/*". The file picker checks
// this itself. Without a type, such as some iPhone photos, the server finds out what it is.
export function isAccepted(file, accept) {
  return !file.type || accept.split(',').some((kind) => file.type.startsWith(kind.replace('*', '')))
}
