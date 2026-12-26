// Everything that talks to Google Places. `placesLibrary` comes from
// useMapsLibrary('places') and is null until Google Maps has loaded.
import { guessCategory } from './categories.js'
import { newLocation } from './locations.js'

// Only ask for what we use: Google charges more for extra fields.
const PLACE_FIELDS = ['displayName', 'formattedAddress', 'location', 'viewport', 'types', 'primaryType']

const AREA_TYPES = [
  'continent', 'country', 'administrative_area_level_1', 'administrative_area_level_2',
  'administrative_area_level_3', 'locality', 'postal_town', 'sublocality', 'neighborhood',
  'postal_code', 'colloquial_area', 'archipelago',
]

// Cities, countries and so on: somewhere to look around, not a pin to save.
export function isArea(types) {
  return (types || []).some((type) => AREA_TYPES.includes(type))
}

export async function getSuggestions(placesLibrary, { input, sessionToken, bounds }) {
  const { suggestions } = await placesLibrary.AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input,
    sessionToken,
    ...(bounds ? { locationBias: bounds } : {}),
  })
  return suggestions.map((s) => s.placePrediction).filter(Boolean)
}

// Turns a suggestion into { location, viewport }, ready for the form.
export async function getPlaceFromSuggestion(prediction) {
  return readPlace(prediction.toPlace())
}

export async function getPlaceById(placesLibrary, id) {
  return readPlace(new placesLibrary.Place({ id }))
}

async function readPlace(place) {
  await place.fetchFields({ fields: PLACE_FIELDS })
  return toResult(place)
}

// The best match for a line of text, or null. Used by the import.
export async function findPlace(placesLibrary, textQuery) {
  const { places } = await placesLibrary.Place.searchByText({
    textQuery,
    fields: PLACE_FIELDS,
    maxResultCount: 1,
  })
  return places.length ? toResult(places[0]) : null
}

function toResult(place) {
  return {
    viewport: place.viewport?.toJSON() || null,
    location: newLocation({
      name: place.displayName || '',
      lat: place.location.lat(),
      lng: place.location.lng(),
      category: guessCategory([place.primaryType, ...(place.types || [])].filter(Boolean).join(' ')),
      address: place.formattedAddress || '',
      google_place_id: place.id || '',
    }),
  }
}
