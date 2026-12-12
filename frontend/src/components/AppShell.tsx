import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Layers3, LogOut } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../hooks/use-auth'
import { api } from '../lib/api'
import { initials } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types/api'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { ErrorState } from './ui/ErrorState'
import { Spinner } from './ui/Spinner'

export function AppShell() {
  const { session } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const profile = useQuery({ queryKey: ['me', session?.user.id],
    queryFn: ({ signal }) => api<Profile>('/me', { signal }), enabled: !!session })

  async function signOut() {
    setSigningOut(true)
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' })
      if (result?.error) toast.error('Could not sign out. Try again.')
    } finally { setSigningOut(false) }
  }

  return <>
    <a className="skip-link" href="#workspace">Skip to content</a>
    <header className="app-header"><div className="header-inner">
      <Link className="brand" to="/"><span className="brand-mark"><Layers3 size={20} /></span>TicketFlow</Link>
      <div className="header-user">
        {profile.data && <div className="account"><span className="avatar" aria-hidden>{initials(profile.data.full_name)}</span>
          <div className="account-details"><span className="profile-name">{profile.data.full_name}</span>
            <Badge>{profile.data.role}</Badge></div></div>}
        <Button variant="ghost" onClick={signOut} busy={signingOut}><LogOut size={17} aria-hidden /><span>Sign out</span></Button>
      </div>
    </div></header>
    <main id="workspace" className="workspace" tabIndex={-1}>
      {profile.isPending && <div className="center"><Spinner label="Loading profile" /></div>}
      {profile.isError && <ErrorState message="Could not load your profile." retry={() => void profile.refetch()} />}
      {profile.data && <Outlet context={profile.data} />}
    </main>
  </>
}
