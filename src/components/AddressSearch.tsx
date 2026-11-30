'use client'

import {useEffect,useRef,useState} from 'react'
export type NLAddress = {street:string;houseNumber:string;postalCode:string;city:string}
type Suggestion = {id:string;label:string}
export default function AddressSearch({onChoose,label='Adres zoeken (optioneel)'}:{onChoose:(address:NLAddress)=>void;label?:string}) {
  const [query,setQuery]=useState('')
  const [results,setResults]=useState<Suggestion[]>([])
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const seq=useRef(0)
  useEffect(()=>{
    const current=++seq.current
    setResults([])
    if(query.trim().length<3) return
    const timer=setTimeout(async()=>{
      setBusy(true)
      try {
        const res=await fetch(`/api/address?q=${encodeURIComponent(query.trim())}`)
        const body=await res.json()
        if(current!==seq.current)return
        setResults(Array.isArray(body.suggestions)?body.suggestions:[])
        setMessage(body.error||'')
      }catch{if(current===seq.current)setMessage('Adreszoeken niet beschikbaar; handmatig invullen kan altijd.')}
      finally{if(current===seq.current)setBusy(false)}
    },330)
    return ()=>clearTimeout(timer)
  },[query])
  async function choose(item:Suggestion){
    seq.current++
    setQuery(item.label);setResults([]);setBusy(true)
    try {
      const res=await fetch(`/api/address?id=${encodeURIComponent(item.id)}`)
      const body=await res.json()
      if(!res.ok||!body.address)throw new Error(body.error||'Onbekend adres')
      onChoose(body.address as NLAddress);setMessage('Adres ingevuld. Je kunt de velden hieronder nog aanpassen.')
    } catch {setMessage('Kon adres niet invullen. Je kunt het hieronder handmatig invoeren.')}
    finally{setBusy(false)}
  }
  return <div style={{margin:'13px 0 16px',position:'relative'}}>
    <label>{label}<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setMessage('')}}
      autoComplete="off" placeholder="Bijv. postcode + nummer of straatnaam + woonplaats"/>
    </label>
    {busy&&<p className="muted" style={{fontSize:12}}>Adressen zoeken...</p>}
    {!!results.length&&<div role="listbox" aria-label="Adresresultaten" style={{background:'#fff',border:'1px solid #d6c9b8',borderRadius:9,marginTop:4,overflow:'hidden'}}>
      {results.map(item=><button type="button" role="option" aria-selected={false} key={item.id}
        onClick={()=>choose(item)} style={{display:'block',textAlign:'left',width:'100%',background:'#fff',border:0,borderBottom:'1px solid #eee',padding:'11px 13px',color:'#172a3a'}}>{item.label}</button>)}
    </div>}
    {message&&<p role="status" className="muted" style={{fontSize:12,margin:'5px 0'}}>{message}</p>}
  </div>
}
