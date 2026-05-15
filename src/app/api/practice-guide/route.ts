import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const file = formData.get('file') as File | null
  const requestId = formData.get('requestId') as string | null

  if (!file || !requestId) {
    return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
  }

  const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  if (!allowed.includes(file.type)) {
    return NextResponse.json({ error: 'Formato no permitido. Usa PDF, JPG o PNG.' }, { status: 400 })
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'El archivo no puede superar 10 MB' }, { status: 400 })
  }

  const supabase = adminClient()
  const ext = file.type === 'application/pdf' ? 'pdf'
    : file.type === 'image/png' ? 'png'
    : file.type === 'image/webp' ? 'webp'
    : 'jpg'
  const path = `${requestId}.${ext}`

  const arrayBuffer = await file.arrayBuffer()
  const { error } = await supabase.storage
    .from('practice-guides')
    .upload(path, arrayBuffer, { contentType: file.type, upsert: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data: { publicUrl } } = supabase.storage.from('practice-guides').getPublicUrl(path)
  const url = `${publicUrl}?t=${Date.now()}`

  // Save the URL to the request record
  await supabase.from('requests').update({ guide_url: url }).eq('id', requestId)

  return NextResponse.json({ url })
}

export async function DELETE(request: NextRequest) {
  const { requestId } = await request.json()
  if (!requestId) return NextResponse.json({ error: 'Falta requestId' }, { status: 400 })

  const supabase = adminClient()
  await supabase.storage.from('practice-guides').remove([
    `${requestId}.pdf`, `${requestId}.jpg`, `${requestId}.png`, `${requestId}.webp`,
  ])
  await supabase.from('requests').update({ guide_url: null }).eq('id', requestId)
  return NextResponse.json({ ok: true })
}
