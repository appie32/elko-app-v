'use client'

import { useState } from 'react'
import ProductPictogram from '@/components/ProductPictogram'
import { ELKO_PRODUCT_ICONS, ELKO_GROUP_ICONS, elkoIconUrl } from '@/lib/elko-icons'

/** Backwards compatible export voor andere app-onderdelen. */
export { ELKO_PRODUCT_ICONS } from '@/lib/elko-icons'

type Props = {group: string; product?: string; size?: number}
/** V9.1: kleine vierkante, frontale, technisch herkenbare SVG-producticons. */
export default function ProductThumbnail({group,product,size=48}:Props){
  const [unavailable,setUnavailable] = useState('')
  const icon = product ? ELKO_PRODUCT_ICONS[product] || ELKO_GROUP_ICONS[group] : ELKO_GROUP_ICONS[group]
  if(!icon || unavailable===icon) return <ProductPictogram group={group} product={product} size={size}/>
  return <img key={icon} src={elkoIconUrl(icon)} width={size} height={size}
    alt="" aria-hidden="true" decoding="async" loading="lazy" onError={()=>setUnavailable(icon)}
    style={{width:size,height:size,objectFit:'contain',borderRadius:10,flexShrink:0,display:'block'}}/>
}
