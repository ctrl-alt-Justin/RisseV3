import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import homeActive from '../assets/figma/nav-home.svg'
import homeIcon from '../assets/figma/nav-home-outline.svg'
import modulesActive from '../assets/figma/nav-modules-active.svg'
import modulesIcon from '../assets/figma/nav-modules.svg'
import notebooksActive from '../assets/figma/nav-notebooks-active.svg'
import notebooksIcon from '../assets/figma/nav-notebooks.svg'
import profileActive from '../assets/figma/nav-profile-active.svg'
import profileIcon from '../assets/figma/nav-profile.svg'
import settingsIcon from '../assets/figma/icon-settings.svg'
import toggleIcon from '../assets/figma/sidebar-toggle.svg'
import logo from '../assets/logo-white.webp'
import { useAuth } from '../auth/context'
import { signOut, useProfile } from '../data/queries'
import { SIDEBAR_MOTION } from './motion'

type NavItem = { to: string; label: string; icon: string; activeIcon: string; end?: boolean }

const STUDENT_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: homeIcon, activeIcon: homeActive, end: true },
  { to: '/notebooks', label: 'Notebooks', icon: notebooksIcon, activeIcon: notebooksActive },
  { to: '/modules', label: 'Modules', icon: modulesIcon, activeIcon: modulesActive },
  { to: '/profile', label: 'Profile', icon: profileIcon, activeIcon: profileActive },
]

// Mentors: the "teacher at a board" icon for Classes, the book for Library.
const MENTOR_NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: homeIcon, activeIcon: homeActive, end: true },
  { to: '/classes', label: 'Classes', icon: modulesIcon, activeIcon: modulesActive },
  { to: '/library', label: 'Library', icon: notebooksIcon, activeIcon: notebooksActive },
  { to: '/profile', label: 'Profile', icon: profileIcon, activeIcon: profileActive },
]

type SidebarProps = {
  collapsed: boolean
  onToggle: () => void
}

/**
 * One layout for both states: the panel, tabs, icon offsets and corner radii
 * all animate together, and text cross-fades. Nothing is swapped in or out,
 * so there is no jump when the animation ends.
 *
 * Text fades: on expand it fades in slightly after the panel starts widening
 * (so it never shows in a narrow panel); on collapse it fades out at once.
 */
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { user } = useAuth()
  const profile = useProfile()
  const navItems = profile.data?.role === 'mentor' ? MENTOR_NAV : profile.data ? STUDENT_NAV : []
  const navigate = useNavigate()
  const inRecall = useLocation().pathname.startsWith('/practice')
  const [menuOpen, setMenuOpen] = useState(false)
  const textFade = collapsed
    ? 'pointer-events-none opacity-0 duration-100'
    : 'opacity-100 duration-150 delay-100'

  return (
    <aside
      className={`absolute top-36 bottom-37 left-32 z-40 flex flex-col rounded-panel bg-orange shadow-glow transition-[width] ${SIDEBAR_MOTION} ${
        collapsed ? 'w-71' : 'w-280'
      }`}
    >
      {/* Header: logo (collapsed) cross-fades with wordmark + collapse toggle (expanded) */}
      <div className="relative h-163 shrink-0 overflow-x-clip">
        <button
          type="button"
          onClick={onToggle}
          aria-label="Expand sidebar"
          aria-hidden={!collapsed}
          tabIndex={collapsed ? 0 : -1}
          title="Expand sidebar"
          className={`group absolute top-39 left-6 flex size-60 items-center justify-center rounded-full transition-[opacity,background-color] hover:bg-white/15 focus-visible:bg-white/15 ${
            collapsed ? 'opacity-100 duration-150 delay-75' : 'pointer-events-none opacity-0 duration-100'
          }`}
        >
          {/* The logo; on hover / focus it swaps for the expand icon. */}
          <img
            src={logo}
            alt=""
            className="size-52 transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0"
          />
          <img
            src={toggleIcon}
            alt=""
            className="absolute size-28 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        </button>

        <span
          aria-hidden={collapsed}
          className={`absolute top-57 left-48 -translate-y-1/2 font-display text-logo leading-none whitespace-nowrap text-white transition-opacity ${textFade}`}
        >
          Risse
        </span>
        <button
          type="button"
          onClick={onToggle}
          aria-label="Collapse sidebar"
          aria-hidden={collapsed}
          tabIndex={collapsed ? -1 : 0}
          className={`absolute top-26 left-195 flex size-60 items-center justify-center rounded-full transition-[opacity,background-color] hover:bg-white/15 ${textFade}`}
        >
          <img src={toggleIcon} alt="" className="size-28 -scale-x-100" />
        </button>
      </div>

      {/* Practice (the star's progression ladder) belongs to Your Space, so Home stays highlighted there. */}
      <nav className={`flex flex-col gap-2 transition-[margin] ${SIDEBAR_MOTION} ${collapsed ? 'ml-6' : 'ml-11'}`}>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end ?? false}
            aria-label={item.label}
            title={collapsed ? item.label : undefined}
            className={({ isActive: routeActive }) => {
              const isActive = routeActive || (item.to === '/' && inRecall)
              return (
              `flex h-60 items-center overflow-hidden transition-[width,padding,border-radius,background-color,box-shadow] ${SIDEBAR_MOTION} ${
                collapsed ? 'w-60 rounded-[3rem] pl-17.5' : 'w-269 rounded-l-nav rounded-r-none pl-42'
              } ${isActive ? 'bg-flame shadow-glow' : 'hover:bg-flame/40'}`
              )
            }}
          >
            {({ isActive: routeActive }) => {
              const isActive = routeActive || (item.to === '/' && inRecall)
              return (
              <>
                <span className="flex w-25 shrink-0 justify-center">
                  <img src={isActive ? item.activeIcon : item.icon} alt="" className="h-25 w-auto" />
                </span>
                <span
                  aria-hidden
                  className={`ml-26 text-nav leading-[1.2] whitespace-nowrap text-paper transition-opacity ${textFade}`}
                >
                  {item.label}
                </span>
              </>
              )
            }}
          </NavLink>
        ))}
      </nav>

      <div className={`relative mt-auto mb-37 shrink-0 transition-[margin] ${SIDEBAR_MOTION} ${collapsed ? 'ml-12' : 'ml-195'}`}>
        {menuOpen && (
          <>
            <button
              type="button"
              aria-label="Close menu"
              tabIndex={-1}
              className="fixed inset-0 z-30 cursor-default"
              onClick={() => setMenuOpen(false)}
            />
            <div
              role="menu"
              className="absolute bottom-60 left-0 z-40 w-240 rounded-control bg-paper p-8 shadow-card"
              onKeyDown={(e) => e.key === 'Escape' && setMenuOpen(false)}
            >
              {user?.email && <p className="truncate px-12 py-8 text-caption text-subtle">{user.email}</p>}
              <button
                type="button"
                role="menuitem"
                autoFocus
                onClick={async () => {
                  setMenuOpen(false)
                  await signOut()
                  navigate('/login')
                }}
                className="w-full rounded-thumb px-12 py-10 text-left text-body text-ink hover:bg-chip/60 focus-visible:bg-chip/60 focus-visible:outline-none"
              >
                Sign out
              </button>
            </div>
          </>
        )}
        <button
          type="button"
          aria-label="Settings"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
          className="flex size-48 items-center justify-center rounded-full transition-colors hover:bg-white/15"
        >
          <img src={settingsIcon} alt="" className="size-48" />
        </button>
      </div>
    </aside>
  )
}
