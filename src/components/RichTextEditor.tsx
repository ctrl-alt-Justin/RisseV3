import Highlight from '@tiptap/extension-highlight'
import { TableKit } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyleKit } from '@tiptap/extension-text-style'
import { Placeholder } from '@tiptap/extensions'
import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Highlighter,
  ImagePlus,
  ImageUp,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table2,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import type { EditorView } from '@tiptap/pm/view'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { uploadLessonImage } from '../data/media'
import type { RichDoc } from '../lib/database.types'
import { RichImage } from '../lib/richImage'

const TEXT_COLORS = ['#272727', '#f18701', '#f35b04', '#3d348b', '#7678ed', '#f72585', '#2e7d32', '#8c8c8c']
const FONT_SIZES = ['12px', '14px', '16px', '18px', '24px', '32px']

type Props = {
  value: RichDoc | null
  onChange: (doc: RichDoc) => void
  placeholder?: string
  /** Minimum height of the writing area, in design px. */
  minHeight?: number
  ariaLabel: string
}

/**
 * Word-style editor (TipTap). Content is stored as TipTap JSON — never raw
 * HTML — so lesson text can't inject scripts when shown to students.
 * Remount with a `key` to load a different document.
 */
/** Upload image files and insert each one at `pos` (or the cursor). */
type ImageUploader = (view: EditorView, files: File[], pos?: number) => void

