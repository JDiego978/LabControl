import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

async function assertEncargado() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  return data?.role === 'encargado'
}

// GET /api/users — lista todos los usuarios con email + perfil
export async function GET() {
  if (!(await assertEncargado())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?per_page=200`, {
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
    },
  })
  const { users } = await res.json()

  // Obtener perfiles
  const supabase = await createClient()
  const { data: profiles } = await supabase.from('profiles').select('id, full_name, role')

  const profileMap = Object.fromEntries((profiles ?? []).map(p => [p.id, p]))

  const result = (users ?? []).map((u: { id: string; email: string; created_at: string }) => ({
    id: u.id,
    email: u.email,
    created_at: u.created_at,
    full_name: profileMap[u.id]?.full_name ?? '—',
    role: profileMap[u.id]?.role ?? 'profesor',
  }))

  return NextResponse.json(result)
}

// POST /api/users — crea usuario + perfil
export async function POST(req: Request) {
  if (!(await assertEncargado())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const { email, password, full_name, role } = await req.json()
  if (!email || !password || !full_name || !role) {
    return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
  }

  // Crear en auth
  const authRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, role },
    }),
  })

  const authData = await authRes.json()
  if (!authRes.ok) {
    return NextResponse.json({ error: authData.msg ?? 'Error al crear usuario' }, { status: 400 })
  }

  // Crear perfil manualmente (por si el trigger falla)
  const supabase = await createClient()
  await supabase.from('profiles').upsert({
    id: authData.id,
    full_name,
    role,
  })

  return NextResponse.json({ id: authData.id, email, full_name, role })
}
