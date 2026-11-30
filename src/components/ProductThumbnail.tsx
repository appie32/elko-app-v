'use client'

import { useEffect, useState } from 'react'
import ProductPictogram from '@/components/ProductPictogram'

// V8: de meegestuurde productfoto's als vierkante thumbnails in public/elko-producten/.
// Klikplissé heeft bewust een neutrale technische schets.
// Onbeschikbare foto's vallen terug op de bestaande pictogrammen.
const images: Record<string, string> = {
  'Klikplissé raamhor': 'klikplisse-raamhor.svg',
  'Opbouw plissé raamhor': 'opbouw-plisse-raamhor.webp',
  'Dakraamhor': 'dakraamhor.webp',
  'Enkele plissé hordeur': 'enkele-plisse-hordeur.webp',
  'Dubbele plissé hordeur': 'dubbele-plisse-hordeur.webp',
  'Luxe schuifhordeur': 'luxe-schuifhordeur.webp',
  'Scharnierhordeur': 'scharnierhordeur.webp',
  'Duo opbouw plissé raamhor': 'duo-opbouw-plisse-raamhor.webp',
  'Plisségordijnen': 'plissegordijnen.webp',
  'Plissé in frame': 'plisse-in-frame.webp',
  'Duo / Day & Night plissé': 'duo-day-night-plisse.webp',
  'Plissé & hor': 'plisse-en-hor.webp',
  'Veranda plissé': 'veranda-plisse.webp',
  'Dakraam plissé': 'dakraam-plisse.webp',
  'Solar screens': 'solar-screen.webp',
  'Elektrische screens': 'elektrisch-screen.webp',
  'Solar rolluiken': 'solar-rolluik.webp',
  'Elektrische rolluiken': 'elektrisch-rolluik.webp',
}

type Props = { group: string; product?: string; size?: number }
export default function ProductThumbnail({ group, product, size = 42 }: Props) {
  const [failed, setFailed] = useState(false)
  const filename = product ? images[product] : undefined
  useEffect(() => { setFailed(false) }, [filename])
  if (!filename || failed) return <ProductPictogram group={group} product={product} size={size}/>
  return <img src={`/elko-producten/${filename}`} width={size} height={size}
    onError={() => setFailed(true)} alt="" loading="lazy"
    style={{ width:size, height:size, objectFit:'contain', borderRadius:7, border:'1px solid #e8e1d8', flexShrink:0 }} />
}
