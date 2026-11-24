/**
 * Shared timing for everything that moves when the sidebar opens/closes
 * (panel, tabs, page padding, Home title and constellation), so they stay in
 * lockstep. 220ms with a fast-out / gentle-settle curve feels quick but smooth.
 */
export const SIDEBAR_MOTION = 'duration-220 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:duration-0'
