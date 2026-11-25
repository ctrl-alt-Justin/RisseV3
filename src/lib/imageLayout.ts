import type { CSSProperties } from 'react'

export type ImageAlign = 'left' | 'center' | 'right'
export type ImageAttrs = { src: string; alt?: string | null; width: number | null; align: ImageAlign; wrap: boolean }

export const MIN_IMAGE_WIDTH = 10

/** Box style for an image: width (% of the column), alignment, and text wrapping. */
export function boxStyle({ width, align, wrap }: Pick<ImageAttrs, 'width' | 'align' | 'wrap'>): CSSProperties {
  const size: CSSProperties = width ? { width: `${width}%` } : { width: 'fit-content', maxWidth: '100%' }
  if (wrap && align !== 'center')
    return {
      ...size,
      float: align,
      margin: align === 'left' ? '0.3em 1.4em 0.8em 0' : '0.3em 0 0.8em 1.4em',
    }
  return {
    ...size,
    display: 'block',
    clear: 'both',
    marginLeft: align === 'left' ? 0 : 'auto',
    marginRight: align === 'right' ? 0 : 'auto',
  }
}

/** CSS for the stored attributes, as an inline style string (used for copy/paste HTML). */
export function styleString(attrs: Pick<ImageAttrs, 'width' | 'align' | 'wrap'>) {
  return Object.entries(boxStyle(attrs))
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${typeof v === 'number' ? `${v}px` : v}`)
    .join('; ')
}

