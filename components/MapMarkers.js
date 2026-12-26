import { useEffect, useRef } from 'react'
import { CATEGORIES } from '../lib/categories.js'
import CategoryIcon from './CategoryIcon.js'
import { createPinLayer } from './pinLayer.js'

// Hands the saved places to the canvas that draws them (see pinLayer.js).
// `layerRef` gives the map a way to ask which pin is under the pointer.
export default function MapMarkers({ map, layerRef, locations, selectedId, hoveredId, pointedIds }) {
  const drawings = useRef(null)

  useEffect(() => {
    const icons = {}
    const layer = createPinLayer(map, icons)
    layerRef.current = layer
    for (const svg of drawings.current.querySelectorAll('svg')) {
      const { id, color } = svg.parentElement.dataset
      icons[id] = { white: toImage(svg, '#fff', layer.refresh), color: toImage(svg, color, layer.refresh) }
    }
    return () => {
      layer.remove()
      layerRef.current = null
    }
  }, [map, layerRef])

  useEffect(() => {
    layerRef.current.update({
      locations,
      soloId: selectedId,
      liftedIds: new Set([selectedId, hoveredId, ...pointedIds]),
      openIds: new Set(pointedIds),
    })
  }, [map, layerRef, locations, selectedId, hoveredId, pointedIds])

  // The icons, once, for the canvas to copy.
  return (
    <div ref={drawings} hidden>
      {CATEGORIES.map(({ id, color }) => (
        <span key={id} data-id={id} data-color={color}><CategoryIcon category={id} size={54} /></span>
      ))}
    </div>
  )
}

function toImage(svg, color, onReady) {
  const copy = svg.cloneNode(true)
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('stroke', color)
  const image = new Image()
  image.onload = onReady
  image.src = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`
  return image
}
