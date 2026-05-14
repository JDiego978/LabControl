import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function assertEncargado() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from('profiles').select('role, id').eq('id', user.id).single()
  return data?.role === 'encargado' ? user : null
}

// PATCH /api/users/[id] — actualiza rol del perfil
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const currentUser = await assertEncargado()
  if (!currentUser) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const { id } = await params
  const { role, full_name } = await req.json()

  const supabase = await createClient()
  const updates: Record<string, string> = {}
  if (role) updates.role = role
  if (full_name) updates.full_name = full_name

  const { error } = await supabase.from('profiles').update(updates).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  return NextResponse.json({ ok: true })
}

// DELETE /api/users/[id] — elimina usuario de auth + perfil
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const currentUser = await assertEncargado()
  if (!currentUser) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const { id } = await params

  // No permitir que se borre a sí mismo
  if (id === currentUser.id) {
    return NextResponse.json({ error: 'No puedes eliminar tu propia cuenta' }, { status: 400 })
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
    },
  })

  if (!res.ok) {
    const data = await res.json()
    return NextResponse.json({ error: data.msg ?? 'Error al eliminar' }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
