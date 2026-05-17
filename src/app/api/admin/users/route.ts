import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

function serviceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function assertSuperadmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  return user
}

// GET /api/admin/users?tenant_id=xxx — lista usuarios de un tenant
export async function GET(req: NextRequest) {
  const admin = await assertSuperadmin()
  if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const tenant_id = req.nextUrl.searchParams.get('tenant_id')
  if (!tenant_id) return NextResponse.json({ error: 'tenant_id requerido' }, { status: 400 })

  const sb = serviceClient()
  const { data, error } = await sb
    .from('profiles')
    .select('id, full_name, role, created_at')
    .eq('tenant_id', tenant_id)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Obtener emails desde auth.users
  const ids = (data ?? []).map(p => p.id)
  const emailMap: Record<string, string> = {}
  for (const id of ids) {
    const { data: authUser } = await sb.auth.admin.getUserById(id)
    if (authUser?.user?.email) emailMap[id] = authUser.user.email
  }

  const result = (data ?? []).map(p => ({ ...p, email: emailMap[p.id] ?? null }))
  return NextResponse.json(result)
}

// POST /api/admin/users — crear usuario y asignarlo a un tenant
export async function POST(req: NextRequest) {
  const admin = await assertSuperadmin()
  if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const body = await req.json()
  const { tenant_id, full_name, email, password, role } = body

  if (!tenant_id || !full_name || !email || !password || !role)
    return NextResponse.json({ error: 'Todos los campos son requeridos' }, { status: 400 })

  if (!['encargado', 'auxiliar', 'profesor'].includes(role))
    return NextResponse.json({ error: 'Rol inválido' }, { status: 400 })

  const sb = serviceClient()

  // Crear usuario en Supabase Auth
  const { data: authData, error: authError } = await sb.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })

  if (authError) return NextResponse.json({ error: authError.message }, { status: 500 })

  const userId = authData.user.id

  // El trigger de Supabase ya crea el perfil al crear el auth user — solo actualizamos
  const { error: profileError } = await sb
    .from('profiles')
    .update({ full_name, role, tenant_id })
    .eq('id', userId)

  if (profileError) {
    await sb.auth.admin.deleteUser(userId)
    return NextResponse.json({ error: profileError.message }, { status: 500 })
  }

  return NextResponse.json({ id: userId, email, full_name, role, tenant_id })
}

// DELETE /api/admin/users — eliminar usuario
export async function DELETE(req: NextRequest) {
  const admin = await assertSuperadmin()
  if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const { user_id } = await req.json()
  if (!user_id) return NextResponse.json({ error: 'user_id requerido' }, { status: 400 })

  const sb = serviceClient()
  const { error } = await sb.auth.admin.deleteUser(user_id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
