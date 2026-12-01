'use client'

import ProductPictogram from '@/components/ProductPictogram'
import { ELKO_MESH_ICONS, elkoIconUrl } from '@/lib/elko-icons'

type Props = { value:string; choices:string[]; onChange:(value:string)=>void }
function meshDisplay(value:string){
  if(/petscreen/i.test(value)) return {label:'Petscreen', icon:ELKO_MESH_ICONS.petscreen, detail:'Versterkte gaasoptie; leveranciersterm Pettul'}
  if(/premium|pollen/i.test(value)) return {label:'Premium gaas', icon:ELKO_MESH_ICONS.premium, detail:'Leveranciersterm Pettul'}
  if(/standaard/i.test(value)) return {label:'Standaard gaas', icon:ELKO_MESH_ICONS.standaard, detail:'Leveranciersterm Normal'}
  return {label:value,icon:'',detail:''}
}
/** Elke gaasoptie wordt als productkaart getoond; geen claims over filterrendement. */
export default function MeshPicker({value,choices,onChange}:Props){
  if(!choices.length)return null
  return <div style={{marginTop:12,gridColumn:'1 / -1'}}>
    <strong>Gaassoort</strong>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:10,marginTop:10}}>
      {choices.map(option=>{
        const info=meshDisplay(option),active=option===value
        return <button type="button" key={option} aria-pressed={active} onClick={()=>onChange(option)}
          style={{display:'flex',gap:12,alignItems:'center',textAlign:'left',minHeight:82,padding:10,borderRadius:12,cursor:'pointer',
            background:active?'#F5EFE4':'#fff',color:'#173247',border:active?'2px solid #B89B5E':'1px solid #ddd6ca'}}>
          {info.icon ? <img src={elkoIconUrl(info.icon)} width={62} height={62} alt="" aria-hidden="true"
              style={{width:62,height:62,flexShrink:0,borderRadius:10}}/>
            : <ProductPictogram group="Horren" size={62}/>}
          <span style={{display:'grid',gap:5}}>
            <strong style={{fontSize:14}}>{info.label}</strong>
            <span style={{fontSize:11,color:'#657077'}}>{info.detail}</span>
          </span>
        </button>
      })}
    </div>
    {choices.length===1 && <p className="muted" style={{fontSize:12,marginTop:6}}>Dit product heeft één vaste gaassoort.</p>}
  </div>
}
