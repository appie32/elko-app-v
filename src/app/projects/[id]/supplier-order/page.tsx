'use client'

import {useEffect,useMemo,useState} from 'react'
import {useParams} from 'next/navigation'
import Link from 'next/link'
import {supabase} from '@/lib/supabase/client'
import type {ProductLine,Project} from '@/lib/types'
import {supplierDetails,supplierText,turkishProduct} from '@/lib/supplier-order'

type SavedQuote = {
  id:string; quote_number:string; quote_date:string; status:string;
  product_lines_snapshot:ProductLine[]|null;
}
const allowedStatuses = ['Akkoord / opdracht','Bestelling doorgezet','Montage gepland','Gemonteerd','Afgerond']
const css = `@media print {
  @page {size:A4; margin:16mm 13mm;}
  body > div:first-child {display:none!important;}
  main {max-width:100%!important;padding:0!important;margin:0!important;}
  .supplier-controls {display:none!important;}
  .supplier-sheet {box-shadow:none!important;border:0!important;padding:0!important;max-width:none!important;margin:0!important;}
  .supplier-row {break-inside:avoid;page-break-inside:avoid;}
  .supplier-sheet {font-size:11pt!important;color:#111!important;}
}
`

export default function SupplierOrderPage() {
  const {id} = useParams<{id:string}>()
  const projectId = String(id)
  const [project,setProject] = useState<Project|null>(null)
  const [quotes,setQuotes] = useState<SavedQuote[]>([])
  const [selectedId,setSelectedId] = useState('')
  const [notesById,setNotesById] = useState<Record<string,string>>({})
  const [generalNote,setGeneralNote] = useState('')
  const [confirmed,setConfirmed] = useState(false)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  useEffect(()=>{
    let active = true
    async function load(){
      const [projectResult, quoteResult] = await Promise.all([
        supabase.from('projects').select('*').eq('id',projectId).single(),
        supabase.from('quotes').select('id,quote_number,quote_date,status,product_lines_snapshot').eq('project_id',projectId)
          .order('created_at',{ascending:false}).limit(100),
      ])
      if(!active)return
      if(projectResult.error||quoteResult.error){setError(projectResult.error?.message||quoteResult.error?.message||'Laden mislukt');setLoading(false);return}
      setProject(projectResult.data as Project)
      const existing = (quoteResult.data||[]) as SavedQuote[]
      setQuotes(existing)
      setSelectedId(existing[0]?.id||'')
      setLoading(false)
    }
    load()
    return ()=>{active=false}
  },[projectId])
  const chosen = quotes.find(q=>q.id===selectedId)
  const lines = useMemo(()=>[...(chosen?.product_lines_snapshot||[])].sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)),[chosen])
  const allowed = !!project && allowedStatuses.includes(project.status)
  const ready = allowed && confirmed && !!chosen && lines.length>0
  const now = new Date().toLocaleDateString('tr-TR')
  const orderText = supplierText({
    quoteNumber:chosen?.quote_number||'-',
    projectCode:project?.project_name||projectId.slice(0,8),
    date:now,lines,notesById,generalNote,
  })
  function downloadText(){
    if(!ready)return
    const data = new Blob(['\uFEFF',orderText],{type:'text/plain;charset=utf-8'})
    const url = URL.createObjectURL(data)
    const a=document.createElement('a');a.href=url
    a.download=`Siparis-${(chosen?.quote_number||'ELKO').replace(/[^a-zA-Z0-9-]/g,'')}.txt`
    document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)
  }
  if(loading)return <div className="card">Bestelling laden...</div>
  if(error)return <div className="card" role="alert">Bestelling niet beschikbaar: {error}. <Link href="/login">Inloggen</Link></div>
  if(!project)return <div className="card">Project niet gevonden.</div>
  return <>
    <style>{css}</style>
    <div className="card supplier-controls">
      <h1>Turkstalige bestellijst</h1>
      <p className="muted">Deze bestelbon is gebaseerd op een <strong>opgeslagen offertesnapshot</strong>, niet op later gewijzigde productregels. Er wordt nog niets verzonden of in de database als bestelling opgeslagen.</p>
      <div className="row"><Link className="button secondary" href={`/projects/${projectId}`}>Terug naar project</Link></div>
      {!allowed && <p role="alert" style={{color:'#a32828'}}>Deze functie is pas beschikbaar na klantakkoord. Zet eerst de projectstatus op <strong>Akkoord / opdracht</strong>.</p>}
      <label>Goedgekeurde offerte
        <select value={selectedId} onChange={e=>{setSelectedId(e.target.value);setConfirmed(false);setNotesById({})}}>
          {quotes.map(q=><option key={q.id} value={q.id}>{q.quote_number} — {q.quote_date||'-'}</option>)}
        </select>
      </label>
      {!quotes.length && <p role="alert">Er is nog geen opgeslagen offerte. Sla eerst de offerte met de definitieve maten op.</p>}
      <label style={{display:'flex',gap:9,alignItems:'flex-start',margin:'16px 0'}}>
        <input style={{width:'auto',marginTop:4}} type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
        Ik heb het klantakkoord gecontroleerd, de juiste offerte geselecteerd en maten en uitvoeringen vergeleken met de inmeting.
      </label>
      <p className="muted">Vul hieronder desgewenst opmerkingen voor de leverancier <strong>in het Turks</strong> in. Nederlandse interne/montagenotities worden niet automatisch vertaald; de productwaarden hieronder wel waar een vaste vertaling bekend is.</p>
      {lines.map((l,i)=><label key={l.id||String(i)} style={{marginTop:12}}>Leveranciersopmerking (TR) — {turkishProduct(l.product_type)} / {l.room}
        <textarea value={notesById[l.id]||''} onChange={e=>setNotesById(p=>({...p,[l.id]:e.target.value}))}
          placeholder="Örn.: Montaj yönü sağ; ölçüler üretim öncesi teyit edilecek."/>
      </label>)}
      <label style={{marginTop:12}}>Algemene leveranciersopmerking (TR)
        <textarea value={generalNote} onChange={e=>setGeneralNote(e.target.value)} placeholder="Örn.: Paketleri sipariş referansı ile etiketleyin."/>
      </label>
      <div className="row" style={{marginTop:16}}>
        <button disabled={!ready} onClick={()=>window.print()}>Bestelbon afdrukken / opslaan als PDF</button>
        <button disabled={!ready} className="button secondary" onClick={downloadText}>Turkse lijst (.txt) downloaden</button>
      </div>
      {!ready&&<p className="muted">Na akkoord en controle worden beide exportknoppen beschikbaar.</p>}
    </div>
    <section className="card supplier-sheet" lang="tr" style={{marginTop:20,background:'#fff',color:'#11263a',borderTop:'6px solid #B89B5E'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'start',gap:20,borderBottom:'1px solid #B89B5E',paddingBottom:15}}>
        <div><h2 style={{margin:'0 0 4px'}}>ELKO SOLUTIONS</h2><strong style={{color:'#96783f'}}>TEDARİKÇİ SİPARİŞ LİSTESİ</strong></div>
        <div style={{fontSize:12,textAlign:'right'}}>Sipariş referansı: <strong>{chosen?.quote_number||'-'}</strong><div>Tarih: {now}</div></div>
      </div>
      <p style={{fontSize:12}}>Proje: {project.project_name} — Ürün adedi: {lines.reduce((n,l)=>n+(Number(l.quantity)||1),0)}</p>
      <p style={{fontSize:12,padding:10,background:'#fff7e8'}}>ÖNEMLİ: Tüm net üretim ölçüleri, açılma yönleri, profil ve renkler siparişten önce kontrol edilmelidir. Bu belge otomatik gönderilmez.</p>
      {lines.map((line,i)=><div className="supplier-row" key={line.id||i} style={{padding:'13px 0',borderBottom:'1px solid #d8dfe2'}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:12}}><strong>{i+1}. {turkishProduct(line.product_type)}</strong><strong>{Number(line.quantity)||1} adet</strong></div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'4px 14px',marginTop:7,fontSize:12}}>
          {supplierDetails(line).map((part,k)=><div key={`${part.label}-${k}`}><strong>{part.label}:</strong> {part.value}</div>)}
        </div>
        {notesById[line.id]?.trim()&&<p style={{fontSize:12,margin:'8px 0 0'}}><strong>Tedarikçi notu:</strong> {notesById[line.id]}</p>}
      </div>)}
      {generalNote.trim()&&<p style={{marginTop:15}}><strong>Genel tedarikçi notu:</strong> {generalNote}</p>}
      <p style={{fontSize:11,color:'#65717a',marginTop:18}}>Kaynak: onaylanan teklif {chosen?.quote_number||'-'}. Fiyatlar ve kişisel müşteri iletişim bilgileri bu tedarikçi belgesine aktarılmaz.</p>
    </section>
  </>
}
