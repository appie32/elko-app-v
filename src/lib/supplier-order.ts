import type { ProductLine } from './types'
import { getProductNameForPicker } from './product-catalog'

/** V8: Turkstalig, op een bewaarde offertesnapshot gebaseerd bestelconcept. */
const products: Record<string, string> = {
  'Klikplissé raamhor': 'Klipsli pencere sinekliği',
  'Opbouw plissé raamhor': 'Yüzey montajlı plise pencere sinekliği',
  'Duo opbouw plissé raamhor': 'Duo plise pencere sinekliği',
  'Dakraamhor': 'Çatı penceresi plise sineklik',
  'Enkele plissé hordeur': 'Tek kanat plise kapı sinekliği',
  'Dubbele plissé hordeur': 'Çift kanat plise kapı sinekliği',
  'Luxe schuifhordeur': 'Lüks sürme sineklik kapı',
  'Scharnierhordeur': 'Menteşeli sineklik kapı',
  'Plisségordijnen': 'Plise perde',
  'Plissé in frame': 'Çerçeveli plise perde',
  'Duo / Day & Night plissé': 'Duo gündüz-gece plise perde',
  'Plissé & hor': 'Plise perde ve sineklik',
  'Veranda plissé': 'Veranda plise perde',
  'Dakraam plissé': 'Çatı penceresi plise perde',
  'Solar screens': 'Güneş enerjili ZIP perde',
  'Elektrische screens': 'Motorlu ZIP perde',
  'Solar rolluiken': 'Güneş enerjili panjur',
  'Elektrische rolluiken': 'Motorlu panjur',
}
const terms: Record<string, string> = {
  // De fabrikant gebruikt deze exacte besteltermen (zonder verwijzing naar anti-pollen).
  'Standaard horgaas': 'Normal',
  'Standaard gaas': 'Normal',
  'Standaardgaas': 'Normal',
  'Premium / pollenwerend gaas': 'Pettul',
  'Premium / anti-pollen gaas': 'Pettul',
  'Premium gaas': 'Pettul',
  'Premium horgaas': 'Pettul',
  'Petscreen': 'Pettul',
  'Pettür': 'Pettul',
  'Pettur': 'Pettul',
  'Pettul': 'Pettul',
  // Eşiksiz = laag, Eşikli = normaal onderprofiel.
  'Laag onderprofiel': 'Eşiksiz',
  'Hoog onderprofiel': 'Eşikli',
  'Normaal onderprofiel': 'Eşikli',
  'Standaard onderprofiel': 'Eşikli',
  'Breed profiel 4 cm': '4 cm profil',
  'Smal profiel 3 cm': '3 cm ince profil',
  'Mat': 'Mat', 'Glans': 'Parlak',
  'Wit': 'Beyaz', 'Grijs': 'Gri', 'Zwart': 'Siyah', 'Aluminium': 'Alüminyum',
  'Wit — RAL 9016': 'Beyaz — RAL 9016',
  'Antraciet — RAL 7016': 'Antrasit — RAL 7016',
  'Zwart — RAL 9005': 'Siyah — RAL 9005',
  'Zuiver wit — RAL 9010': 'Kırık beyaz — RAL 9010',
  'Crèmewit — RAL 9001': 'Krem beyaz — RAL 9001',
  'Sepiabruin — RAL 8019': 'Koyu kahverengi — RAL 8019',
  'Op de dag': 'Kasaya dıştan montaj',
  'In de dag': 'Kasaya içten montaj',
  'Top-down bottom-up (TDBU)': 'Üstten ve alttan açılır (TDBU)',
  '100% verduisterend': '%100 karartma',
  'Lichtdoorlatend': 'Işık geçirgen',
  'Lichtwerend': 'Işık engelleyici',
}
const empty = /^(?:nog te bepalen|nader te bepalen|niet van toepassing|geen|n\.t\.b\.)$/i
const trim = (x: unknown) => String(x ?? '').trim()
export function turkishTerm(value: unknown): string {
  const val = trim(value)
  if (terms[val]) return terms[val]
  const lower = val.toLocaleLowerCase('nl-NL').replace(/\s+/g, ' ')
  if (/^(?:standaard|standaard\s*horgaas|standaard\s*gaas)$/.test(lower)) return 'Normal'
  if (/^pett(?:ul|ur|ür)$/.test(lower)) return 'Pettul'
  if (/premium|pollenwerend|anti[-\s]?pollen|petscreen/.test(lower) && /gaas|horgaas|tül|petscreen|premium/.test(lower)) return 'Pettul'
  if (/^(?:laag|alçak)\s*(?:onderprofiel|eşik(?:\s*profili)?)$/.test(lower)) return 'Eşiksiz'
  if (/^(?:hoog|normaal|standaard)\s*onderprofiel$/.test(lower)) return 'Eşikli'
  return val
}
export function turkishProduct(value: string): string {
  const normalized = getProductNameForPicker(value)
  return products[normalized] || normalized
}
export type OrderDetail = { label: string; value: string }
export function supplierDetails(line: ProductLine): OrderDetail[] {
  const x = line as ProductLine & {product_options?: Record<string, string> | null;product_group?:string|null}
  const o = x.product_options || {}
  const parts: OrderDetail[] = []
  const add = (label: string, value: unknown) => {
    const v = trim(value)
    if (v && !empty.test(v)) parts.push({ label, value: turkishTerm(v) })
  }
  add('Bölüm / yer', line.room)
  if (Number(line.width_mm)>0 && Number(line.height_mm)>0) {
    parts.push({label:'Ölçü (G × Y)', value:`${line.width_mm} × ${line.height_mm} mm`})
  } else {
    parts.push({label:'Ölçü', value:'ÖLÇÜ KONTROL EDİLECEK'})
  }
  const isHor = /hor|sinekl/i.test(line.product_type || '')
  const color = x.ral_code ? `RAL ${trim(x.ral_code).replace(/^RAL\s*/i,'')}`
    : (o.profile_color || line.standard_color || '')
  add(isHor ? 'Profil rengi' : 'Renk', color)
  add('Yüzey', o.profile_finish)
  add('Profil genişliği', o.profile_width)
  add('Tül tipi', o.mesh_type || line.mesh_type)
  // Nieuwe productregels bewaren type en kleur apart. Oudere regels hebben
  // soms alleen 'Laag onderprofiel - Zwart' in het legacy veld.
  const legacyBottom = trim(line.bottom_profile)
  const inferredBottomType = /^(?:laag onderprofiel|eşiksiz)/i.test(legacyBottom) ? 'Laag onderprofiel'
    : /^(?:hoog onderprofiel|normaal onderprofiel|standaard onderprofiel|eşikli)/i.test(legacyBottom)
      ? 'Hoog onderprofiel' : legacyBottom
  const inferredBottomColor = legacyBottom.match(/(?:^|\s|-)\b(grijs|zwart|wit|aluminium)\b/i)?.[1] || ''
  add('Alt eşik profili', o.bottom_profile_type || inferredBottomType)
  add('Alt eşik rengi', o.bottom_profile_color || inferredBottomColor)
  add('Kumaş koleksiyonu', o.fabric_type || o.screen_fabric)
  add('Kumaş rengi / kodu', o.fabric_color || o.screen_fabric_color)
  add('Işık geçirgenliği', o.light_control)
  add('Kullanım', o.operation)
  add('Montaj konumu', o.mounting)
  add('Kutu', o.cassette)
  add('Ray', o.guides)
  add('Motor', o.motor_brand)
  add('Panjur lameli', o.shutter_slats)
  // Vrije opmerkingen NIET automatisch vertalen: betekenis en maatvoering moeten geverifieerd worden.
  return parts
}

