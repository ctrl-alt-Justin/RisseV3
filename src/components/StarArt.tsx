import { ORB_FRACTION, starArt, type StarColor, type StarVariant } from '../lib/stars'

/**
 * A Stars_Concepts star filling its (positioned, square) parent: the orb matches
 * the parent's size and the halo spills outside it without affecting layout.
 * `white` (an untested star) is the blue art with its colour removed.
 */
export function StarArt({ color, variant, dim = false }: { color: StarColor | 'white'; variant: StarVariant; dim?: boolean }) {
  const outset = `${(-(1 / ORB_FRACTION - 1) / 2) * 100}%`
  const white = color === 'white'
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden>
      <img
        src={starArt(white ? 'blue' : color, variant)}
        alt=""
        draggable={false}
        className={`absolute block max-w-none mix-blend-screen transition-[opacity,filter] duration-500 ${
          white ? 'brightness-[1.35] grayscale' : ''
        } ${dim ? 'opacity-45' : ''}`}
        style={{ inset: outset, width: `${100 / ORB_FRACTION}%`, height: `${100 / ORB_FRACTION}%` }}
      />
    </span>
  )
}
