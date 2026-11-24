import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { SIDEBAR_MOTION } from './motion'
import { Sidebar } from './Sidebar'
import type { LayoutContext } from './useLayout'

const STORAGE_KEY = 'risse.sidebar'

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'collapsed')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])

  return (
    <div className="relative isolate h-full w-full overflow-hidden">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <main
        className={`relative h-full overflow-y-auto pr-66 transition-[padding] ${SIDEBAR_MOTION} ${
          collapsed ? 'pl-180' : 'pl-379'
        }`}
      >
        <Outlet context={{ collapsed } satisfies LayoutContext} />
      </main>
    </div>
  )
}

