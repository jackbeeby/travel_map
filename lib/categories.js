// The kinds of places you can save. To add one: add a line here and give it an
// icon in components/CategoryIcon.js. A test checks that none is forgotten.
//
// `keywords` are used to guess the category from Google place types, FacilMap
// icon names, or words in an import file.
export const CATEGORIES = [
  { id: 'food', label: 'Food', color: '#d9480f', keywords: ['food', 'restaurant', 'eat', 'dining', 'meal', 'pizza', 'pizzeria', 'fastfood', 'bakery', 'ramen', 'sushi', 'burger', 'diner', 'dinner', 'lunch', 'cutlery'] },
  { id: 'cafe', label: 'Cafe', color: '#8f5b34', keywords: ['cafe', 'café', 'coffee', 'tea', 'brunch', 'breakfast', 'dessert', 'cream', 'icecream'] },
  { id: 'bar', label: 'Bar', color: '#a61e4d', keywords: ['bar', 'pub', 'beer', 'biergarten', 'wine', 'winery', 'brewery', 'cocktail', 'nightlife', 'club', 'glass'] },
  { id: 'hike', label: 'Hike', color: '#2b8a3e', keywords: ['hike', 'hiking', 'trail', 'trailhead', 'trek', 'trekking', 'walk', 'peak', 'mountain', 'summit', 'climbing', 'hillclimbing'] },
  { id: 'nature', label: 'Nature', color: '#5c940d', keywords: ['nature', 'natural', 'park', 'forest', 'garden', 'waterfall', 'lake', 'river', 'cave', 'island', 'wildlife', 'deciduous', 'coniferous', 'tree'] },
  { id: 'beach', label: 'Beach', color: '#0b7fab', keywords: ['beach', 'swim', 'swimming', 'surf', 'surfing', 'snorkel', 'snorkeling', 'diving', 'bay'] },
  { id: 'viewpoint', label: 'Viewpoint', color: '#6741d9', keywords: ['viewpoint', 'view', 'lookout', 'scenic', 'observation', 'panorama', 'sunset'] },
  { id: 'photography', label: 'Photography', color: '#b7791f', keywords: ['photo', 'photos', 'photography', 'camera', 'sight', 'sights', 'sightseeing', 'landmark', 'attraction', 'monument', 'castle', 'church', 'temple', 'shrine', 'mosque', 'worship', 'ruin', 'archaeological', 'historic', 'historical', 'tourist', 'tower', 'palace'] },
  { id: 'museum', label: 'Museum', color: '#364fc7', keywords: ['museum', 'gallery', 'art', 'theatre', 'theater', 'library', 'cinema'] },
  { id: 'activity', label: 'Activity', color: '#c2255c', keywords: ['activity', 'activities', 'amusement', 'zoo', 'aquarium', 'spa', 'sport', 'ski', 'skiing', 'golf', 'tour', 'stadium', 'playground', 'entertainment', 'onsen', 'experience'] },
  { id: 'shopping', label: 'Shopping', color: '#ae3ec9', keywords: ['shopping', 'shop', 'store', 'market', 'marketplace', 'mall', 'supermarket', 'boutique'] },
  { id: 'stay', label: 'Stay', color: '#1864ab', keywords: ['stay', 'hotel', 'hostel', 'motel', 'lodging', 'accommodation', 'campground', 'camping', 'camp', 'chalet', 'resort', 'airbnb', 'sleep', 'bed', 'alpinehut', 'home'] },
  { id: 'transport', label: 'Transport', color: '#495057', keywords: ['transport', 'transportation', 'airport', 'station', 'ferry', 'bus', 'train', 'subway', 'parking', 'harbour', 'harbor'] },
  { id: 'other', label: 'Other', color: '#5f6b6d', keywords: [] },
]

export function getCategory(id) {
  return CATEGORIES.find((category) => category.id === id) || CATEGORIES.at(-1)
}

// Returns the category of the first word we recognise, or 'other'.
export function guessCategory(text) {
  const words = String(text || '').toLowerCase().split(/[^\p{L}]+/u)
  for (const word of words) {
    const singular = word.replace(/s$/, '')
    const match = CATEGORIES.find((c) => c.id === word || c.keywords.includes(word) || c.keywords.includes(singular))
    if (match) return match.id
  }
  return 'other'
}
