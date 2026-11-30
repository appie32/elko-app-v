'use client'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import ProductThumbnail from '@/components/ProductThumbnail'
import MeshPicker from '@/components/MeshPicker'
import {
  PRODUCT_GROUPS,
  getMeshOptions,
  defaultFinishForColor,
  suggestedPriceForSelection,
  PROFILE_COLORS,
  buildProductDescription,
  getGroupForProduct,
  hasProfileFinish,
  preferredProfileWidth,
  profileWidthMode,
  isHorDoor,
  productsForGroup,
  startingOptions,
  suggestedPrice,
  usesMesh,
  type ProductGroup,
  type ProductOptions,
} from '@/lib/product-catalog'

const firstProduct = PRODUCT_GROUPS[0].products[0]
type FormValues = {
  group: ProductGroup
  product: string
  room: string
  quantity: string
  width: string
  height: string
  ralCode: string
  unitPrice: string
  attentionPoints: string
  customerNote: string
  description: string
  options: ProductOptions
}

function initialForm(): FormValues {
  return {
    group: 'Horren', product: firstProduct, room: '', quantity: '1', width: '', height: '',
    ralCode: '', unitPrice: String(suggestedPrice(firstProduct) ?? ''),
    attentionPoints: '', customerNote: '', description: '',
    options: { ...startingOptions(), bottom_profile_color: 'Grijs' },
  }
}

const fieldStyle: CSSProperties = { marginTop: 8 }
const sectionStyle: CSSProperties = { marginTop: 24 }
const selectedStyle: CSSProperties = { border: '2px solid #4A3520', background: '#f4ede2', color: '#30271d', borderRadius: 14 }
const neutralStyle: CSSProperties = { border: '1px solid #d7d0c5', background: '#fff', color: '#30271d', borderRadius: 14 }

