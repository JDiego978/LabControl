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

// GET /api/admin/tenants — lista todos los tenants
export async function GET() {
  const user = await assertSuperadmin()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const sb = serviceClient()
  const { data, error } = await sb
    .from('tenants')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// POST /api/admin/tenants — crear nuevo tenant
export async function POST(req: NextRequest) {
  const user = await assertSuperadmin()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const body = await req.json()
  const { name, slug, contact_email, notes, mode, months } = body

  if (!name || !slug) return NextResponse.json({ error: 'name y slug son requeridos' }, { status: 400 })

  const now = new Date()
  let status = 'trial'
  let trial_ends_at = null
  let subscription_expires_at = null

  if (mode === 'trial') {
    trial_ends_at = new Date(now.getTime() + (months || 3) * 30 * 24 * 60 * 60 * 1000).toISOString()
  } else {
    status = 'active'
    subscription_expires_at = new Date(now.getTime() + (months || 12) * 30 * 24 * 60 * 60 * 1000).toISOString()
  }

  const sb = serviceClient()
  const { data, error } = await sb
    .from('tenants')
    .insert({ name, slug, status, trial_ends_at, subscription_expires_at, contact_email, notes })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// PATCH /api/admin/tenants — actualizar tenant (renovar, activar trial, suspender)
export async function PATCH(req: NextRequest) {
  const user = await assertSuperadmin()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 403 })

  const body = await req.json()
  const { id, action, months } = body

  if (!id || !action) return NextResponse.json({ error: 'id y action son requeridos' }, { status: 400 })

  const sb = serviceClient()
  const now = new Date()
  let update: Record<string, unknown> = {}

  if (action === 'renew') {
    // Suma meses a la fecha de vencimiento actual si aún vigente, sino desde hoy
    const { data: tenant } = await sb.from('tenants').select('subscription_expires_at').eq('id', id).single()
    const base = tenant?.subscription_expires_at && new Date(tenant.subscription_expires_at) > now
      ? new Date(tenant.subscription_expires_at)
      : now
    const ms = (months || 12) * 30 * 24 * 60 * 60 * 1000
    update = {
      status: 'active',
      subscription_expires_at: new Date(base.getTime() + ms).toISOString(),
      trial_ends_at: null,
    }
  } else if (action === 'renew_reset') {
    // Reinicia el contador desde hoy (ignora fecha vigente — útil para pruebas)
    const ms = (months || 12) * 30 * 24 * 60 * 60 * 1000
    update = {
      status: 'active',
      subscription_expires_at: new Date(now.getTime() + ms).toISOString(),
      trial_ends_at: null,
    }
  } else if (action === 'trial') {
    const ms = (months || 3) * 30 * 24 * 60 * 60 * 1000
    update = {
      status: 'trial',
      trial_ends_at: new Date(now.getTime() + ms).toISOString(),
      subscription_expires_at: null,
    }
  } else if (action === 'suspend') {
    update = { status: 'suspended' }
  } else if (action === 'reactivate') {
    update = { status: 'active' }
  } else if (action === 'edit') {
    const { name, slug, contact_email, notes } = body
    if (!name || !slug) return NextResponse.json({ error: 'name y slug son requeridos' }, { status: 400 })
    update = { name, slug, contact_email: contact_email ?? null, notes: notes ?? null }
  } else if (action === 'delete') {
    const { error } = await sb.from('tenants').delete().eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  } else {
    return NextResponse.json({ error: 'action inválido' }, { status: 400 })
  }

  const { data, error } = await sb.from('tenants').update(update).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
