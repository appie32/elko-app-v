'use client'

import {useEffect,useState} from 'react'
import {useParams,useRouter} from 'next/navigation'
import Link from 'next/link'
import {supabase} from '@/lib/supabase/client'
import {APPOINTMENT_STATUSES,APPOINTMENT_TYPES} from '@/lib/constants'
import type {Customer,Project} from '@/lib/types'

export default function NewAppointmentPage(){
  const {id}=useParams<{id:string}>()
  const projectId=String(id)
  const router=useRouter()
  const [project,setProject]=useState<Project|null>(null)
  const [customer,setCustomer]=useState<Customer|null>(null)
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [form,setForm]=useState({title:'',appointment_type:'Inmeting',date:'',start_time:'',end_time:'',location:'',notes:'',status:'Gepland'})
  useEffect(()=>{
    let alive=true
    async function load(){
      const p=await supabase.from('projects').select('*').eq('id',projectId).single()
      if(!alive)return
      if(p.error||!p.data){setError(p.error?.message||'Project niet gevonden');setLoading(false);return}
      setProject(p.data as Project)
      setForm(prev=>({...prev,title:`Inmeting - ${p.data.project_name}`,location:p.data.project_address||p.data.city||''}))
      if(p.data.customer_id){
        const c=await supabase.from('customers').select('*').eq('id',p.data.customer_id).single()
        if(alive&&!c.error)setCustomer(c.data as Customer)
      }
      if(alive)setLoading(false)
    }
    load();return()=>{alive=false}
  },[projectId])
  function update(field:keyof typeof form,value:string){
    setForm(prev=>{
      const next={...prev,[field]:value}
      if(field==='appointment_type'&&project){
        if(prev.title===`${prev.appointment_type} - ${project.project_name}`)next.title=`${value} - ${project.project_name}`
      }
      return next
    })
  }
  async function save(){
    if(!project||saving)return
    setError('')
    if(!form.date||!form.start_time||!form.end_time){setError('Vul datum, starttijd en eindtijd in.');return}
    if(form.start_time>=form.end_time){setError('De eindtijd moet na de starttijd liggen.');return}
    const starts=new Date(`${form.date}T${form.start_time}:00`)
    const ends=new Date(`${form.date}T${form.end_time}:00`)
    if(!Number.isFinite(starts.getTime())||!Number.isFinite(ends.getTime())){setError('Ongeldige datum of tijd.');return}
    setSaving(true)
    const {error:insertError}=await supabase.from('appointments').insert({
      project_id:projectId,customer_id:project.customer_id,title:form.title,
      appointment_type:form.appointment_type,starts_at:starts.toISOString(),ends_at:ends.toISOString(),
      location:form.location,notes:form.notes,status:form.status,
    })
    if(insertError){setError(`Afspraak opslaan mislukt: ${insertError.message}`);setSaving(false);return}
    if(form.appointment_type==='Inmeting'&&project.status==='Nieuwe aanvraag'){
      const {error:e}=await supabase.from('projects').update({status:'Inmeting gepland'}).eq('id',projectId)
      if(e){setError(`Afspraak is opgeslagen, maar projectstatus wijzigen mislukte: ${e.message}`);setSaving(false);return}
    }
    if(form.appointment_type==='Montage'&&['Akkoord / opdracht','Bestelling doorgezet'].includes(project.status)){
      const {error:e}=await supabase.from('projects').update({status:'Montage gepland'}).eq('id',projectId)
      if(e){setError(`Afspraak is opgeslagen, maar projectstatus wijzigen mislukte: ${e.message}`);setSaving(false);return}
    }
    router.push(`/projects/${projectId}`)
  }
  if(loading)return <div className="card">Project laden...</div>
  return <div className="card">
    <h1>Afspraak plannen</h1>
    <p className="muted">Project: {project?.project_name||'-'} · Klant: {customer?.customer_name||'Klant'}.</p>
    <p className="muted">De afspraak wordt automatisch aan dit project gekoppeld. Bij een nieuwe aanvraag wordt de status na het plannen van een inmeting automatisch ‘Inmeting gepland’.</p>
    <div className="grid grid-2">
      <label>Type<select value={form.appointment_type} onChange={e=>update('appointment_type',e.target.value)}>{APPOINTMENT_TYPES.map(t=><option key={t}>{t}</option>)}</select></label>
      <label>Status<select value={form.status} onChange={e=>update('status',e.target.value)}>{APPOINTMENT_STATUSES.map(t=><option key={t}>{t}</option>)}</select></label>
      <label>Titel<input value={form.title} onChange={e=>update('title',e.target.value)}/></label>
      <label>Locatie<input value={form.location} onChange={e=>update('location',e.target.value)}/></label>
      <label>Datum<input type="date" value={form.date} onChange={e=>update('date',e.target.value)}/></label>
      <label>Starttijd<input type="time" value={form.start_time} onChange={e=>update('start_time',e.target.value)}/></label>
      <label>Eindtijd<input type="time" value={form.end_time} onChange={e=>update('end_time',e.target.value)}/></label>
    </div>
    <label style={{marginTop:16}}>Notitie<textarea value={form.notes} onChange={e=>update('notes',e.target.value)}/></label>
    {error&&<p role="alert" style={{color:'#a32828'}}>{error}</p>}
    <div className="row" style={{marginTop:16}}>
      <button disabled={saving||!project} onClick={save}>{saving?'Opslaan...':'Afspraak opslaan'}</button>
      <Link className="button secondary" href={`/projects/${projectId}`}>Annuleren</Link>
    </div>
  </div>
}
