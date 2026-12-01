/** V9.1 - centrale fases; prijsaanvraag is een optionele zijstap, geen verplichte status. */
export const WORKFLOW = [
  { label: 'Aanvraag', description: 'Klant en project', statuses: ['Nieuwe aanvraag'] },
  { label: 'Inmeting', description: 'Afspraak en maten', statuses: ['Inmeting gepland', 'Ingemeten'] },
  { label: 'Offerte', description: 'Voorstel en akkoord', statuses: ['Offerte gemaakt', 'Offerte verzonden', 'Akkoord / opdracht', 'Akkoord klant'] },
  { label: 'Bestelling', description: 'Leverancier en productie', statuses: ['Bestelling doorgezet'] },
  { label: 'Montage', description: 'Planning en uitvoering', statuses: ['Montage gepland', 'Gemonteerd'] },
  { label: 'Nazorg', description: 'Opgeleverd en service', statuses: ['Afgerond'] },
] as const
export function workflowStage(status: string): number {
  if(status==='Geannuleerd') return -1
  const i = WORKFLOW.findIndex(step => (step.statuses as readonly string[]).includes(status))
  return i < 0 ? 0 : i
}
export function nextProjectAction(status: string): { label: string; action: 'appointment' | 'measure' | 'quote' | 'supplier' | 'status' | 'photos' } {
  switch(status){
    case 'Nieuwe aanvraag': return {label:'Inmeting plannen',action:'appointment'}
    case 'Inmeting gepland': return {label:'Producten inmeten',action:'measure'}
    case 'Ingemeten': return {label:'Offerte opstellen',action:'quote'}
    case 'Offerte gemaakt': return {label:'Offerte bekijken / versturen',action:'quote'}
    case 'Offerte verzonden': return {label:'Klantakkoord registreren',action:'status'}
    case 'Akkoord klant':
    case 'Akkoord / opdracht': return {label:'Bestelling voorbereiden',action:'supplier'}
    case 'Bestelling doorgezet': return {label:'Montage plannen',action:'appointment'}
    case 'Montage gepland': return {label:"Montagefoto's toevoegen",action:'photos'}
    case 'Gemonteerd': return {label:'Oplevering vastleggen',action:'status'}
    case 'Afgerond': return {label:'Service of nazorg',action:'photos'}
    default: return {label:'Project bekijken',action:'status'}
  }
}
