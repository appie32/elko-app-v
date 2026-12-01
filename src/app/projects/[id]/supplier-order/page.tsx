'use client'

import {useEffect,useMemo,useState} from 'react'
import {useParams} from 'next/navigation'
import Link from 'next/link'
import {supabase} from '@/lib/supabase/client'
import type {ProductLine,Project} from '@/lib/types'
import {supplierDetails,supplierText,turkishProduct} from '@/lib/supplier-order'
import {downloadSupplierPdf,makeSupplierPdf,type SupplierPdfMode} from '@/lib/supplier-pdf'

type SavedQuote = {
  id:string; quote_number:string; quote_date:string; status:string;
  product_lines_snapshot:ProductLine[]|null;
}
const allowedStatuses = ['Akkoord / opdracht','Akkoord klant','Bestelling doorgezet','Montage gepland','Gemonteerd','Afgerond']
const css = `@media print {
  @page {size:A4; margin:16mm 13mm;}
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
  const [currentLines,setCurrentLines] = useState<ProductLine[]>([])
  const [selectedId,setSelectedId] = useState('')
  const [mode,setMode] = useState<SupplierPdfMode>('inquiry')
  const [notesById,setNotesById] = useState<Record<string,string>>({})
  const [generalNote,setGeneralNote] = useState('')
  const [confirmed,setConfirmed] = useState(false)
  const [supplierEmail,setSupplierEmail] = useState('')
  const [supplierPhone,setSupplierPhone] = useState('')
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  // Niet op render lezen: URL is alleen beschikbaar in de browser.
  useEffect(()=>{
    const requested = new URLSearchParams(window.location.search).get('mode')
    if(requested==='order' || requested==='inquiry') setMode(requested)
  },[])
  useEffect(()=>{
    let active = true
    async function load(){
      const [projectResult, quoteResult, lineResult] = await Promise.all([
        supabase.from('projects').select('*').eq('id',projectId).single(),
        supabase.from('quotes').select('id,quote_number,quote_date,status,product_lines_snapshot').eq('project_id',projectId)
          .order('created_at',{ascending:false}).limit(100),
        supabase.from('product_lines').select('*').eq('project_id',projectId).order('sort_order'),
      ])
      if(!active)return
      if(projectResult.error||quoteResult.error||lineResult.error){
        setError(projectResult.error?.message||quoteResult.error?.message||lineResult.error?.message||'Laden mislukt');setLoading(false);return
      }
      setProject(projectResult.data as Project)
      const existing = (quoteResult.data||[]) as SavedQuote[]
      setQuotes(existing)
      setCurrentLines((lineResult.data||[]) as ProductLine[])
      setSelectedId(existing[0]?.id||'')
      setLoading(false)
    }
    load()
    return ()=>{active=false}
  },[projectId])
  const chosen = quotes.find(q=>q.id===selectedId)
  const lines = useMemo(()=>[
    ...(mode==='inquiry' ? (currentLines.length ? currentLines : chosen?.product_lines_snapshot||[]) : chosen?.product_lines_snapshot||[]),
  ].sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)),[mode,currentLines,chosen])
  const approved = !!project && allowedStatuses.includes(project.status)
  const incompleteMeasurements = lines.some(l=>l.product_type!=='Extra werkzaamheden' && !(Number(l.width_mm)>0 && Number(l.height_mm)>0))
  const ready = !!lines.length && (mode==='inquiry' || (approved && confirmed && !!chosen && !incompleteMeasurements))
  const code = mode==='order' ? (chosen?.quote_number||'-') : `ELKO-${projectId.slice(0,8).toUpperCase()}`
  const label = mode==='order' ? 'Definitieve bestelling' : 'Vrijblijvende prijsaanvraag'
  const now = new Date().toLocaleDateString('tr-TR')
  const base = {quoteNumber:code, projectCode:code,date:now,lines,notesById,generalNote}
  const orderText = supplierText({...base,mode})
  const pdfParams = {mode,quoteNumber:code,projectName:code,lines,notesById,generalNote}
  function downloadText(){
    if(!ready)return
    const suffix=mode==='inquiry'?'Fiyat-Talebi':'Siparis'
    const text = orderText
    const data = new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'})
    const url = URL.createObjectURL(data)
    const a=document.createElement('a');a.href=url
    a.download=`${suffix}-${code.replace(/[^a-zA-Z0-9-]/g,'')}.txt`
    document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),20000)
  }
  function shareDraft(kind:'email'|'whatsapp') {
    if(!ready)return
    const subject=`ELKO Solutions - ${mode==='inquiry'?'Fiyat talebi':'Sipariş'} - ${code}`
    const content = mode==='inquiry'
      ? `Merhaba,\n\nEkli ürün listesinin fiyatını ve tahmini teslim süresini rica ederiz. Bu bir fiyat talebidir, kesin sipariş değildir.\n\nReferans: ${code}\n\nPDF dosyasını ayrıca ekliyoruz.\n\nELKO Solutions`
      : `Merhaba,\n\nKontrol edilmiş sipariş listesi ektedir. Üretim öncesi ölçülerin, renklerin ve profillerin teyidini rica ederiz.\n\nReferans: ${code}\n\nPDF dosyasını ayrıca ekliyoruz.\n\nELKO Solutions`
    if(kind==='email') {
      const href=`mailto:${encodeURIComponent(supplierEmail.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(content)}`
      window.location.href=href
    } else {
      const digits=supplierPhone.replace(/[^0-9]/g,'')
      window.open(`https://wa.me/${digits}?text=${encodeURIComponent(`${subject}\n\n${content}`)}`,'_blank','noopener,noreferrer')
    }
    setNotice('Bericht opgesteld. Download de PDF en voeg deze zelf toe; de app verstuurt nog geen bijlagen automatisch.')
  }
  async function downloadPdf() {
    if(!ready||busy)return
    setBusy(true);setNotice('PDF wordt gemaakt...')
    try { await downloadSupplierPdf(pdfParams);setNotice('PDF gedownload. Je kunt deze nu als bijlage e-mailen of via WhatsApp delen.') }
    catch(e:unknown){setNotice(`PDF maken mislukt: ${e instanceof Error?e.message:String(e)}`)}
    finally {setBusy(false)}
  }
  async function sharePdf() {
    if (!ready || busy) return
    setBusy(true)
    try {
      const blob = await makeSupplierPdf(pdfParams)
      const safe = code.replace(/[^a-zA-Z0-9-]/g,'').slice(0,70) || 'ELKO'
      const file = new File([blob], `${mode==='inquiry'?'Fiyat-Talebi':'Siparis'}-${safe}.pdf`, {type:'application/pdf'})
      const nav = navigator as Navigator & {canShare?: (data:ShareData)=>boolean}
      if (typeof nav.share==='function' && (!nav.canShare || nav.canShare({files:[file]}))) {
        await nav.share({title:`ELKO Solutions — ${label}`,files:[file]})
        setNotice('Deelmenu geopend; controleer de ontvanger en het document voor verzending.')
      } else {
        setNotice('Deze browser kan de PDF niet rechtstreeks als bestand delen. Gebruik eerst PDF direct downloaden en voeg die toe aan e-mail of WhatsApp.')
      }
    } catch (e:unknown) {
      if (e instanceof Error && e.name==='AbortError') setNotice('Delen is geannuleerd.')
      else setNotice(`PDF delen mislukt: ${e instanceof Error ? e.message : String(e)}`)
    } finally {setBusy(false)}
  }
  if(loading)return <div className="card">Leverancierslijst laden...</div>
  if(error)return <div className="card" role="alert">Leverancierslijst niet beschikbaar: {error}. <Link href="/login">Inloggen</Link></div>
  if(!project)return <div className="card">Project niet gevonden.</div>
  return <>
    <style>{css}</style>
    <div className="card supplier-controls">
      <h1>Leverancierslijst Turkije</h1>
      <p className="muted">Maak een prijsaanvraag vóór klantakkoord, of een definitieve bestelling op basis van een opgeslagen offerte. De app verstuurt niets automatisch.</p>
      <div className="row"><Link className="button secondary" href={`/projects/${projectId}`}>Terug naar project</Link></div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:10,margin:'18px 0'}}>
        <button type="button" className={mode==='inquiry'?'':'button secondary'} aria-pressed={mode==='inquiry'}
          onClick={()=>{setMode('inquiry');setNotice('');setConfirmed(false);setNotesById({});setGeneralNote('')}}>Prijsaanvraag (zonder akkoord)</button>
        <button type="button" className={mode==='order'?'':'button secondary'} aria-pressed={mode==='order'}
          onClick={()=>{setMode('order');setNotice('');setConfirmed(false);setNotesById({});setGeneralNote('')}}>Definitieve bestelling</button>
      </div>
      {mode==='inquiry'
        ? <p style={{background:'#fff6e5',padding:12,borderRadius:8}}>Prijsaanvraag: de huidige productregels worden gebruikt, ook als het project nog niet is ingemeten of de offerte niet is verzonden. <strong>Dit document is geen productieopdracht.</strong> Controleer ontbrekende maten.</p>
        : <p style={{background:'#f1f5f8',padding:12,borderRadius:8}}>Bestelling: uitsluitend na klantakkoord en controle van de opgeslagen offertesnapshot. Later gewijzigde productregels veranderen deze bestelling niet.</p>}
      {!approved && mode==='order' && <p role="alert" style={{color:'#a32828'}}>Definitief bestellen kan pas bij projectstatus <strong>Akkoord / opdracht</strong> of later. Je kunt nu wel een prijsaanvraag maken.</p>}
      {mode==='order' && <>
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
      </>}
      {!lines.length && <p role="alert">Er zijn nog geen productregels. Voeg vanuit het project eerst minimaal één product toe.</p>}
      {mode==='order' && incompleteMeasurements && <p role="alert" style={{color:'#a32828'}}>Definitieve bestelling is geblokkeerd omdat één of meer producten nog geen volledige breedte en hoogte hebben. Een prijsaanvraag is wel mogelijk.</p>}
      <p className="muted">Vul opmerkingen voor de leverancier in het Turks in. Vrije Nederlandse montageopmerkingen worden niet automatisch vertaald. Termen: Normal, Pettul, Eşiksiz, Eşikli, Gri en Siyah.</p>
      {lines.map((l,i)=><label key={l.id||String(i)} style={{marginTop:12}}>Leveranciersopmerking (TR) — {turkishProduct(l.product_type)} / {l.room}
        <textarea value={notesById[l.id]||''} onChange={e=>setNotesById(p=>({...p,[l.id]:e.target.value}))}
          placeholder="Örn.: Ölçüler üretim öncesi teyit edilecek."/>
      </label>)}
      <label style={{marginTop:12}}>Algemene leveranciersopmerking (TR)
        <textarea value={generalNote} onChange={e=>setGeneralNote(e.target.value)} placeholder="Örn.: Paketleri referans numarası ile etiketleyin."/>
      </label>
      <div className="row" style={{marginTop:16}}>
        <button disabled={!ready||busy} onClick={downloadPdf}>{busy?'PDF maken...':'PDF direct downloaden'}</button>
        <button disabled={!ready||busy} className="button secondary" onClick={sharePdf}>PDF delen (mobiel)</button>
        <button disabled={!ready} className="button secondary" onClick={downloadText}>Turkse lijst (.txt) downloaden</button>
        <button disabled={!ready} className="button secondary" onClick={async()=>{
          try { await navigator.clipboard.writeText(orderText); setNotice('Turkse lijst gekopieerd. Controleer alle gegevens voordat je deelt.') }
          catch { setNotice('Kopiëren is niet toegestaan door deze browser. Download in plaats daarvan het tekstbestand.') }
        }}>Lijst kopiëren</button>
      </div>
      <p className="muted">De PDF wordt rechtstreeks gedownload; je hoeft niet te printen. Op ondersteunde telefoons kan de PDF direct met het deelmenu worden gedeeld. De tekst in de PDF is visueel scherp, maar niet selecteerbaar of doorzoekbaar.</p>
      <div className="grid grid-2" style={{marginTop:16}}>
        <label>E-mailadres leverancier (optioneel)<input type="email" value={supplierEmail} onChange={e=>setSupplierEmail(e.target.value)} placeholder="leverancier@voorbeeld.com"/></label>
        <label>WhatsApp-nummer incl. landcode (optioneel)<input type="tel" value={supplierPhone} onChange={e=>setSupplierPhone(e.target.value)} placeholder="90..."/></label>
      </div>
      <div className="row" style={{marginTop:10}}>
        <button disabled={!ready} className="button secondary" onClick={()=>shareDraft('email')}>E-mail aan Turkije opstellen</button>
        <button disabled={!ready} className="button secondary" onClick={()=>shareDraft('whatsapp')}>WhatsApp-bericht opstellen</button>
      </div>
      <p className="muted">De <strong>prijsaanvraag</strong> bevat nooit verkoopprijzen of klantcontactgegevens en mag nog onvolledige maten hebben; een <strong>bestelling</strong> gebruikt altijd een bewaarde offerte en vereist klantakkoord, gecontroleerde maten en jouw bevestiging.</p>
      <p className="muted">Bij e-mail en WhatsApp wordt alleen een bericht voorbereid. Voeg de gedownloade PDF zelf toe en controleer de ontvanger vóór verzending.</p>
      {notice && <p role="status" className="muted">{notice}</p>}
    </div>
    <section className="card supplier-sheet" lang="tr" style={{marginTop:20,background:'#fff',color:'#11263a',borderTop:'6px solid #B89B5E'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'start',gap:20,borderBottom:'1px solid #B89B5E',paddingBottom:15}}>
        <div><h2 style={{margin:'0 0 4px'}}>ELKO SOLUTIONS</h2><strong style={{color:'#96783f'}}>{mode==='inquiry'?'TEDARİKÇİ FİYAT TALEBİ':'TEDARİKÇİ SİPARİŞ LİSTESİ'}</strong></div>
        <div style={{fontSize:12,textAlign:'right'}}>Referans: <strong>{code}</strong><div>Tarih: {now}</div></div>
      </div>
      <p style={{fontSize:12}}>Referans: {code} — Ürün adedi: {lines.reduce((n,l)=>n+(Number(l.quantity)||1),0)}</p>
      <p style={{fontSize:12,padding:10,background:'#fff7e8'}}>{mode==='inquiry'
        ? 'FİYAT TALEBİ: Bu liste sipariş değildir; eksik ölçüleri ve seçenekleri teyit ediniz.'
        : 'ÖNEMLİ: Tüm net üretim ölçüleri, açılma yönleri, profil ve renkler siparişten önce kontrol edilmelidir.'}</p>
      {lines.map((line,i)=><div className="supplier-row" key={line.id||i} style={{padding:'13px 0',borderBottom:'1px solid #d8dfe2'}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:12}}><strong>{i+1}. {turkishProduct(line.product_type)}</strong><strong>{Number(line.quantity)||1} adet</strong></div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:'4px 14px',marginTop:7,fontSize:12}}>
          {supplierDetails(line).map((part,k)=><div key={`${part.label}-${k}`}><strong>{part.label}:</strong> {part.value}</div>)}
        </div>
        {notesById[line.id]?.trim()&&<p style={{fontSize:12,margin:'8px 0 0'}}><strong>Tedarikçi notu:</strong> {notesById[line.id]}</p>}
      </div>)}
      {generalNote.trim()&&<p style={{marginTop:15}}><strong>Genel tedarikçi notu:</strong> {generalNote}</p>}
      <p style={{fontSize:11,color:'#65717a',marginTop:18}}>Kaynak: {mode==='inquiry'?'güncel ürün satırları':`onaylı teklif ${chosen?.quote_number||'-'}`}. Müşteri iletişim bilgileri ve satış fiyatları bu listeye eklenmez.</p>
    </section>
  </>
}