export function supplierText(params: {
  quoteNumber: string; projectCode: string; date: string; lines: ProductLine[];
  notesById: Record<string,string>; generalNote: string; mode?: 'inquiry' | 'order'
}): string {
  const {quoteNumber,projectCode,date,lines,notesById,generalNote,mode='order'} = params
  const header = [
    mode==='inquiry' ? 'ELKO SOLUTIONS — TEDARİKÇİ FİYAT TALEBİ' : 'ELKO SOLUTIONS — TEDARİKÇİ SİPARİŞ LİSTESİ',
    `${mode==='inquiry'?'Talep':'Sipariş'} referansı: ${quoteNumber}`, `Proje referansı: ${projectCode}`, `Tarih: ${date}`, '',
    mode==='inquiry'
      ? 'FİYAT TALEBİ: Bu belge sipariş değildir. Eksik üretim ölçüleri ve seçenekleri teyit ediniz.'
      : 'ÖNEMLİ: Üretim ölçülerini, renkleri ve profil yönlerini sipariş vermeden önce teyit ediniz.',
  ]
  const rows = lines.map((line,i) => [
    '', `${i+1}. ${turkishProduct(line.product_type)} — ${Number(line.quantity)||1} adet`,
    ...supplierDetails(line).map(p=>`${p.label}: ${p.value}`),
    ...(trim(notesById[line.id])?[`Tedarikçi notu (TR): ${trim(notesById[line.id])}`]:[]),
  ].join('\n'))
  return [...header,...rows,'',`Genel tedarikçi notu: ${generalNote || '-'}`,'',
    mode==='inquiry' ? 'Bu bir fiyat talebidir, üretim siparişi değildir. Göndermeden önce kontrol ediniz.'
      : 'Bu liste onaylı teklifin ürün satırlarından hazırlanmış bir taslaktır. Göndermeden önce kontrol ediniz.'
  ].join('\n')
}
