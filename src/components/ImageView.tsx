import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { AlignCenter, AlignLeft, AlignRight, Trash2, WrapText, type LucideIcon } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { boxStyle, MIN_IMAGE_WIDTH as MIN_WIDTH, type ImageAlign, type ImageAttrs as Attrs } from '../lib/imageLayout'

/*
 * Image node for the rich-text editor, with:
 *   width — % of the text column (null = natural size, capped at 100%)
 *   align — left / center / right
 *   wrap  — text flows around the image (left/right aligned only)
 * Select an image to get its toolbar; drag the corner handle to resize.
 */

export function ImageView({ node, updateAttributes, deleteNode, selected, editor }: NodeViewProps) {
  const attrs = node.attrs as Attrs
  const boxRef = useRef<HTMLDivElement>(null)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const drag = useRef<{ x: number; w: number; column: number; dir: 1 | -1 } | null>(null)
  const editable = editor.isEditable
  const width = dragWidth ?? attrs.width

  const onPointerDown = (e: PointerEvent<HTMLSpanElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const box = boxRef.current
    if (!box) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      x: e.clientX,
      w: box.getBoundingClientRect().width,
      column: editor.view.dom.clientWidth || 1,
      dir: attrs.align === 'right' ? -1 : 1,
    }
  }
  const onPointerMove = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current
    if (!d) return
    // Centred images grow on both sides, so they need twice the pointer travel.
    const factor = attrs.align === 'center' && !attrs.wrap ? 2 : 1
    const px = d.w + (e.clientX - d.x) * d.dir * factor
    setDragWidth(Math.round(Math.min(100, Math.max(MIN_WIDTH, (px / d.column) * 100))))
  }
  const onPointerUp = () => {
    if (drag.current && dragWidth !== null) updateAttributes({ width: dragWidth })
    drag.current = null
    setDragWidth(null)
  }

  const setAlign = (align: ImageAlign) => updateAttributes({ align, wrap: align === 'center' ? false : attrs.wrap })
  const toggleWrap = () =>
    updateAttributes({ wrap: !attrs.wrap, align: !attrs.wrap && attrs.align === 'center' ? 'left' : attrs.align })

  return (
    <NodeViewWrapper
      className="rt-image"
      data-align={attrs.align}
      data-wrap={attrs.wrap ? 'true' : undefined}
      style={boxStyle({ width, align: attrs.align, wrap: attrs.wrap })}
    >
      <div ref={boxRef} className="relative">
        <img
          src={attrs.src}
          alt={attrs.alt ?? ''}
          data-drag-handle
          className={`block w-full ${editable && selected ? 'outline-3 outline-orange' : ''}`}
        />

        {editable && selected && (
          <>
            <div
              contentEditable={false}
              className="absolute top-8 left-8 z-10 flex items-center gap-2 rounded-control bg-white/95 p-4 shadow-card"
            >
              <Tool icon={AlignLeft} label="Align left" active={attrs.align === 'left'} onClick={() => setAlign('left')} />
              <Tool icon={AlignCenter} label="Center" active={attrs.align === 'center'} onClick={() => setAlign('center')} />
              <Tool icon={AlignRight} label="Align right" active={attrs.align === 'right'} onClick={() => setAlign('right')} />
              <span aria-hidden className="mx-4 h-20 w-px bg-chip" />
              <Tool icon={WrapText} label={attrs.wrap ? 'Stop wrapping text' : 'Wrap text around image'} active={attrs.wrap} onClick={toggleWrap} />
              <span aria-hidden className="mx-4 h-20 w-px bg-chip" />
              {[25, 50, 75, 100].map((w) => (
                <button
                  key={w}
                  type="button"
                  title={`${w}% width`}
                  aria-pressed={attrs.width === w}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => updateAttributes({ width: w })}
                  className={`h-28 min-w-36 rounded-thumb px-4 text-[1.2rem] ${
                    attrs.width === w ? 'bg-orange/15 text-flame' : 'text-ink hover:bg-chip/70'
                  }`}
                >
                  {w}%
                </button>
              ))}
              <span aria-hidden className="mx-4 h-20 w-px bg-chip" />
              <Tool icon={Trash2} label="Remove image" onClick={deleteNode} />
            </div>

            {(width ?? null) !== null && (
              <span
                contentEditable={false}
                className="absolute right-8 bottom-8 z-10 rounded-thumb bg-night/70 px-6 py-2 text-[1.2rem] text-white"
              >
                {width}%
              </span>
            )}
            <span
              contentEditable={false}
              role="slider"
              aria-label="Resize image"
              aria-valuemin={MIN_WIDTH}
              aria-valuemax={100}
              aria-valuenow={width ?? 100}
              tabIndex={0}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0
                if (!step) return
                e.preventDefault()
                const current = attrs.width ?? 100
                updateAttributes({ width: Math.min(100, Math.max(MIN_WIDTH, current + step)) })
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className={`absolute -bottom-7 z-10 size-16 touch-none rounded-full border-2 border-white bg-orange shadow-card ${
                attrs.align === 'right' ? '-left-7 cursor-nesw-resize' : '-right-7 cursor-nwse-resize'
              }`}
            />
          </>
        )}
      </div>
    </NodeViewWrapper>
  )
}

function Tool({ icon: Icon, label, active = false, onClick }: { icon: LucideIcon; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex size-28 items-center justify-center rounded-thumb ${active ? 'bg-orange/15 text-flame' : 'text-ink hover:bg-chip/70'}`}
    >
      <Icon className="size-16" strokeWidth={2.2} />
    </button>
  )
}
