'use client'

import { useRouter } from 'next/navigation'
import { useIdleTimeout } from '@/hooks/use-idle-timeout'
import { createClient } from '@/lib/supabase/client'

const THIRTY_MINUTES = 30 * 60 * 1000

export function IdleTimeoutProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()

  useIdleTimeout(THIRTY_MINUTES, async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login?reason=idle')
  })

  return <>{children}</>
}
