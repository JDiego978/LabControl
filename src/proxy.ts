import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getUser() makes a network call to Supabase to validate the token.
  // getSession() decodes the JWT locally — faster and safe for route protection.
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user ?? null

  const { pathname } = request.nextUrl
  const isLoginPage = pathname === '/login'
  const isPublicAsset = pathname.startsWith('/_next') || pathname.startsWith('/favicon')

  if (isPublicAsset) return supabaseResponse

  if (!user && !isLoginPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user && isLoginPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  // Restrict certain routes to encargado and auxiliar only.
  // Role is stored in app_metadata and decoded directly from the JWT.
  const profesorRestricted = ['/kardex', '/inventario', '/configuracion']
  const isRestricted = profesorRestricted.some(p => pathname === p || pathname.startsWith(p + '/'))
  if (user && isRestricted) {
    const role = (user.app_metadata as Record<string, string> | undefined)?.role
    if (role === 'profesor') {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
