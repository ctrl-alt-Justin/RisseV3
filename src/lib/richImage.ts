import Image from '@tiptap/extension-image'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { ImageView } from '../components/ImageView'
import { styleString, type ImageAttrs as Attrs } from './imageLayout'

/** TipTap image with width / align / wrap attributes and an editable node view (see ImageView). */
export const RichImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => {
          const v = parseFloat(el.getAttribute('data-width') ?? '')
          return Number.isFinite(v) ? v : null
        },
        renderHTML: () => ({}),
      },
      align: {
        default: 'center',
        parseHTML: (el) => (['left', 'center', 'right'].includes(el.getAttribute('data-align') ?? '') ? el.getAttribute('data-align') : 'center'),
        renderHTML: () => ({}),
      },
      wrap: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-wrap') === 'true',
        renderHTML: () => ({}),
      },
    }
  },
  renderHTML({ node, HTMLAttributes }) {
    const { width, align, wrap } = node.attrs as Attrs
    return [
      'img',
      {
        ...HTMLAttributes,
        'data-width': width ?? undefined,
        'data-align': align,
        'data-wrap': wrap ? 'true' : undefined,
        style: styleString({ width, align, wrap }),
      },
    ]
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView)
  },
})
