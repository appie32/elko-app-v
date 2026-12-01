'use client'

import { WORKFLOW, workflowStage } from '@/lib/workflow'
import { ELKO_WORKFLOW_ICONS, elkoIconUrl } from '@/lib/elko-icons'

const phaseIcons = [
  ELKO_WORKFLOW_ICONS.aanvraag,
  ELKO_WORKFLOW_ICONS.inmeting,
  ELKO_WORKFLOW_ICONS.offerte,
  ELKO_WORKFLOW_ICONS.bestelling,
  ELKO_WORKFLOW_ICONS.montage,
  ELKO_WORKFLOW_ICONS.service,
]
/** De visuele status is een afgeleide van project.status: geen extra tabel nodig. */
export default function WorkflowSteps({status}:{status:string}){
  const active=workflowStage(status)
  return <div style={{marginTop:14,marginBottom:16}}>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(112px,1fr))',gap:8}}
      aria-label={`Projectfase: ${status}`}>
      {WORKFLOW.map((step,index)=><div key={step.label} style={{padding:'11px 9px',borderRadius:12,
        border:`1px solid ${index===active?'#B89B5E':'#dedbd4'}`,
        background:index===active?'#F5EFE4':index<active?'#edf1ed':'#fafafa'}}>
        <img src={elkoIconUrl(phaseIcons[index])} alt="" width={42} height={42} style={{width:42,height:42,display:'block',marginBottom:5}}/>
        <div style={{fontSize:12,fontWeight:700,color:index<=active?'#1e3445':'#707070'}}>
          {index<active?'✓ ':''}{index+1}. {step.label}
        </div>
        <div style={{fontSize:11,marginTop:4,color:'#6c6c6c'}}>{step.description}</div>
      </div>)}
    </div>
    {status==='Geannuleerd'&&<p role="status">Dit project is geannuleerd.</p>}
  </div>
}
