'use client'

import type { ProductLine } from './types'
import { supplierDetails, turkishProduct } from './supplier-order'

export type SupplierPdfMode = 'inquiry' | 'order'
export type SupplierPdfInput = {
  mode: SupplierPdfMode
  quoteNumber: string
  projectCode?: string
  projectName: string
  customerName?: string
  projectCity?: string
  lines: ProductLine[]
  notesById: Record<string, string>
  generalNote: string
}

// Client-side PDF generator. No popup, automatic sending or extra server permissions.
export async function makeSupplierPdf(input: SupplierPdfInput): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const W = 595.28, H = 841.89, S = 2, X = 40, B = 783, R = W - X
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * S)
  canvas.height = Math.ceil(H * S)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('PDF-canvas kon niet worden gemaakt.')
  ctx.scale(S, S)
  let pageNumber = 0, y = 0
  const font = (size:number,bold=false) => {ctx.font=`${bold?'bold':'normal'} ${size}px Arial, sans-serif`}
  const write = (value:string,x:number,top:number,size=10,color='#13283a',bold=false) => {
    font(size,bold);ctx.fillStyle=color;ctx.fillText(String(value),x,top)
  }
  function wrap(value:string,maxWidth:number,size=10,bold=false):string[] {
    font(size,bold)
    const result:string[]=[]
    for (const paragraph of String(value||'').split(/\r?\n/)) {
      let line=''
      for(const word of paragraph.split(/\s+/).filter(Boolean)) {
        const candidate=line?`${line} ${word}`:word
        if(line && ctx.measureText(candidate).width>maxWidth){result.push(line);line=word}else line=candidate
      }
      if(line) result.push(line)
      else if(!paragraph.trim()) result.push('')
    }
    return result
  }
  async function finish() {
    ctx.strokeStyle='#c9b993';ctx.beginPath();ctx.moveTo(X,H-49);ctx.lineTo(R,H-49);ctx.stroke()
    write('ELKO Solutions - Controleer maten en opties voor verzending',X,H-33,8,'#64717b')
    write(`${pageNumber}`,R-12,H-33,8,'#64717b')
    const png=await pdf.embedPng(canvas.toDataURL('image/png'))
    pdf.addPage([W,H]).drawImage(png,{x:0,y:0,width:W,height:H})
  }
  function start() {
    pageNumber++
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H)
    ctx.fillStyle='#142c40';ctx.fillRect(0,0,W,90)
    ctx.fillStyle='#b89b5e';ctx.fillRect(0,89,W,3)
    write('ELKO SOLUTIONS',X,43,20,'#fff',true)
    write(input.mode==='inquiry'?'TEDARİKÇİ FİYAT TALEBİ':'TEDARİKÇİ SİPARİŞ LİSTESİ',X,64,11,'#e6d7ac',true)
    y=114
    const metadata=[
      `Belge: ${input.quoteNumber}`,
      `Müşteri: ${input.customerName||'-'}`,
      `Proje: ${input.projectName||'-'}`,
      `Proje referansı: ${input.projectCode||input.quoteNumber}`,
      `Şehir: ${input.projectCity||'-'}  |  Tarih: ${new Date().toLocaleDateString('tr-TR')}`,
    ]
    for(const entry of metadata) for(const line of wrap(entry,W-2*X,9.5)) {write(line,X,y,9.5);y+=15}
    y+=5
    const note=input.mode==='inquiry'
      ? 'FİYAT TALEBİ: Bu belge sipariş değildir. Eksik üretim ölçüleri teyit edilecektir.'
      : 'SİPARİŞ KONTROLÜ: Kesin üretimden önce ölçüleri, renkleri ve profilleri teyit ediniz.'
    const notes=wrap(note,W-2*X-18,9)
    ctx.fillStyle='#fff6e5';ctx.fillRect(X,y-4,W-2*X,notes.length*14+13)
    y+=10
    for(const line of notes){write(line,X+9,y,9);y+=14}
    y+=15
  }
  async function room(height:number) { if(y+height>B){await finish();start()} }
  start()
  for(let i=0;i<input.lines.length;i++) {
    const item=input.lines[i]
    const details=supplierDetails(item).map(d=>`${d.label}: ${d.value}`)
    const comment=(input.notesById[item.id]||'').trim()
    if(comment) details.push(`Tedarikçi notu: ${comment}`)
    const title=`${i+1}. ${turkishProduct(item.product_type)} - ${Number(item.quantity)||1} adet`
    const titleLines=wrap(title,W-2*X-24,11,true)
    await room(Math.max(38,titleLines.length*15+22))
    ctx.fillStyle='#f0f3f5';ctx.fillRect(X,y-3,W-2*X,titleLines.length*15+16)
    y+=13
    for(const line of titleLines){write(line,X+10,y,11,'#173044',true);y+=15}
    y+=8
    for(const detail of details) {
      for(const line of wrap(detail,W-2*X-24,9)) {
        await room(17)
        write(line,X+11,y,9,'#51616e');y+=15
      }
    }
    y+=19
  }
  if(input.generalNote.trim()) {
    await room(40)
    for(const line of wrap(`Genel tedarikçi notu: ${input.generalNote}`,W-2*X-10,9)){
      await room(16);write(line,X+4,y,9);y+=16
    }
  }
  await finish()
  return new Blob([await pdf.save() as BlobPart],{type:'application/pdf'})
}

export async function downloadSupplierPdf(input:SupplierPdfInput):Promise<void>{
  const blob=await makeSupplierPdf(input)
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  const code=input.quoteNumber.replace(/[^\w-]/g,'').slice(0,80)||'ELKO'
  a.download=`${input.mode==='inquiry'?'Fiyat-Talebi':'Siparis'}-${code}.pdf`
  document.body.appendChild(a);a.click();a.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),20000)
}
