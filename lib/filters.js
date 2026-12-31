// The filter box. `favourites` has ids of people, or 'anyone', and `addedBy` ids of people:
// other places are hidden. `fade` has 'planned' or 'visited': those places turn pale.
// Within a group one match is enough; the groups work together.
export const NO_FILTERS = { fade: [], favourites: [], addedBy: [] }

export const countFilters = (filters) => Object.values(filters).flat().length

export function isShown(place, categories, { favourites, addedBy }) {
  if (categories.length > 0 && !categories.includes(place.category)) return false
  if (addedBy.length > 0 && !addedBy.some((id) => place.added_by?.key === `user-${id}`)) return false
  if (favourites.length === 0) return true
  const likedBy = place.likedBy || []
  return favourites.includes('anyone') ? likedBy.length > 0 : likedBy.some((id) => favourites.includes(id))
}
