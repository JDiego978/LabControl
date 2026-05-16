'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  FlaskConical,
  ClipboardList,
  FileText,
  Bell,
  Settings,
  LogOut,
  ChevronDown,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { createClient } from '@/lib/supabase/client'
import { useNotificationsBadge } from '@/hooks/use-notifications-badge'

const navItems = [
  { title: 'Dashboard',     href: '/dashboard',     icon: LayoutDashboard, roles: null },
  { title: 'Inventario',    href: '/inventario',     icon: FlaskConical,    roles: ['Encargado', 'Auxiliar'] },
  { title: 'Kardex',        href: '/kardex',         icon: ClipboardList,   roles: ['Encargado', 'Auxiliar'] },
  { title: 'Solicitudes',   href: '/solicitudes',    icon: FileText,        roles: null },
  { title: 'Notificaciones',href: '/notificaciones', icon: Bell,            roles: null },
]

interface AppSidebarProps {
  userName: string
  userRole: string
  userId: string
}

export function AppSidebar({ userName, userRole, userId }: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { unread, markRead } = useNotificationsBadge(userId, userRole)

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials = userName
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <Sidebar style={{ background: '#0D2B4E', borderRight: '1px solid #1a3a5c' }}>
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <SidebarHeader
        className="px-4 py-4"
        style={{ borderBottom: '1px solid oklch(0.30 0.08 253)' }}
      >
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0 relative h-10 w-10">
            <Image
              src="/logo-colegio.png"
              alt="Colegio Americano de Cali"
              fill
              className="object-contain drop-shadow-sm"
              sizes="40px"
              priority
            />
          </div>
          <div className="leading-tight">
            <p
              className="font-bold text-sm"
              style={{
                color: 'oklch(0.95 0.015 253)',
                fontFamily: 'var(--font-display)',
                letterSpacing: '0.04em',
              }}
            >
              LABCONTROL
            </p>
            <p className="text-[10px]" style={{ color: 'oklch(0.48 0.04 253)' }}>
              Col. Americano Cali
            </p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="py-3">
        {/* Nav principal */}
        <SidebarGroup>
          <SidebarGroupLabel
            className="text-[10px] font-semibold tracking-[0.18em] uppercase px-5 mb-1"
            style={{ color: 'oklch(0.40 0.045 253)' }}
          >
            Navegación
          </SidebarGroupLabel>
          <SidebarMenu className="px-2 space-y-0.5">
            {navItems.filter(item => !item.roles || item.roles.includes(userRole)).map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
              const isNotif = item.href === '/notificaciones'
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={<Link href={item.href} onClick={isNotif ? markRead : undefined} />}
                    isActive={isActive}
                    className="relative h-9 px-3 rounded-lg text-sm font-medium transition-all duration-150"
                    style={isActive ? {
                      background: 'oklch(0.30 0.10 253)',
                      color: 'oklch(0.95 0.015 253)',
                    } : {
                      color: 'oklch(0.57 0.035 253)',
                    }}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full"
                        style={{ background: 'oklch(0.83 0.19 90)' }}
                      />
                    )}
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    <span>{item.title}</span>
                    {isNotif && unread > 0 && (
                      <span
                        className="ml-auto flex h-4.5 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold"
                        style={{ background: 'oklch(0.565 0.24 27)', color: 'white' }}
                      >
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>

        {/* Sistema — solo encargado y auxiliar */}
        {userRole !== 'Profesor' && <SidebarGroup className="mt-4">
          <SidebarGroupLabel
            className="text-[10px] font-semibold tracking-[0.18em] uppercase px-5 mb-1"
            style={{ color: 'oklch(0.40 0.045 253)' }}
          >
            Sistema
          </SidebarGroupLabel>
          <SidebarMenu className="px-2">
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/configuracion" />}
                isActive={pathname === '/configuracion'}
                className="relative h-9 px-3 rounded-lg text-sm font-medium transition-all duration-150"
                style={pathname === '/configuracion' ? {
                  background: 'oklch(0.30 0.10 253)',
                  color: 'oklch(0.95 0.015 253)',
                } : {
                  color: 'oklch(0.57 0.035 253)',
                }}
              >
                {pathname === '/configuracion' && (
                  <span
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full"
                    style={{ background: 'oklch(0.83 0.19 90)' }}
                  />
                )}
                <Settings className="h-4 w-4 flex-shrink-0" />
                <span>Configuración</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>}
      </SidebarContent>

      {/* ── Footer — usuario ────────────────────────────────────────────────── */}
      <SidebarFooter
        className="p-3"
        style={{ borderTop: '1px solid oklch(0.30 0.08 253)' }}
      >
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors outline-none"
            style={{ '--hover-bg': 'oklch(0.27 0.08 253)' } as React.CSSProperties}
            onMouseEnter={e => (e.currentTarget.style.background = 'oklch(0.27 0.08 253)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <Avatar className="h-7 w-7 flex-shrink-0">
              <AvatarFallback
                className="text-xs font-bold"
                style={{ background: 'oklch(0.83 0.19 90)', color: 'oklch(0.15 0.04 90)' }}
              >
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col items-start min-w-0">
              <span
                className="text-xs font-semibold truncate max-w-[120px]"
                style={{ color: 'oklch(0.87 0.018 253)', fontFamily: 'var(--font-sans)' }}
              >
                {userName}
              </span>
              <span className="text-[10px]" style={{ color: 'oklch(0.48 0.04 253)' }}>
                {userRole}
              </span>
            </div>
            <ChevronDown className="ml-auto h-3.5 w-3.5 flex-shrink-0" style={{ color: 'oklch(0.43 0.04 253)' }} />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-52 mb-1">
            <DropdownMenuItem
              onClick={handleSignOut}
              className="text-destructive focus:text-destructive focus:bg-destructive/8 cursor-pointer"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
