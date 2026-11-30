import { NextResponse } from 'next/server'

const API = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1'
export const runtime = 'nodejs'
export async function GET(request: Request) {
  const url = new URL(request.url)
  const q = (url.searchParams.get('q') || '').trim().slice(0,120)
  const id = (url.searchParams.get('id') || '').trim().slice(0,160)
  if (!id && q.length < 3) return NextResponse.json({suggestions:[]})
  const params = new URLSearchParams()
  let endpoint = '/suggest'
  if (id) {endpoint = '/lookup';params.set('id',id)}
  else {params.set('q',q);params.set('rows','7');params.set('fq','type:adres')}
  try {
    const result = await fetch(`${API}${endpoint}?${params}`,{headers:{accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(6000)})
    if (!result.ok) throw new Error('Locatieserver reageerde niet')
    const body = await result.json()
    const docs = (body?.response?.docs || []) as Array<Record<string,unknown>>
    if (id) {
      const p=docs[0]
      if(!p) return NextResponse.json({error:'Adres niet gevonden'},{status:404})
      const house=[p.huisnummer,p.huisletter,p.huisnummertoevoeging].filter(Boolean).join('')
      return NextResponse.json({address:{
        street:String(p.straatnaam||''),houseNumber:String(house),postalCode:String(p.postcode||''),city:String(p.woonplaatsnaam||''),
      }})
    }
    return NextResponse.json({suggestions:docs.map(p=>({id:String(p.id||''),label:String(p.weergavenaam||p.suggest||'')})).filter(v=>v.id&&v.label)})
  } catch {
    return NextResponse.json({error:'Adreszoekdienst tijdelijk niet beschikbaar. Vul het adres handmatig in.'},{status:503})
  }
}
