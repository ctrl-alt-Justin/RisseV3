import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useProfile } from '../data/queries'
import { prefetchPages } from '../lazyPages'
import { SIDEBAR_MOTION } from './motion'
import { useOptionalScribbySplit } from './scribbySplit'
import { Sidebar } from './Sidebar'
import type { LayoutContext } from './useLayout'

const STORAGE_KEY = 'risse.sidebar'

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'collapsed')
  const split = useOptionalScribbySplit()
  const isSplit = split?.mode === 'split'
  const effectiveCollapsed = collapsed || isSplit

  // Once we know who's signed in, quietly download the pages they're likely to open.
  const role = useProfile().data?.role
  useEffect(() => {
    if (role) prefetchPages(role)
  }, [role])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])

  return (
    <div className="relative isolate h-full w-full overflow-hidden">
      <Sidebar collapsed={effectiveCollapsed} onToggle={() => setCollapsed((c) => !c)} />
      <main
        className={`relative h-full overflow-y-auto transition-[padding] ${SIDEBAR_MOTION} ${
          isSplit ? 'overflow-x-auto pr-20 pl-115' : effectiveCollapsed ? 'pr-66 pl-180' : 'pr-66 pl-379'
        }`}
      >
        <Outlet context={{ collapsed: effectiveCollapsed } satisfies LayoutContext} />
      </main>
    </div>
  )
}

