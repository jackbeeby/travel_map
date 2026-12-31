import {
  BedDouble, Binoculars, Camera, Coffee, MapPin, Mountain, Palette,
  ShoppingBag, Ticket, TreePine, Umbrella, Utensils, Wine,
} from 'lucide-react'

// Browse more icons at https://lucide.dev/icons
const ICONS = {
  food: Utensils,
  cafe: Coffee,
  bar: Wine,
  hike: Mountain,
  nature: TreePine,
  beach: Umbrella,
  viewpoint: Binoculars,
  photography: Camera,
  museum: Palette,
  activity: Ticket,
  shopping: ShoppingBag,
  stay: BedDouble,
  other: MapPin,
}

export default function CategoryIcon({ category, size = 18 }) {
  const Icon = ICONS[category] || MapPin
  return <Icon size={size} strokeWidth={2} aria-hidden="true" />
}