export function RichTextEditor({ value, onChange, placeholder = 'Start writing…', minHeight = 240, ariaLabel }: Props) {
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  const [upload, setUpload] = useState<{ busy: number; error: string | null }>({ busy: 0, error: null })

  const insertImages: ImageUploader = (view, files, pos) => {
    for (const file of files) {
      setUpload((u) => ({ busy: u.busy + 1, error: null }))
      uploadLessonImage(file)
        .then((src) => {
          const node = view.state.schema.nodes.image.create({ src, alt: file.name.replace(/\.[^.]+$/, '') })
          const at = Math.min(pos ?? view.state.selection.from, view.state.doc.content.size)
          view.dispatch(view.state.tr.insert(at, node))
          view.focus()
        })
        .catch((err: Error) => setUpload((u) => ({ ...u, error: err.message })))
        .finally(() => setUpload((u) => ({ ...u, busy: u.busy - 1 })))
    }
  }
  const insertRef = useRef(insertImages)
  useEffect(() => {
    insertRef.current = insertImages
  })
  const imageFiles = (list: FileList | null | undefined) => [...(list ?? [])].filter((f) => f.type.startsWith('image/'))

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      TextStyleKit,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      RichImage,
      TableKit.configure({ table: { resizable: true } }),
      Placeholder.configure({ placeholder }),
    ],
    content: (value ?? undefined) as JSONContent | undefined,
    editorProps: {
      attributes: { class: 'rich-text', 'aria-label': ariaLabel, role: 'textbox', 'aria-multiline': 'true' },
      // Images dropped or pasted from the computer are uploaded, then inserted.
      handleDrop: (view, event, _slice, moved) => {
        const files = imageFiles((event as DragEvent).dataTransfer?.files)
        if (moved || !files.length) return false
        event.preventDefault()
        const at = view.posAtCoords({ left: (event as DragEvent).clientX, top: (event as DragEvent).clientY })
        insertRef.current(view, files, at?.pos)
        return true
      },
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData?.files)
        if (!files.length) return false
        event.preventDefault()
        insertRef.current(view, files)
        return true
      },
    },
    onUpdate: ({ editor }) => onChangeRef.current(editor.getJSON() as RichDoc),
  })

  return (
    <div className="relative rounded-card border border-muted bg-white focus-within:border-orange focus-within:ring-2 focus-within:ring-orange/20">
      {editor && <Toolbar editor={editor} onUpload={(files) => insertImages(editor.view, files)} />}
      {(upload.busy > 0 || upload.error) && (
        <p role="status" className={`border-b border-chip px-28 py-8 text-caption ${upload.error ? 'text-flame' : 'text-subtle'}`}>
          {upload.busy > 0 ? `Uploading ${upload.busy > 1 ? `${upload.busy} images` : 'image'}…` : upload.error}
          {upload.error && upload.busy === 0 && (
            <button type="button" onClick={() => setUpload({ busy: 0, error: null })} className="ml-12 text-subtle underline">
              Dismiss
            </button>
          )}
        </p>
      )}
      <div className="px-28 py-20" style={{ minHeight: `${minHeight / 10}rem` }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

/** Read-only renderer for stored documents. */
export function RichTextView({ value }: { value: RichDoc | null }) {
  const editor = useEditor({
    editable: false,
    extensions: [StarterKit, TextStyleKit, Highlight.configure({ multicolor: true }), TextAlign.configure({ types: ['heading', 'paragraph'] }), RichImage, TableKit],
    content: (value ?? undefined) as JSONContent | undefined,
    editorProps: { attributes: { class: 'rich-text' } },
  })
  return <EditorContent editor={editor} />
}

// ──────────────────────────────── Toolbar ────────────────────────────────

function Toolbar({ editor, onUpload }: { editor: Editor; onUpload: (files: File[]) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      highlight: e.isActive('highlight'),
      link: e.isActive('link'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      code: e.isActive('codeBlock'),
      table: e.isActive('table'),
      align: (['left', 'center', 'right', 'justify'] as const).find((a) => e.isActive({ textAlign: a })) ?? 'left',
      block: e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'p',
      color: (e.getAttributes('textStyle').color as string | undefined) ?? '',
      fontSize: (e.getAttributes('textStyle').fontSize as string | undefined) ?? '',
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  })

  const chain = () => editor.chain().focus()

  const setBlock = (v: string) => {
    if (v === 'p') chain().setParagraph().run()
    else chain().setHeading({ level: Number(v[1]) as 1 | 2 | 3 }).run()
  }

  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Link URL', prev ?? 'https://')
    if (url === null) return
    if (url.trim() === '') chain().extendMarkRange('link').unsetLink().run()
    else chain().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const addImage = () => {
    const url = window.prompt('Image URL (https://…)')
    if (url && /^https?:\/\//i.test(url.trim())) chain().setImage({ src: url.trim() }).run()
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      // Sticks to the top of the scrolling page while you work further down the document.
      className="sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-6 rounded-t-[2.4rem] border-b border-chip bg-paper/95 px-14 py-10 shadow-[0_0.6rem_1rem_-0.8rem_rgb(0_0_0/0.25)] backdrop-blur-sm"
    >
      <Btn icon={Undo2} label="Undo" disabled={!s.canUndo} onClick={() => chain().undo().run()} />
      <Btn icon={Redo2} label="Redo" disabled={!s.canRedo} onClick={() => chain().redo().run()} />
      <Sep />
      <select
        aria-label="Text style"
        value={s.block}
        onChange={(e) => setBlock(e.target.value)}
        className="h-34 rounded-thumb border border-chip bg-white px-8 text-caption text-ink outline-none hover:border-muted focus:border-orange"
      >
        <option value="p">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>
      <select
        aria-label="Font size"
        value={s.fontSize}
        onChange={(e) =>
          e.target.value ? chain().setFontSize(e.target.value).run() : chain().unsetFontSize().run()
        }
        className="h-34 w-80 rounded-thumb border border-chip bg-white px-8 text-caption text-ink outline-none hover:border-muted focus:border-orange"
      >
        <option value="">Size</option>
        {FONT_SIZES.map((f) => (
          <option key={f} value={f}>
            {parseInt(f)}
          </option>
        ))}
      </select>
      <Sep />
      <Btn icon={Bold} label="Bold (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()} />
      <Btn icon={Italic} label="Italic (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()} />
      <Btn icon={Underline} label="Underline (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
      <Btn icon={Strikethrough} label="Strikethrough" active={s.strike} onClick={() => chain().toggleStrike().run()} />
      <ColorPicker
        label="Text color"
        current={s.color}
        onPick={(c) => (c ? chain().setColor(c).run() : chain().unsetColor().run())}
      >
        <span className="text-body leading-none font-bold" style={{ color: s.color || '#272727' }}>
          A
        </span>
        <span className="absolute right-6 bottom-5 left-6 h-3 rounded-full" style={{ background: s.color || '#272727' }} />
      </ColorPicker>
      <Btn
        icon={Highlighter}
        label="Highlight"
        active={s.highlight}
        onClick={() => chain().toggleHighlight({ color: '#fdebc7' }).run()}
      />
      <Sep />
      <Btn icon={AlignLeft} label="Align left" active={s.align === 'left'} onClick={() => chain().setTextAlign('left').run()} />
      <Btn icon={AlignCenter} label="Center" active={s.align === 'center'} onClick={() => chain().setTextAlign('center').run()} />
      <Btn icon={AlignRight} label="Align right" active={s.align === 'right'} onClick={() => chain().setTextAlign('right').run()} />
      <Btn icon={AlignJustify} label="Justify" active={s.align === 'justify'} onClick={() => chain().setTextAlign('justify').run()} />
      <Sep />
      <Btn icon={List} label="Bulleted list" active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
      <Btn icon={ListOrdered} label="Numbered list" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
      <Btn icon={Quote} label="Quote" active={s.quote} onClick={() => chain().toggleBlockquote().run()} />
      <Btn icon={Code2} label="Code block" active={s.code} onClick={() => chain().toggleCodeBlock().run()} />
      <Sep />
      <Btn icon={Link2} label="Link" active={s.link} onClick={setLink} />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (files.length) onUpload(files)
        }}
      />
      <Btn icon={ImageUp} label="Image from your computer (or drag & drop / paste)" onClick={() => fileRef.current?.click()} />
      <Btn icon={ImagePlus} label="Image from URL" onClick={addImage} />
      <Btn
        icon={Table2}
        label={s.table ? 'Table (click inside a table for its tools)' : 'Insert table'}
        active={s.table}
        onClick={() => !s.table && chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      />
      <Btn icon={Minus} label="Divider line" onClick={() => chain().setHorizontalRule().run()} />
      <Sep />
      <Btn
        icon={RemoveFormatting}
        label="Clear formatting"
        onClick={() => chain().unsetAllMarks().clearNodes().run()}
      />

      {/* Table tools: shown while the cursor is in a table */}
      {s.table && (
        <div role="group" aria-label="Table" className="mt-4 flex basis-full flex-wrap items-center gap-6 border-t border-chip pt-8">
          <span className="mr-4 text-caption font-bold text-subtle">Table</span>
          <TableBtn label="+ Row above" onClick={() => chain().addRowBefore().run()} />
          <TableBtn label="+ Row below" onClick={() => chain().addRowAfter().run()} />
          <TableBtn label="+ Column left" onClick={() => chain().addColumnBefore().run()} />
          <TableBtn label="+ Column right" onClick={() => chain().addColumnAfter().run()} />
          <Sep />
          <TableBtn label="Delete row" onClick={() => chain().deleteRow().run()} danger />
          <TableBtn label="Delete column" onClick={() => chain().deleteColumn().run()} danger />
          <Sep />
          <TableBtn label="Header row" onClick={() => chain().toggleHeaderRow().run()} />
          <TableBtn label="Merge / split cells" onClick={() => chain().mergeOrSplit().run()} />
          <Sep />
          <TableBtn label="Delete table" onClick={() => chain().deleteTable().run()} danger />
        </div>
      )}
    </div>
  )
}

function Btn({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the text selection
      onClick={onClick}
      className={`flex size-34 items-center justify-center rounded-thumb transition-colors disabled:opacity-35 ${
        active ? 'bg-orange/15 text-flame' : 'text-ink hover:bg-chip/70'
      }`}
    >
      <Icon className="size-18" strokeWidth={2.2} />
    </button>
  )
}

function ColorPicker({
  label,
  current,
  onPick,
  children,
}: {
  label: string
  current: string
  onPick: (color: string | null) => void
  children: ReactNode
}) {
  return (
    <div className="group relative">
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="true"
        onMouseDown={(e) => e.preventDefault()}
        className="relative flex size-34 items-center justify-center rounded-thumb hover:bg-chip/70"
      >
        {children}
      </button>
      <div className="invisible absolute top-36 left-0 z-20 flex w-170 flex-wrap gap-6 rounded-control bg-white p-10 opacity-0 shadow-card transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        {TEXT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={`Color ${c}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(c)}
            className={`size-30 rounded-full border-2 ${current === c ? 'border-ink' : 'border-white'} shadow-[0_0_0_1px_rgb(0_0_0/0.1)]`}
            style={{ background: c }}
          />
        ))}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(null)}
          className="mt-2 w-full rounded-thumb py-4 text-caption text-subtle hover:bg-chip/60"
        >
          Default
        </button>
      </div>
    </div>
  )
}

function TableBtn({ label, onClick, danger = false }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()} // keep the cursor in the table
      onClick={onClick}
      className={`h-30 rounded-thumb px-10 text-caption transition-colors ${
        danger ? 'text-subtle hover:bg-flame/10 hover:text-flame' : 'text-ink hover:bg-chip/70'
      }`}
    >
      {label}
    </button>
  )
}

function Sep() {
  return <span aria-hidden className="mx-6 h-24 w-px bg-chip" />
}
