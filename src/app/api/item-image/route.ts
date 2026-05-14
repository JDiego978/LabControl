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
  const itemId = formData.get('itemId') as string | null

  if (!file || !itemId) {
    return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
  }

  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  if (!allowed.includes(file.type)) {
    return NextResponse.json({ error: 'Formato no permitido. Usa JPG, PNG o WebP.' }, { status: 400 })
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'La imagen no puede superar 5 MB' }, { status: 400 })
  }

  const supabase = adminClient()
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${itemId}.${ext}`

  // Eliminar archivo previo con cualquier extensión
  await supabase.storage.from('item-images').remove([
    `${itemId}.jpg`, `${itemId}.png`, `${itemId}.webp`,
  ])

  const arrayBuffer = await file.arrayBuffer()
  const { error } = await supabase.storage
    .from('item-images')
    .upload(path, arrayBuffer, { contentType: file.type, upsert: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data: { publicUrl } } = supabase.storage.from('item-images').getPublicUrl(path)
  return NextResponse.json({ url: `${publicUrl}?t=${Date.now()}` })
}

export async function DELETE(request: NextRequest) {
  const { itemId } = await request.json()
  if (!itemId) return NextResponse.json({ error: 'Falta itemId' }, { status: 400 })

  const supabase = adminClient()
  await supabase.storage.from('item-images').remove([
    `${itemId}.jpg`, `${itemId}.png`, `${itemId}.webp`,
  ])
  return NextResponse.json({ ok: true })
}
