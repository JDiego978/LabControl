import { redirect } from 'next/navigation'
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { createClient } from '@/lib/supabase/server'
import { FlaskConical } from 'lucide-react'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user.id)
    .single()

  const roleLabel: Record<string, string> = {
    encargado: 'Encargado',
    profesor: 'Profesor',
    auxiliar: 'Auxiliar',
  }

  return (
    <SidebarProvider>
      <AppSidebar
        userName={profile?.full_name ?? user.email ?? 'Usuario'}
        userRole={roleLabel[profile?.role ?? ''] ?? 'Profesor'}
        userId={user.id}
      />
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        <header className="flex h-13 items-center border-b px-5 gap-3 bg-card sticky top-0 z-10"
          style={{ borderColor: 'var(--border)', borderBottomWidth: '1px' }}>
          <SidebarTrigger className="text-muted-foreground hover:text-foreground transition-colors" />
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-2">
            <FlaskConical className="h-3.5 w-3.5 opacity-50" style={{ color: 'oklch(0.44 0.12 253)' }} />
            <span className="text-sm font-medium text-muted-foreground tracking-wide"
              style={{ fontFamily: 'var(--font-sans)' }}>
              Laboratorio de Química
            </span>
          </div>
          {/* Línea de acento institucional en la parte inferior del header */}
          <div className="absolute bottom-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, oklch(0.44 0.12 253 / 0.3), oklch(0.83 0.19 90 / 0.4), transparent)' }} />
        </header>
        <div className="flex-1 p-6">
          {children}
        </div>
      </main>
    </SidebarProvider>
  )
}
