'use client'

import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {supabase} from '@/lib/supabase/client'
import type {Appointment} from '@/lib/types'
import {downloadIcs} from '@/lib/calendar'

type Contact={id:string;customer_name:string;email?:string|null;phone?:string|null}
function displayDate(value:string){
  const d=new Date(value)
  return Number.isNaN(d.getTime())?value:d.toLocaleString('nl-NL',{dateStyle:'full',timeStyle:'short',timeZone:'Europe/Amsterdam'})
}
function message(a:Appointment,c?:Contact,reminder=false){
  const name=c?.customer_name?.trim()||'heer/mevrouw'
  return `Beste ${name},\n\n${reminder?'Hierbij herinneren wij u aan':'Hierbij bevestigen wij'} onze afspraak voor ${a.appointment_type.toLowerCase()} op ${displayDate(a.starts_at)}.\n\nAdres: ${a.location||'zoals besproken'}\n\nMocht er iets wijzigen, laat het ons tijdig weten.\n\nMet vriendelijke groet,\nELKO Solutions\nMaatwerk zonder concessies.`
}
function whatsappNumber(value:string){
  const digits=value.replace(/\D/g,'')
  if(digits.startsWith('00'))return digits.slice(2)
  if(digits.startsWith('0'))return `31${digits.slice(1)}`
  return digits
}
export default function AppointmentsPage(){
  const [appointments,setAppointments]=useState<Appointment[]>([])
  const [contacts,setContacts]=useState<Record<string,Contact>>({})
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{
    let alive=true
    async function load(){
      const {data,error:e}=await supabase.from('appointments').select('*').order('starts_at',{ascending:true})
      if(!alive)return
      if(e){setError(e.message);setLoading(false);return}
      const rows=(data||[]) as Appointment[]
      setAppointments(rows)
      const ids=[...new Set(rows.map(a=>a.customer_id).filter((x):x is string=>!!x))]
      if(ids.length){
        const result=await supabase.from('customers').select('id,customer_name,email,phone').in('id',ids)
        if(alive&&result.error)setError(`Klantcontactgegevens laden mislukt: ${result.error.message}`)
        else if(alive)setContacts(Object.fromEntries(((result.data||[]) as Contact[]).map(c=>[c.id,c])))
      }
      if(alive)setLoading(false)
    }
    load();return()=>{alive=false}
  },[])
  const now=Date.now()
  const upcoming=useMemo(()=>appointments.filter(a=>a.status==='Gepland'&&new Date(a.starts_at).getTime()>now),[appointments,now])
  function email(a:Appointment,c:Contact,reminder=false){
    if(!c.email)return
    const subject=`ELKO Solutions - ${reminder?'Herinnering':'Afspraakbevestiging'} ${a.appointment_type}`
    window.location.href=`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message(a,c,reminder))}`
  }
  function whatsapp(a:Appointment,c:Contact,reminder=false){
    if(!c.phone)return
    const number=whatsappNumber(c.phone)
    if(!number)return
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message(a,c,reminder))}`,'_blank','noopener,noreferrer')
  }
  return <div className="card">
    <h1>Planning</h1>
    <p className="muted">{upcoming.length} toekomstige geplande afspraak/afspraken. Bevestigingen en herinneringen kun je handmatig via WhatsApp of e-mail voorbereiden. Er wordt niets automatisch verstuurd.</p>
    {loading&&<p className="muted">Afspraken laden...</p>}
    {error&&<p role="alert" style={{color:'#a32828'}}>{error}</p>}
    <div style={{overflowX:'auto'}}><table className="table">
      <thead><tr><th>Datum / tijd</th><th>Klant / afspraak</th><th>Locatie</th><th>Status</th><th>Acties</th></tr></thead>
      <tbody>{appointments.map(a=>{
        const c=a.customer_id?contacts[a.customer_id]:undefined
        const starts=new Date(a.starts_at).getTime()
        const reminderDue=a.appointment_type==='Inmeting'&&a.status==='Gepland'&&starts>now&&starts-now<=48*3600*1000
        return <tr key={a.id}>
          <td>{displayDate(a.starts_at)}</td>
          <td><strong>{a.appointment_type}</strong>{c&&<div>{c.customer_name}</div>}{a.project_id?<Link href={`/projects/${a.project_id}`}>{a.title} — open project</Link>:a.title}</td>
          <td>{a.location||'-'}</td><td>{a.status}</td>
          <td><div className="row" style={{gap:6,flexWrap:'wrap'}}>
            <button type="button" className="button secondary" onClick={()=>downloadIcs(a)}>Agenda-export</button>
            {c?.email&&<button type="button" className="button secondary" onClick={()=>email(a,c)}>E-mail bevestiging</button>}
            {c?.phone&&<button type="button" className="button secondary" onClick={()=>whatsapp(a,c)}>WhatsApp bevestiging</button>}
            {reminderDue&&c?.phone&&<button type="button" className="button secondary" onClick={()=>whatsapp(a,c,true)}>WhatsApp-herinnering</button>}
            {reminderDue&&c?.email&&<button type="button" className="button secondary" onClick={()=>email(a,c,true)}>E-mailherinnering</button>}
          </div></td>
        </tr>
      })}</tbody>
    </table></div>
    {!loading&&!appointments.length&&!error&&<p>Er zijn nog geen afspraken ingepland.</p>}
    <p className="muted">Herinneringsknoppen verschijnen voor inmeetafspraken die binnen 48 uur plaatsvinden. Dit is een handmatige voorbereiding, geen automatische 24-uursverzending. Voor volledig automatische verzending is een aparte berichtenintegratie en geplande taak nodig.</p>
    <Link className="button secondary" href="/dashboard">Terug naar dashboard</Link>
  </div>
}