export default function ProductLineEditor({ projectId, lineId }: { projectId: string; lineId?: string }) {
  const router = useRouter()
  const editing = Boolean(lineId)
  const [form, setForm] = useState<FormValues>(() => initialForm())
  const [loading, setLoading] = useState(Boolean(lineId))
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [manualDescription, setManualDescription] = useState(false)
  const [measurementPhoto, setMeasurementPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoCount, setPhotoCount] = useState(0)
  // Een handmatig ingevulde prijs blijft altijd leidend. Alleen standaardprijzen wijzigen automatisch.
  const [priceManuallyEdited, setPriceManuallyEdited] = useState(false)

  useEffect(() => {
    if (!measurementPhoto) { setPhotoPreview(''); return }
    const url = URL.createObjectURL(measurementPhoto)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [measurementPhoto])

  useEffect(() => {
    if (!lineId) return
    let active = true
    supabase.from('photos').select('id', { count: 'exact', head: true })
      .eq('project_id', projectId).eq('product_line_id', lineId)
      .then(({ count }) => { if (active) setPhotoCount(count ?? 0) })
    return () => { active = false }
  }, [lineId, projectId])

  useEffect(() => {
    if (!lineId) return
    let active = true
    async function load() {
      const { data, error } = await supabase.from('product_lines').select('*')
        .eq('id', lineId).eq('project_id', projectId).single()
      if (!active) return
      if (error || !data) { setLoadError(error?.message || 'Productregel niet gevonden'); setLoading(false); return }
      const savedOptions = data.product_options && typeof data.product_options === 'object' && !Array.isArray(data.product_options)
        ? data.product_options as ProductOptions : {}
      const bottom = String(data.bottom_profile || '')
      const options: ProductOptions = {
        ...startingOptions(),
        profile_color: data.ral_code ? 'RAL-kleur op maat' : (data.profile_color || data.standard_color || 'Wit — RAL 9016'),
        mesh_type: data.mesh_type || 'Standaard horgaas',
        bottom_profile_type: /hoog|normaal|standaard onderprofiel|eşikli/i.test(bottom) ? 'Hoog onderprofiel' : 'Laag onderprofiel',
        bottom_profile_color: /zwart/i.test(bottom) ? 'Zwart' : /grijs/i.test(bottom) ? 'Grijs' : /aluminium/i.test(bottom) ? 'Aluminium' : 'Wit',
        profile_width: String(data.execution_description || '').toLowerCase().includes('3 cm')
          ? 'Smal profiel 3 cm' : preferredProfileWidth(data.product_type || ''),
        ...savedOptions,
      }
      // Herken premiumgaas uit oudere offertes zonder een opgeslagen prijs aan te passen.
      const availableMesh = getMeshOptions(data.product_type || '')
      if (/premium|pollen|anti[- ]?pollen/i.test(options.mesh_type || '') && availableMesh.some(v => /premium/i.test(v))) {
        options.mesh_type = availableMesh.find(v => /premium/i.test(v)) || options.mesh_type
      }
      if (options.profile_width === 'Standaard profiel 4 cm') options.profile_width = 'Breed profiel 4 cm'
      if (options.profile_width === 'Slim profiel 3 cm') options.profile_width = 'Smal profiel 3 cm'
      const group: ProductGroup = (PRODUCT_GROUPS.some(g => g.key === data.product_group)
        ? data.product_group : getGroupForProduct(data.product_type)) as ProductGroup
      setForm({
        group, product: data.product_type || firstProduct, room: data.room || '',
        quantity: String(data.quantity ?? 1),
        width: data.width_mm == null ? '' : String(data.width_mm),
        height: data.height_mm == null ? '' : String(data.height_mm),
        ralCode: data.ral_code || '', unitPrice: String(data.manual_price ?? ''),
        attentionPoints: data.attention_points || '', customerNote: data.customer_note || '',
        description: data.execution_description || '', options,
      })
      setManualDescription(true) // bestaande omschrijving nooit stilzwijgend overschrijven
      setPriceManuallyEdited(true) // bestaande verkoopprijzen worden nooit automatisch overschreven
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [projectId, lineId])

  const autoDescription = useMemo(() => buildProductDescription({
    product: form.product, room: form.room, width: form.width, height: form.height,
    options: form.options, ralCode: form.ralCode,
  }), [form])

  const descriptionToSave = manualDescription ? form.description : autoDescription
  const calculatedPrice = useMemo(() => suggestedPriceForSelection(
    form.product, form.options, form.width, form.height,
  ), [form.product, form.options, form.width, form.height])

  useEffect(() => {
    if (priceManuallyEdited || editing && loading) return
    const formatted = calculatedPrice == null ? '' : String(calculatedPrice)
    setForm(previous => previous.unitPrice === formatted ? previous : { ...previous, unitPrice: formatted })
  }, [calculatedPrice, priceManuallyEdited, editing, loading])
  const products = useMemo(() => {
    const base = productsForGroup(form.group)
    if (form.product && !base.includes(form.product)) base.unshift(form.product)
    return base
  }, [form.group, form.product])

  function update<K extends keyof Omit<FormValues,'options'>>(key: K, value: FormValues[K]) {
    setForm(previous => ({ ...previous, [key]: value }))
    setNotice('')
  }
  function changeOptions(key: keyof ProductOptions, value: string) {
    setForm(previous => {
      // Eşiksiz (laag onderprofiel) is leverbaar in grijs en zwart.
      // Eşikli (normaal/hoog onderprofiel) behoudt de bestaande kleuren.
      const previousBottomColor = previous.options.bottom_profile_color || ''
      const nextBottomColor = value === 'Laag onderprofiel'
        ? (['Grijs', 'Zwart'].includes(previousBottomColor) ? previousBottomColor : 'Grijs')
        : (['Wit', 'Zwart', 'Aluminium'].includes(previousBottomColor) ? previousBottomColor : 'Wit')
      return { ...previous, options: {
        ...previous.options, [key]: value,
        ...(key === 'profile_color' ? { profile_finish: defaultFinishForColor(value) } : {}),
        ...(key === 'bottom_profile_type'
          ? { bottom_profile_color: value === 'Nog te bepalen' ? 'Nog te bepalen' : nextBottomColor } : {}),
      } }
    })
    setNotice('')
  }
  function switchGroup(group: ProductGroup) {
    const product = productsForGroup(group)[0]
    const opts = { ...startingOptions(), profile_width: preferredProfileWidth(product), bottom_profile_color: 'Grijs' }
    opts.mesh_type = getMeshOptions(product)[0] || ''
    setForm(previous => ({ ...previous, group, product,
      unitPrice: String(suggestedPriceForSelection(product, opts) ?? ''),
      options: opts, ralCode: '', description: '' }))
    setPriceManuallyEdited(false)
    setManualDescription(false)
    setNotice('')
  }
  function switchProduct(product: string) {
    setForm(previous => {
      const choices = getMeshOptions(product)
      const opts: ProductOptions = {
        ...previous.options,
        profile_width: preferredProfileWidth(product),
        mesh_type: choices[0] || '', // nieuw product begint met de standaardgaaskeuze
        bottom_profile_color: previous.options.bottom_profile_type === 'Laag onderprofiel'
          && !['Grijs', 'Zwart'].includes(previous.options.bottom_profile_color || '')
          ? 'Grijs' : previous.options.bottom_profile_color,
      }
      return { ...previous, product, options: opts,
        unitPrice: String(suggestedPriceForSelection(product, opts, previous.width, previous.height) ?? ''),
        description: '' }
    })
    setPriceManuallyEdited(false)
    setManualDescription(false)
    setNotice('')
  }

  async function uploadProductPhoto(productLineId: string): Promise<string> {
    if (!measurementPhoto) return ''
    try {
      const file = measurementPhoto
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)
      const path = `${projectId}/${productLineId}/${crypto.randomUUID()}.${ext}`
      const { error: storageError } = await supabase.storage.from('project-photos')
        .upload(path, file, { contentType: file.type || undefined })
      if (storageError) return storageError.message
      const { data: url } = supabase.storage.from('project-photos').getPublicUrl(path)
      const { error: dbError } = await supabase.from('photos').insert({
        project_id: projectId, product_line_id: productLineId,
        file_url: url.publicUrl, file_name: file.name,
        photo_type: 'Inmeting', description: `${form.product} — ${form.room.trim()}`,
      })
      return dbError?.message || ''
    } catch (err: unknown) {
      return err instanceof Error ? err.message : 'De foto kon niet worden opgeslagen.'
    }
  }

  async function save(addAnother: boolean) {
    if (saving) return
    if (!form.room.trim()) { setNotice('Vul de ruimte of locatie in.'); return }
    const qty = Number(form.quantity)
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) { setNotice('Aantal moet een geheel getal tussen 1 en 999 zijn.'); return }
    for (const [label, value] of [['Breedte', form.width], ['Hoogte', form.height]]) {
      if (value && (!Number.isInteger(Number(value)) || Number(value) <= 0)) { setNotice(`${label} moet een positief aantal millimeters zijn.`); return }
    }
    if (measurementPhoto && measurementPhoto.size > 15 * 1024 * 1024) {
      setNotice('De foto is groter dan 15 MB. Kies een kleinere foto.'); return
    }
    const price = form.unitPrice === '' ? 0 : Number(form.unitPrice.replace(',', '.'))
    if (!Number.isFinite(price) || price < 0) { setNotice('Vul een geldig bedrag per stuk in.'); return }
    if (form.options.profile_color === 'RAL-kleur op maat' && !form.ralCode.trim()
      && (form.group === 'Horren' || (form.group === 'Plisségordijnen' && profileWidthMode(form.product) !== 'none') || form.group === 'Screens' || form.group === 'Rolluiken')) {
      setNotice('Vul de RAL-code in bij eigen RAL-kleur.'); return
    }
    const color = form.options.profile_color || ''
    const ral = color === 'RAL-kleur op maat' ? form.ralCode.trim() : null
    const isHor = form.group === 'Horren'
    const bottom = isHorDoor(form.product)
      ? `${form.options.bottom_profile_type || ''} - ${form.options.bottom_profile_color || ''}` : 'Niet van toepassing'
    const cleanOptions: ProductOptions = {
      ...form.options,
      profile_width: preferredProfileWidth(form.product) && profileWidthMode(form.product) === 'fixed4'
        ? 'Breed profiel 4 cm' : profileWidthMode(form.product) === 'select' ? form.options.profile_width : '',
      profile_finish: hasProfileFinish(form.product) ? (form.options.profile_finish || defaultFinishForColor(color)) : '',
    }
    const payload = {
      room: form.room.trim(), product_group: form.group, product_type: form.product,
      quantity: qty, width_mm: form.width ? Number(form.width) : null,
      height_mm: form.height ? Number(form.height) : null,
      color_category: ral ? 'RAL-kleur op maat' : 'Standaardkleur',
      standard_color: ral ? null : ((isHor || form.group === 'Screens' || form.group === 'Rolluiken') ? color : null),
      profile_color: ral ? null : ((isHor || form.group === 'Screens' || form.group === 'Rolluiken') ? color : null),
      ral_code: ral,
      mesh_type: usesMesh(form.product) ? (getMeshOptions(form.product).includes(form.options.mesh_type || '') ? form.options.mesh_type : getMeshOptions(form.product)[0]) : null,
      bottom_profile: bottom,
      product_options: cleanOptions,
      execution_description: descriptionToSave.trim() || autoDescription,
      attention_points: form.attentionPoints.trim(), customer_note: form.customerNote.trim(),
      manual_price: price,
      suggested_price: calculatedPrice,
    }
    setSaving(true)
    setNotice('Productregel opslaan...')
    try {
      let savedLineId = lineId || ''
      if (editing) {
        const { error } = await supabase.from('product_lines').update(payload)
          .eq('id', lineId!).eq('project_id', projectId)
        if (error) throw error
      } else {
        const { data, error: sortError } = await supabase.from('product_lines')
          .select('sort_order').eq('project_id', projectId).order('sort_order', { ascending: false }).limit(1)
        if (sortError) throw sortError
        const sortOrder = Number(data?.[0]?.sort_order || 0) + 1
        const { data: newLine, error } = await supabase.from('product_lines')
          .insert({ ...payload, project_id: projectId, sort_order: sortOrder }).select('id').single()
        if (error || !newLine) throw error || new Error('Productregel is niet opgeslagen.')
        savedLineId = newLine.id
      }
      const photoProblem = measurementPhoto ? await uploadProductPhoto(savedLineId) : ''
      if (photoProblem) {
        window.alert(`Productregel is opgeslagen, maar de foto is niet geüpload: ${photoProblem}. Voeg de foto opnieuw toe via Projectfoto's.`)
        router.push(`/projects/${projectId}/photos?lineId=${savedLineId}`)
        return
      }
      setMeasurementPhoto(null)
      if (addAnother && !editing) {
        setForm(previous => ({ ...previous, room: '', quantity: '1', width: '', height: '', customerNote: '',
          attentionPoints: '', description: '', options: { ...previous.options, notes_extra: '' } }))
        setManualDescription(false)
        setNotice('Opgeslagen. Je kunt de volgende productregel invoeren, ook uit een andere productgroep.')
        setSaving(false)
        return
      }
      router.push(`/projects/${projectId}`)
      router.refresh()
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String((error as {message?:string})?.message || error)
      setNotice(`Opslaan mislukt: ${msg}${/product_group|product_options|column.*does not exist|schema cache/i.test(msg) ? ' — voer eerst het meegeleverde SQL-script uit in Supabase.' : ''}`)
      setSaving(false)
    }
  }

  function simpleSelect(label: string, key: keyof ProductOptions, choices: string[]) {
    return <label key={key} style={fieldStyle}>{label}
      <select value={form.options[key] || ''} onChange={event => changeOptions(key, event.target.value)}>
        {!choices.includes(form.options[key] || '') && <option value={form.options[key] || ''}>{form.options[key] || 'Selecteer'}</option>}
        {choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}
      </select>
    </label>
  }

  if (loading) return <div className="card">Productregel laden...</div>
  if (loadError) return <div className="card" role="alert">Laden mislukt: {loadError}</div>

  return <div className="card">
    <h1>{editing ? 'Productregel aanpassen' : 'Product toevoegen'}</h1>
    <p className="muted">Kies een productgroep en uitvoering. Eén project kan verschillende productgroepen bevatten.</p>
    <h2 style={sectionStyle}>1. Productgroep</h2>
    <div className="grid grid-2">
      {PRODUCT_GROUPS.map(group => <button type="button" key={group.key}
        style={{ ...(form.group === group.key ? selectedStyle : neutralStyle), justifyContent: 'flex-start', gap: 12, minHeight: 64, fontSize: 15 }}
        onClick={() => switchGroup(group.key)}>
        <ProductThumbnail group={group.key} size={54}/>{group.key}
      </button>)}
    </div>
    <h2 style={sectionStyle}>2. Product</h2>
    <div className="grid grid-2">
      {products.map(product => <button type="button" key={product}
        style={{ ...(form.product === product ? selectedStyle : neutralStyle), minHeight: 62, gap: 8, textAlign: 'left', justifyContent: 'flex-start' }}
        onClick={() => switchProduct(product)}><ProductThumbnail group={form.group} product={product} size={58}/><span>{product}</span></button>)}
    </div>
    <h2 style={sectionStyle}>3. Inmeten</h2>
    <div className="grid grid-2">
      <label>Ruimte / locatie *<input value={form.room} onChange={e => update('room', e.target.value)} placeholder="Bijv. slaapkamer, raam links" /></label>
      <label>Aantal *<input type="number" min="1" step="1" value={form.quantity} onChange={e => update('quantity', e.target.value)} onFocus={e => e.target.select()} /></label>
      <label>Breedte in mm<input type="number" min="1" step="1" value={form.width} onChange={e => update('width', e.target.value)} onFocus={e => e.target.select()} placeholder="Bijv. 890" /></label>
      <label>Hoogte in mm<input type="number" min="1" step="1" value={form.height} onChange={e => update('height', e.target.value)} onFocus={e => e.target.select()} placeholder="Bijv. 2200" /></label>
    </div>
    {Number(form.quantity) > 1 && <p className="muted">Aantal groter dan 1 geldt alleen voor producten met dezelfde maten en uitvoering. Voeg anders aparte regels toe.</p>}
    <div style={{marginTop:18, border:'1px solid #ddd5c9', padding:14, borderRadius:12, background:'#fbf9f5'}}>
      <strong>Foto van deze inmeting (optioneel)</strong>
      <p className="muted" style={{margin:'6px 0 10px'}}>Maak direct een foto van het raam, de deur of de ruimte. De foto wordt na het opslaan aan deze productregel gekoppeld.</p>
      <div className="grid grid-2">
        <label>Foto maken met camera
          <input type="file" accept="image/*" capture="environment" onChange={e=>setMeasurementPhoto(e.target.files?.[0]||null)}/>
        </label>
        <label>Of bestaande foto kiezen
          <input type="file" accept="image/*" onChange={e=>setMeasurementPhoto(e.target.files?.[0]||null)}/>
        </label>
      </div>
      {measurementPhoto && <div style={{marginTop:12}}>
        <p className="muted">Gekozen: {measurementPhoto.name}</p>
        {photoPreview && <img src={photoPreview} alt="Preview inmeetfoto" style={{maxWidth:250,maxHeight:180,objectFit:'contain',borderRadius:8}}/>}
        <div><button className="button secondary" type="button" onClick={()=>setMeasurementPhoto(null)}>Foto verwijderen</button></div>
      </div>}
      {editing && <p className="muted">{photoCount} foto's gekoppeld aan deze productregel. <a href={`/projects/${projectId}/photos?lineId=${lineId}`}>Bekijk de projectfoto's</a>.</p>}
    </div>
    <h2 style={sectionStyle}>4. Uitvoering — {form.group}</h2>
    {(form.group === 'Horren' || (form.group === 'Plisségordijnen' && profileWidthMode(form.product) !== 'none') || form.group === 'Screens' || form.group === 'Rolluiken') && <>
      <p className="muted">Kleuren op het scherm zijn een benadering. De RAL-code is leidend.</p>
      <div className="grid grid-2">
        {PROFILE_COLORS.map(color => <button type="button" key={color.value}
          style={{ ...(form.options.profile_color === color.value ? selectedStyle : neutralStyle), display: 'flex', justifyContent: 'flex-start', gap: 12, minHeight: 57 }}
          onClick={() => changeOptions('profile_color', color.value)}>
          <span style={{ width: 27, height: 27, borderRadius: 6, background: color.hex, border: '1px solid #a9a29a', flexShrink: 0 }} />
          {color.label}
        </button>)}
      </div>
      {form.options.profile_color === 'RAL-kleur op maat' && <label style={fieldStyle}>RAL-code *<input value={form.ralCode} onChange={e => update('ralCode', e.target.value)} placeholder="Bijv. RAL 7035" /></label>}
      {hasProfileFinish(form.product) && <div style={{marginTop:14}}>
        <strong>Profielafwerking</strong>
        <div className="grid grid-2" style={{marginTop:8}}>
          {['Mat','Glans'].map(finish=><button type="button" key={finish}
            style={{...(form.options.profile_finish===finish?selectedStyle:neutralStyle), minHeight:45}}
            onClick={()=>changeOptions('profile_finish',finish)}>{finish}</button>)}
        </div>
      </div>}
    </>}
    {form.group === 'Horren' && <div className="grid grid-2" style={fieldStyle}>
       {profileWidthMode(form.product) === 'select' && simpleSelect('Profielbreedte', 'profile_width', ['Breed profiel 4 cm','Smal profiel 3 cm'])}
       {profileWidthMode(form.product) === 'fixed4' && <p className="muted">Profiel: 4 cm (vaste uitvoering voor plissé hordeuren)</p>}
      {usesMesh(form.product) && <MeshPicker
        value={form.options.mesh_type || getMeshOptions(form.product)[0]}
        choices={getMeshOptions(form.product)}
        onChange={choice => changeOptions('mesh_type',choice)}/>}
      {isHorDoor(form.product) && <>
        {simpleSelect('Onderprofiel', 'bottom_profile_type', ['Laag onderprofiel', 'Hoog onderprofiel', 'Nog te bepalen'])}
        {simpleSelect('Onderprofielkleur', 'bottom_profile_color',
          form.options.bottom_profile_type === 'Laag onderprofiel'
            ? ['Grijs', 'Zwart']
            : ['Wit', 'Zwart', 'Aluminium', 'Nog te bepalen'])}
      </>}
      {form.product === 'Duo opbouw plissé raamhor' && <>
        {simpleSelect('Gordijnstof', 'light_control', ['Lichtdoorlatend','Lichtwerend','Verduisterend', 'Nog te bepalen'])}
        <label>Stofkleur<input value={form.options.fabric_color || ''} onChange={e => changeOptions('fabric_color', e.target.value)} /></label>
      </>}
    </div>}
    {form.group === 'Plisségordijnen' && <div className="grid grid-2" style={fieldStyle}>
       {profileWidthMode(form.product) === 'select' && simpleSelect('Framebreedte', 'profile_width', ['Breed profiel 4 cm','Smal profiel 3 cm'])}
       <label>Stofkleur / kleurnummer<input value={form.options.fabric_color || ''} onChange={e => changeOptions('fabric_color', e.target.value)} placeholder="Bijv. antraciet 102" /></label>
      <label>Stofsoort / collectie<input value={form.options.fabric_type || ''} onChange={e => changeOptions('fabric_type', e.target.value)} placeholder="Bijv. honeycomb isolerend" /></label>
      {simpleSelect('Lichtdoorlaat', 'light_control', ['Lichtdoorlatend', 'Lichtwerend', '100% verduisterend', 'Nog te bepalen'])}
      {simpleSelect('Bediening', 'operation', ['Top-down bottom-up (TDBU)', 'Top-down', 'Bottom-up', 'Handgreep', 'Koord', 'Nog te bepalen'])}
      {simpleSelect('Montage', 'mounting', ['In de dag', 'Op de dag', 'Zonder boren / in frame', 'Dakraam', 'Veranda / plafond', 'Nog te bepalen'])}
      {form.product === 'Plissé & hor' && <MeshPicker value={form.options.mesh_type || 'Standaard horgaas'} choices={getMeshOptions(form.product)} onChange={choice => changeOptions('mesh_type', choice)}/>}
    </div>}
    {(form.group === 'Screens' || form.group === 'Rolluiken') && <div className="grid grid-2" style={fieldStyle}>
      <label>Kastvorm / afmetingen<input value={form.options.cassette || ''} onChange={e => changeOptions('cassette', e.target.value)} placeholder="Bijv. kast 100 mm, vierkant" /></label>
      <label>Geleiders<input value={form.options.guides || ''} onChange={e => changeOptions('guides', e.target.value)} placeholder="Bijv. ZIP-geleiders" /></label>
      {form.group === 'Screens' && <>
        <label>Doeksoort / collectie<input value={form.options.screen_fabric || ''} onChange={e => changeOptions('screen_fabric', e.target.value)} placeholder="Bijv. Soltis / Copaco" /></label>
        <label>Doekkleur<input value={form.options.screen_fabric_color || ''} onChange={e => changeOptions('screen_fabric_color', e.target.value)} placeholder="Bijv. grijs / zwart" /></label>
      </>}
      {form.group === 'Rolluiken' && <label>Lamellen / kleur<input value={form.options.shutter_slats || ''} onChange={e => changeOptions('shutter_slats', e.target.value)} placeholder="Bijv. aluminium, antraciet" /></label>}
      {simpleSelect('Motorfabrikant', 'motor_brand', ['Nog te bepalen', 'Somfy', 'AOK', 'Anders'])}
      {simpleSelect('Bediening', 'operation', ['Nog te bepalen', 'Afstandsbediening', 'Wandschakelaar', 'App / smart home', 'Schakelaar + afstandsbediening'])}
      {simpleSelect('Montagewijze', 'mounting', ['Nog te bepalen', 'Op de dag', 'In de dag', 'Gevelmontage'])}
      <p className="muted">De aandrijving is gekoppeld aan het gekozen product: {form.product.startsWith('Solar') ? 'solar' : 'elektrisch'}.</p>
    </div>}
    <label style={sectionStyle}>Aanvullende PRODUCTspecificaties (optioneel)
      <textarea value={form.options.notes_extra || ''} onChange={e => changeOptions('notes_extra', e.target.value)} placeholder="Alleen productkenmerken, bijv. draairichting, vaste vleugel, speciaal profiel. Geen montagewerkzaamheden." />
    </label>
    <h2 style={sectionStyle}>5. Prijs en offerte</h2>
    <div className="grid grid-2">
      <label>Prijs per stuk incl. btw (€)<input inputMode="decimal" value={form.unitPrice}
        onChange={e => { setPriceManuallyEdited(true); update('unitPrice', e.target.value) }} placeholder="Handmatig invoeren" /></label>
      <label>Totaal incl. btw (€)<input readOnly value={new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format((Number(form.unitPrice.replace(',','.')) || 0) * (Number(form.quantity) || 0))} /></label>
    </div>
    {calculatedPrice != null && <p className="muted">Standaardprijs voor deze uitvoering: {new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(calculatedPrice)} per stuk incl. btw.
      {priceManuallyEdited ? ' Je hebt een eigen prijs ingevuld; die blijft behouden.' : ' Aanpassen blijft mogelijk.'}
      {priceManuallyEdited && <button type="button" className="button secondary" style={{marginLeft:10}} onClick={()=>{setPriceManuallyEdited(false);update('unitPrice',String(calculatedPrice))}}>Standaardprijs gebruiken</button>}</p>}
    {!form.unitPrice && <p className="muted">Zonder prijs kun je de inmeting als conceptregel opslaan (bedrag € 0,00). Vul de prijs in voordat je de offerte verstuurt.</p>}
    <div className="card" style={{ background: '#f9f6f1', marginTop: 16 }}>
      <h3>Offerteomschrijving</h3>
      <p className="muted">Automatisch opgebouwd uit de gekozen productopties. Je kunt hem hieronder zelf aanpassen.</p>
      <label><textarea value={manualDescription ? form.description : autoDescription} onChange={e => { setManualDescription(true); update('description', e.target.value) }} /></label>
      {manualDescription && <button type="button" className="button secondary" style={{ marginTop: 10 }} onClick={() => { setManualDescription(false); update('description', '') }}>Automatische omschrijving gebruiken</button>}
    </div>
    <label style={fieldStyle}>Montage / bijzonderheden voor de klant
      <textarea value={form.customerNote} onChange={e => update('customerNote', e.target.value)}
        placeholder="Bijv. bestaande plakplint verwijderen; kozijn inkorten. Verschijnt onder het totaalbedrag, niet bij de productspecificaties." />
    </label>
    <label style={fieldStyle}>Interne montage- en inmeetnotities (niet op offerte)<textarea value={form.attentionPoints} onChange={e => update('attentionPoints', e.target.value)} /></label>
    {notice && <p role="status" style={{ color: notice.includes('mislukt') ? '#9b2525' : '#4A3520', marginTop: 15 }}>{notice}</p>}
    <div className="row" style={{ marginTop: 18 }}>
      <button disabled={saving} onClick={() => save(false)}>{saving ? 'Opslaan...' : editing ? 'Wijzigingen opslaan' : 'Productregel opslaan'}</button>
      {!editing && <button className="button secondary" disabled={saving} onClick={() => save(true)}>Opslaan en volgende toevoegen</button>}
      <button className="button secondary" disabled={saving} onClick={() => router.push(`/projects/${projectId}`)}>Terug naar project</button>
    </div>
  </div>
}
