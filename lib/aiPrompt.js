import { CATEGORIES } from './categories.js'

// Paste this into any AI chat, followed by your messy notes. Its answer can go
// straight into the import box.
export const AI_PROMPT = `Convert the travel places I give you below into JSON for my map.

Reply with only a JSON array. Each place is an object with these fields:
- "name": the place's name, plus the city if the name alone is ambiguous
- "category": exactly one of ${CATEGORIES.map((c) => c.id).join(', ')}
- "notes": anything useful I wrote about it, keeping my wording
- "address": city and country at least, or the full address if I gave it
- "source_url": the social media or web link I gave for it, or ""
- "lat" and "lng": only if I gave the coordinates. Otherwise leave them out. Never guess them; my map looks them up.

Include every place, and do not add any I did not mention.

My places:
`
