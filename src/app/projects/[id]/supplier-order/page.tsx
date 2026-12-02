'use client'

import {useEffect,useMemo,useState} from 'react'
import {useParams} from 'next/navigation'
import Link from 'next/link'
import {supabase} from '@/lib/supabase/client'
import type {Customer,ProductLine,Project} from '@/lib/types'
import {supplierDetails,supplierText,turkishProduct} from '@/lib/supplier-order'
import {downloadSupplierPdf,makeSupplierPdf,type SupplierPdfMode} from '@/lib/supplier-pdf'

type SavedQuote={id:string;quote_number:string;quote_date:string;status:string;product_lines_snapshot:ProductLine[]|null}
const allowedStatuses=['Akkoord / opdracht','Akkoord klant','Bestelling doorgezet','Montage gepland','Gemonteerd','Afgerond']

export default function SupplierOrderPage(){
  const {id}=useParams<{id:string}>()
  const projectId=String(id)
  const [project,setProject]=useState<Project|null>(null)
  const [customer,setCustomer]=useState<Customer|null>(null)
  const [quotes,setQuotes]=useState<SavedQuote[]>([])
  const [currentLines,setCurrentLines]=useState<ProductLine[]>([])
  const [selectedId,setSelectedId]=useState('')
  const [mode,setMode]=useState<SupplierPdfMode>('inquiry')
  const [notesById,setNotesById]=useState<Record<string,string>>({})
  const [generalNote,setGeneralNote]=useState('')
  const [confirmed,setConfirmed]=useState(false)
  const [supplierEmail,setSupplierEmail]=useState('')
  const [supplierPhone,setSupplierPhone]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{
    const requested=new URLSearchParams(window.location.search).get('mode')
    if(requested==='order'||requested==='inquiry')setMode(requested)
  },[])
  useEffect(()=>{
    let active=true
    async function load(){
      const [p,q,l]=await Promise.all([
        supabase.from('projects').select('*').eq('id',projectId).single(),
        supabase.from('quotes').select('id,quote_number,quote_date,status,product_lines_snapshot').eq('project_id',projectId).order('created_at',{ascending:false}).limit(100),
        supabase.from('product_lines').select('*').eq('project_id',projectId).order('sort_order')
      ])
      if(!active)return
      if(p.error||q.error||l.error){setError(p.error?.message||q.error?.message||l.error?.message||'Laden mislukt');setLoading(false);return}
      setProject(p.data as Project)
      setQuotes((q.data||[]) as SavedQuote[])
      setCurrentLines((l.data||[]) as ProductLine[])
      setSelectedId(q.data?.[0]?.id||'')
      if(p.data?.customer_id){
        const c=await supabase.from('customers').select('*').eq('id',p.data.customer_id).single()
        if(active&&!c.error)setCustomer(c.data as Customer)
      }
      if(active)setLoading(false)
    }
    load()
    return ()=>{active=false}
  },[projectId])
  const chosen=quotes.find(q=>q.id===selectedId)
  const lines=useMemo(()=>[...(mode==='inquiry'?(currentLines.length?currentLines:chosen?.product_lines_snapshot||[]):chosen?.product_lines_snapshot||[])].sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)),[mode,currentLines,chosen])
  const approved=!!project&&allowedStatuses.includes(project.status)
  const incompleteMeasurements=lines.some(l=>l.product_type!=='Extra werkzaamheden'&&!(Number(l.width_mm)>0&&Number(l.height_mm)>0))
  const blockers=mode==='order'?[...(!approved?['Project moet de status Akkoord / opdracht of later hebben.']:[]),...(!chosen?['Sla eerst een offerte op en selecteer deze.']:[]),...(!lines.length?['De gekozen offerte bevat geen productregels.']:[]),...(incompleteMeasurements?['De opgeslagen offerte bevat ontbrekende breedte- of hoogtematen.']:[]),...(!confirmed?['Vink de controleverklaring aan.']:[])]:(!lines.length?['Voeg eerst een productregel toe.']:[])
  const ready=blockers.length===0
  const projectCode=`ELKO-${projectId.slice(0,8).toUpperCase()}`
  const code=mode==='order'?(chosen?.quote_number||projectCode):projectCode
  const projectName=project?.project_name||projectCode
  const customerName=customer?.customer_name||'Klantnaam niet beschikbaar'
  const label=mode==='order'?'Definitieve bestelling':'Prijsaanvraag'
  const pdfParams={mode,quoteNumber:code,projectCode,projectName,customerName,projectCity:project?.city||'',lines,notesById,generalNote}
  const orderText=supplierText({quoteNumber:code,projectCode,date:new Date().toLocaleDateString('tr-TR'),lines,notesById,generalNote,mode})
  function setDocumentMode(value:SupplierPdfMode){setMode(value);setConfirmed(false);setNotice('');setNotesById({});setGeneralNote('')}
  async function downloadPdf(){
    if(!ready||busy)return
    setBusy(true);setNotice('PDF wordt gemaakt...')
    try{await downloadSupplierPdf(pdfParams);setNotice('PDF-download gestart. Controleer je map Downloads.')}
    catch(e:unknown){setNotice(`PDF maken mislukt: ${e instanceof Error?e.message:String(e)}`)}
    finally{setBusy(false)}
  }
  async function sharePdf(){
    if(!ready||busy)return
    setBusy(true)
    try{
      const blob=await makeSupplierPdf(pdfParams)
      const name=`${mode==='order'?'Siparis':'Fiyat-Talebi'}-${code.replace(/[^\w-]/g,'')}.pdf`
      const file=new File([blob],name,{type:'application/pdf'})
      const nav=navigator as Navigator&{canShare?:(data:ShareData)=>boolean}
      if(typeof nav.share==='function'&&(!nav.canShare||nav.canShare({files:[file]}))){await nav.share({title:`ELKO Solutions - ${label}`,files:[file]});setNotice('Deelmenu geopend; controleer document en ontvanger.')}
      else{await downloadSupplierPdf(pdfParams);setNotice('Deze browser kan geen PDF-bestand rechtstreeks delen. De PDF is daarom gedownload; voeg die handmatig toe.')}
    }catch(e:unknown){setNotice(e instanceof Error&&e.name==='AbortError'?'Delen geannuleerd.':`Delen mislukt: ${e instanceof Error?e.message:String(e)}`)}
    finally{setBusy(false)}
  }
  function downloadText(){
    if(!ready)return
    const data=new Blob(['\uFEFF',orderText],{type:'text/plain;charset=utf-8'})
    const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url
    a.download=`${mode==='order'?'Siparis':'Fiyat-Talebi'}-${code.replace(/[^\w-]/g,'')}.txt`
    document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),20000)
  }
  function shareDraft(kind:'email'|'whatsapp'){
    if(!ready)return
    const title=`ELKO Solutions - ${mode==='order'?'Sipariş':'Fiyat talebi'} - ${code}`
    const body=`Merhaba,\n\n${mode==='order'?'Kontrol edilmiş sipariş listesi ektedir. Üretim öncesi teyidinizi rica ederiz.':'Ekli ürün listesinin fiyatını ve tahmini teslim süresini rica ederiz. Bu kesin sipariş değildir.'}\n\nMüşteri: ${customerName}\nProje: ${projectName}\nReferans: ${projectCode}\n\nPDF dosyasını ayrıca ekliyoruz.\n\nELKO Solutions`
    if(kind==='email')window.location.href=`mailto:${encodeURIComponent(supplierEmail.trim())}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
    else{const num=supplierPhone.replace(/\D/g,'');window.open(`https://wa.me/${num}?text=${encodeURIComponent(`${title}\n\n${body}`)}`,'_blank','noopener,noreferrer')}
    setNotice('Bericht opgesteld. Voeg de PDF zelf als bijlage toe; er is niets automatisch verzonden.')
  }
  if(loading)return <div className="card">Leverancierslijst laden...</div>
  if(error)return <div className="card" role="alert">Leverancierslijst niet beschikbaar: {error}. <Link href="/login">Inloggen</Link></div>
  if(!project)return <div className="card">Project niet gevonden.</div>
  return <>
    <style>{`@media print{@page{size:A4;margin:14mm} .supplier-controls{display:none!important}.supplier-sheet{box-shadow:none!important;border:0!important}.supplier-row{break-inside:avoid}}`}</style>
    <div className="card supplier-controls">
      <h1>Leverancierslijst Turkije</h1>
      <p className="muted">Een prijsaanvraag is geen bestelling. Definitieve bestelling alleen na klantakkoord en controle van de opgeslagen offerte. De app verstuurt niets automatisch.</p>
      <div className="row"><Link className="button secondary" href={`/projects/${projectId}`}>Terug naar project</Link></div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:10,margin:'18px 0'}}>
        <button type="button" className={mode==='inquiry'?'':'button secondary'} onClick={()=>setDocumentMode('inquiry')}>Prijsaanvraag (zonder akkoord)</button>
        <button type="button" className={mode==='order'?'':'button secondary'} onClick={()=>setDocumentMode('order')}>Definitieve bestelling</button>
      </div>
      <p style={{padding:12,borderRadius:8,background:mode==='inquiry'?'#fff6e5':'#f1f5f8'}}>{mode==='inquiry'?'Prijsaanvraag op basis van huidige productregels. Onvolledige maten zijn toegestaan, maar worden gemarkeerd.':'Bestelling op basis van de bewaarde offertesnapshot. Later gewijzigde productregels wijzigen die snapshot niet.'}</p>
      <div style={{padding:12,border:'1px solid #e1d6c3',borderRadius:8,marginBottom:15}}>
        <strong>Klant: {customerName}</strong><div>Project: {projectName}</div><div>Referentie: {projectCode} · {project.city}</div>
      </div>
      {mode==='order'&&<>
        <label>Goedgekeurde offerte
          <select value={selectedId} onChange={e=>{setSelectedId(e.target.value);setConfirmed(false)}}>
            {quotes.map(q=><option key={q.id} value={q.id}>{q.quote_number} — {q.quote_date||'-'}</option>)}
          </select>
        </label>
        <label style={{display:'flex',gap:9,alignItems:'flex-start',margin:'16px 0'}}>
          <input style={{width:'auto',marginTop:4}} type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
          Ik heb klantakkoord, geselecteerde offerte, maten en uitvoeringen gecontroleerd.
        </label>
      </>}
      {!!blockers.length&&<div role="alert" style={{background:'#fff9eb',border:'1px solid #d5a55f',padding:12,borderRadius:8}}>
        <strong>Voor PDF eerst oplossen:</strong><ul>{blockers.map((b,i)=><li key={i}>{b}</li>)}</ul>
      </div>}
      <p className="muted">Vul opmerkingen aan de leverancier in het Turks in; vrije Nederlandse teksten worden niet automatisch vertaald.</p>
      {lines.map((l,i)=><label key={l.id||String(i)} style={{marginTop:12}}>Leveranciersopmerking (TR) — {turkishProduct(l.product_type)} / {l.room}
        <textarea value={notesById[l.id]||''} onChange={e=>setNotesById(prev=>({...prev,[l.id]:e.target.value}))} placeholder="Örn.: Ölçüler üretim öncesi teyit edilecek."/>
      </label>)}
      <label style={{marginTop:12}}>Algemene leveranciersopmerking (TR)<textarea value={generalNote} onChange={e=>setGeneralNote(e.target.value)}/></label>
      <div className="row" style={{marginTop:16}}>
        <button disabled={!ready||busy} onClick={downloadPdf}>{busy?'PDF maken...':'PDF direct downloaden'}</button>
        <button disabled={!ready||busy} className="button secondary" onClick={sharePdf}>PDF delen (mobiel)</button>
        <button disabled={!ready} className="button secondary" onClick={downloadText}>Turkse lijst (.txt) downloaden</button>
        <button disabled={!ready} className="button secondary" onClick={async()=>{try{await navigator.clipboard.writeText(orderText);setNotice('Lijst gekopieerd.')}catch{setNotice('Kopiëren niet mogelijk; download het tekstbestand.')}}}>Lijst kopiëren</button>
      </div>
      <div className="grid grid-2" style={{marginTop:16}}>
        <label>E-mailadres leverancier (optioneel)<input type="email" value={supplierEmail} onChange={e=>setSupplierEmail(e.target.value)}/></label>
        <label>WhatsApp leverancier (incl. landcode)<input type="tel" value={supplierPhone} onChange={e=>setSupplierPhone(e.target.value)}/></label>
      </div>
      <div className="row" style={{marginTop:10}}>
        <button disabled={!ready} className="button secondary" onClick={()=>shareDraft('email')}>E-mail voorbereiden</button>
        <button disabled={!ready} className="button secondary" onClick={()=>shareDraft('whatsapp')}>WhatsApp voorbereiden</button>
      </div>
      <p className="muted">De leverancier ontvangt geen klantcontactgegevens of verkoopprijzen via de PDF. E-mail en WhatsApp openen alleen conceptberichten: voeg de PDF handmatig toe.</p>
      {notice&&<p role="status" className="muted">{notice}</p>}
    </div>
    <section className="card supplier-sheet" lang="tr" style={{marginTop:20,background:'#fff',color:'#11263a',borderTop:'6px solid #B89B5E'}}>
      <h2>ELKO SOLUTIONS — {mode==='inquiry'?'TEDARİKÇİ FİYAT TALEBİ':'TEDARİKÇİ SİPARİŞ LİSTESİ'}</h2>
      <p><strong>Müşteri:</strong> {customerName} · <strong>Proje:</strong> {projectName}<br/><strong>Referans:</strong> {projectCode} · <strong>Belge:</strong> {code} · <strong>Şehir:</strong> {project.city}</p>
      <p style={{padding:10,background:'#fff7e8'}}>{mode==='inquiry'?'Bu bir fiyat talebidir, kesin sipariş değildir.':'Üretim öncesi ölçüler ve seçenekler teyit edilmelidir.'}</p>
      {lines.map((line,i)=><div className="supplier-row" key={line.id||i} style={{padding:'13px 0',borderBottom:'1px solid #ddd'}}>
        <strong>{i+1}. {turkishProduct(line.product_type)} — {Number(line.quantity)||1} adet</strong>
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,fontSize:12,marginTop:8}}>{supplierDetails(line).map((part,k)=><div key={k}><strong>{part.label}:</strong> {part.value}</div>)}</div>
        {notesById[line.id]&&<p>Tedarikçi notu: {notesById[line.id]}</p>}
      </div>)}
      {generalNote&&<p>Genel tedarikçi notu: {generalNote}</p>}
      <p className="muted">Satış fiyatları ve müşteri iletişim bilgileri dahil edilmemiştir.</p>
    </section>
  </>
}
