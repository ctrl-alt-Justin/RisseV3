import { useNavigate } from 'react-router-dom'
import bg from '../../assets/bg.webp'
import accountIcon from '../../assets/figma/icon-account.svg'
import bellIcon from '../../assets/figma/icon-bell.svg'
import { SIDEBAR_MOTION } from '../../components/motion'
import { IconButton } from '../../components/ui'
import { useLayout } from '../../components/useLayout'

const rem = (px: number) => `${px / 10}rem`

/**
 * Your Space for mentors: the same night sky and header as the students' Home.
 * What it shows is still to be decided, so for now it's an empty sky.
 */
export function MentorHome() {
  const { collapsed } = useLayout()
  const navigate = useNavigate()

  return (
    <>
      <div className="pointer-events-none fixed inset-0 -z-10 bg-night">
        <img src={bg} alt="" className="size-full object-cover" />
      </div>

      <div className="absolute inset-0 overflow-hidden">
        <h1
          className={`absolute top-88 left-389 font-display text-display leading-none font-normal whitespace-nowrap text-white transition-transform ${SIDEBAR_MOTION}`}
          style={{ transform: `translate(${collapsed ? rem(-199) : '0rem'}, -50%)` }}
        >
          Your Space
        </h1>

        <IconButton icon={bellIcon} label="Notifications" className="absolute top-64 right-140" />
        <IconButton
          icon={accountIcon}
          label="Your profile"
          onClick={() => navigate('/profile')}
          className="absolute top-64 right-82"
        />

        {/* Placeholder until the mentor Home's content is decided */}
        <p className="absolute top-1/2 left-1/2 -translate-1/2 text-center text-body text-white/70">Coming soon ✦</p>
      </div>
    </>
  )
}
