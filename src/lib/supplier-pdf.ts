'use client'

import type { ProductLine } from './types'
import { supplierDetails, turkishProduct } from './supplier-order'

export type SupplierPdfMode = 'inquiry' | 'order'
export type SupplierPdfInput = {
  mode: SupplierPdfMode
  quoteNumber: string
  projectName: string
  lines: ProductLine[]
  notesById: Record<string, string>
  generalNote: string
}

/**
 * Bouwt een ECHT downloadbaar A4-PDF in de browser, zonder popup of printdialoog.
 * Een Canvas (met Unicode/Turkse tekens) wordt per pagina in pdf-lib ingesloten.
 * Dit levert een visueel scherpe, maar niet doorzoekbare PDF op.
 */
export async function makeSupplierPdf(input: SupplierPdfInput): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const W = 595.28
  const H = 841.89
  const SCALE = 2.4
  const X = 43
  const R = W - X
  const M = R - X
  const BOTTOM = H - 71
  const dark = '#112839'
  const gold = '#B89B5E'
  const muted = '#5B6972'
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * SCALE)
  canvas.height = Math.ceil(H * SCALE)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('De browser kan geen PDF-canvas maken.')
  ctx.scale(SCALE, SCALE)
  let y = 0
  let pageNo = 0
  const title = input.mode === 'inquiry' ? 'TEDARİKÇİ FİYAT TALEBİ' : 'TEDARİKÇİ SİPARİŞ LİSTESİ'
  const prefix = input.mode === 'inquiry' ? 'FİYAT TALEBİ' : 'SİPARİŞ'

  function font(size: number, bold = false) {
    ctx!.font = `${bold ? '700' : '400'} ${size}px Arial, Helvetica, sans-serif`
  }
  function write(txt: string, x: number, top: number, size: number, color = dark, bold = false) {
    font(size, bold)
    ctx!.fillStyle = color
    ctx!.fillText(txt, x, top)
  }
  function wrap(text: string, width: number, size: number, bold = false): string[] {
    font(size, bold)
    const result: string[] = []
    const chunks = String(text || '').replace(/\r/g, '').split('\n')
    for (const paragraph of chunks) {
      if (!paragraph.trim()) { result.push(''); continue }
      let line = ''
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? `${line} ${word}` : word
        if (ctx!.measureText(candidate).width > width && line) {
          result.push(line)
          line = word
        } else line = candidate
      }
      if (line) result.push(line)
    }
    return result
  }
  function linesOf(text: string, width: number, size = 10, bold = false) {
    return wrap(text, width, size, bold).length
  }
  async function finishPage() {
    ctx!.strokeStyle = '#D5C7AE'
    ctx!.lineWidth = 0.6
    ctx!.beginPath(); ctx!.moveTo(X, H-45); ctx!.lineTo(R, H-45); ctx!.stroke()
    write('ELKO Solutions  •  Göndermeden önce ölçüleri ve seçenekleri kontrol edin', X, H-30, 8.2, muted)
    write(`${pageNo}`, R-14, H-30, 8.2, muted)
    const data = canvas.toDataURL('image/png')
    const png = await pdf.embedPng(data)
    const page = pdf.addPage([W, H])
    page.drawImage(png, { x: 0, y: 0, width: W, height: H })
  }
  function startPage() {
    pageNo++
    ctx!.fillStyle = '#FFFFFF'; ctx!.fillRect(0,0,W,H)
    ctx!.fillStyle = dark; ctx!.fillRect(0,0,W,90)
    ctx!.fillStyle = gold; ctx!.fillRect(0,89,W,2)
    write('ELKO',X,43,23,'#FFFFFF',true)
    write('S O L U T I O N S',X,61,8.5,'#FFFFFF')
    font(12,true)
    write(title,R-ctx!.measureText(title).width,50,12,'#D6BC84',true)
    write(`${prefix}  •  ${input.quoteNumber}`,X,116,10,dark,true)
    write(`Proje: ${input.projectName}`,X,133,10,muted)
    write(`Tarih: ${new Date().toLocaleDateString('tr-TR')}`,X,149,10,muted)
    y=170
    ctx!.fillStyle='#FFF8EA';ctx!.fillRect(X,y,M,42)
    const info = input.mode === 'inquiry'
      ? 'ÖN FİYAT TALEBİ: Bu belge sipariş değildir. Eksik üretim ölçüleri ve seçenekler teyit edilmelidir.'
      : 'SİPARİŞ KONTROLÜ: Üretim ölçülerini, renkleri ve profil yönlerini siparişten önce teyit ediniz.'
    wrap(info,M-18,9.3).forEach((line,i)=>write(line,X+9,y+16+i*13,9.3,dark))
    y += 53
  }
  async function ensureSpace(height: number) {
    if (y + height > BOTTOM) {
      await finishPage()
      startPage()
    }
  }
  startPage()
  for (let i=0;i<input.lines.length;i++) {
    const item = input.lines[i]
    const details = supplierDetails(item)
    const extra = (input.notesById[item.id]||'').trim()
    const entries = details.map(d=>`${d.label}: ${d.value}`)
    if (extra) entries.push(`Tedarikçi notu: ${extra}`)
    const titleText = `${i+1}. ${turkishProduct(item.product_type)}  —  ${Number(item.quantity)||1} adet`
    const detailLines = entries.reduce((sum,e)=>sum+linesOf(e,M-28,9.1),0)
    const titleHeight = linesOf(titleText,M-28,11.1,true)*14
    const itemHeight = 16+titleHeight+detailLines*12.7+14
    if (itemHeight <= BOTTOM-230) {
      await ensureSpace(itemHeight)
      ctx.fillStyle = i%2===0 ? '#F3F5F5' : '#FFFFFF'
      ctx.fillRect(X,y,M,itemHeight)
      let top=y+16
      for (const line of wrap(titleText,M-28,11.1,true)) {write(line,X+13,top,11.1,dark,true);top+=14}
      top+=4
      for (const e of entries) for(const line of wrap(e,M-28,9.1)) {write(line,X+13,top,9.1,muted);top+=12.7}
      y+=itemHeight+5
    } else {
      // Grote productbeschrijvingen kunnen bij meerdere pagina's verderlopen.
      await ensureSpace(45)
      write(titleText,X+9,y+13,11.1,dark,true);y+=26
      for(const entry of entries) for(const line of wrap(entry,M-26,9.1)) {
        await ensureSpace(16)
        write(line,X+12,y+10,9.1,muted);y+=14
      }
      y+=10
    }
  }
  if(input.generalNote.trim()) {
    const rows = wrap(`Genel tedarikçi notu: ${input.generalNote.trim()}`,M-16,9.5)
    await ensureSpace(28+rows.length*13)
    ctx.fillStyle='#F8F3E9';ctx.fillRect(X,y,M,18+rows.length*13)
    rows.forEach((v,i)=>write(v,X+8,y+16+i*13,9.5,dark))
    y += 28 + rows.length*13
  }
  await finishPage()
  return new Blob([await pdf.save() as BlobPart],{type:'application/pdf'})
}

export async function downloadSupplierPdf(input: SupplierPdfInput): Promise<void> {
  const pdf = await makeSupplierPdf(input)
  const file = URL.createObjectURL(pdf)
  const a = document.createElement('a')
  a.href = file
  const base = input.quoteNumber.replace(/[^\w-]/g,'').slice(0,90) || 'ELKO'
  a.download = `${input.mode==='inquiry'?'Fiyat-Talebi':'Siparis'}-${base}.pdf`
  document.body.appendChild(a);a.click();a.remove()
  window.setTimeout(()=>URL.revokeObjectURL(file),20_000)
}
