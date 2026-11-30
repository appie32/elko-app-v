'use client'

import ProductPictogram from '@/components/ProductPictogram'

const meshImages: Record<string, string> = {
  'Standaard horgaas': 'gaas-standaard.webp',
  'Premium / pollenwerend gaas': 'gaas-premium.webp',
  'Premium / anti-pollen gaas': 'gaas-premium.webp',
}

type Props = {
  value: string
  choices: string[]
  onChange: (choice: string) => void
}

export default function MeshPicker({value, choices, onChange}: Props) {
  if (!choices.length) return null
  return <div style={{marginTop:10, gridColumn:'1 / -1'}}>
    <strong>Gaassoort</strong>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(160px, 1fr))',gap:9,marginTop:8}}>
      {choices.map(choice => <button key={choice} type="button" aria-pressed={value === choice}
        onClick={() => onChange(choice)}
        style={{display:'flex', alignItems:'center', textAlign:'left', gap:10, borderRadius:12,
          background:value===choice?'#f4ede2':'#fff', color:'#30271d',
          border:value===choice?'2px solid #4A3520':'1px solid #d7d0c5',padding:9,minHeight:70}}>
        {meshImages[choice]
          ? <img src={`/elko-producten/${meshImages[choice]}`} alt="" width={60} height={60}
              style={{width:60,height:60,objectFit:'cover',flexShrink:0,borderRadius:8}}/>
          : <span style={{width:60,height:60,display:'flex',alignItems:'center',justifyContent:'center',borderRadius:8,background:'#f4f1ed',flexShrink:0}}><ProductPictogram group="Horren" size={34}/></span>}
        <span style={{fontSize:13,fontWeight:600}}>{choice}</span>
      </button>)}
    </div>
    {choices.length===1 && <p className="muted" style={{fontSize:12,marginTop:5}}>Dit product heeft één vaste gaassoort.</p>}
  </div>
}
