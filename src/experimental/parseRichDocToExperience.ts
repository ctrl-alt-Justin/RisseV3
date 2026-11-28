import type {
  CompareClassifyExperience,
  CompareClassifyItem,
  DiagramHotspot,
  GuidedRevealExperience,
  GuidedRevealSection,
  InteractiveDiagramExperience,
  LessonExperience,
  RichDoc,
  TipTapNode,
} from './types.ts'

const MIN_LESSON_CHARS = 50

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function asNodes(doc: RichDoc | null | undefined): TipTapNode[] {
  if (!doc || !Array.isArray(doc.content)) return []
  return doc.content.filter((item): item is TipTapNode => isRecord(item) && typeof item.type === 'string')
}

function hashString(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function normalizeSpace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

export function extractPlainText(node: TipTapNode | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return ' '

  const children = Array.isArray(node.content) ? node.content : []
  if (children.length === 0) return ''

  const isInlineContainer =
    node.type === 'paragraph' || node.type === 'heading' || node.type === 'text'

  if (isInlineContainer) {
    return normalizeSpace(children.map((child) => extractPlainText(child)).join(''))
  }

  return normalizeSpace(
    children
      .map((child) => extractPlainText(child))
      .filter((part) => part.length > 0)
      .join(' '),
  )
}

function extractDocText(nodes: TipTapNode[]): string {
  return normalizeSpace(nodes.map((n) => extractPlainText(n)).filter(Boolean).join(' '))
}

function makeRichDoc(nodes: TipTapNode[]): RichDoc | null {
  const meaningful = nodes.filter((node) => {
    if (findImageInNode(node)) return true
    if (node.type === 'table' || node.type === 'codeBlock' || node.type === 'horizontalRule') return true
    return extractPlainText(node).length > 0
  })
  if (meaningful.length === 0) return null
  return { type: 'doc', content: meaningful }
}

function findImageInNode(node: TipTapNode): { src: string; alt: string } | null {
  if (node.type === 'image') {
    const src = typeof node.attrs?.src === 'string' ? node.attrs.src.trim() : ''
    if (!src) return null
    const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt.trim() : ''
    return { src, alt }
  }
  const children = Array.isArray(node.content) ? node.content : []
  for (const child of children) {
    const found = findImageInNode(child)
    if (found) return found
  }
  return null
}

function splitIntoClues(rawCells: string[], minClues = 2, maxClues = 4): string[] {
  const cleaned = rawCells.map((cell) => normalizeSpace(cell)).filter(Boolean)
  if (cleaned.length >= minClues) {
    return cleaned.slice(0, maxClues)
  }
  if (cleaned.length === 0) return []

  const expanded: string[] = []
  for (const text of cleaned) {
    const parts = text
      .split(/(?<=[.!?])\s+|;\s+|\n+/)
      .map((part) => normalizeSpace(part))
      .filter(Boolean)
    if (parts.length > 1) {
      expanded.push(...parts)
    } else {
      const commaParts = text
        .split(/,\s+/)
        .map((part) => normalizeSpace(part))
        .filter((part) => part.length >= 6)
      if (commaParts.length >= minClues) {
        expanded.push(...commaParts)
      } else {
        expanded.push(text)
      }
    }
  }
  return expanded.slice(0, maxClues)
}

function buildHint(firstClue: string | undefined): string {
  if (!firstClue) {
    return 'Compare the clues on this card with the patterns you observed on the other card.'
  }
  const snippet = firstClue.length > 96 ? `${firstClue.slice(0, 93).trimEnd()}...` : firstClue
  return `Look closely at this clue: "${snippet}" — which option matches that behavior or rule?`
}

function mysteryLabelForIndex(index: number): string {
  const letter = String.fromCharCode(65 + index)
  return `Mystery ${letter}`
}

interface ParsedTableRow {
  cells: string[]
  hasHeaderCell: boolean
}

function parseTable(tableNode: TipTapNode): ParsedTableRow[] {
  const rows = Array.isArray(tableNode.content)
    ? tableNode.content.filter((r) => r.type === 'tableRow')
    : []
  return rows
    .map((row) => {
      const cellNodes = Array.isArray(row.content)
        ? row.content.filter((c) => c.type === 'tableCell' || c.type === 'tableHeader')
        : []
      return {
        cells: cellNodes.map((c) => extractPlainText(c)),
        hasHeaderCell: cellNodes.some((c) => c.type === 'tableHeader'),
      }
    })
    .filter((row) => row.cells.some((c) => c.length > 0))
}

const GENERIC_KEY_HEADERS = new Set([
  'term',
  'concept',
  'type',
  'category',
  'item',
  'name',
  'part',
  'element',
  'feature',
  'kind',
  'subject',
  'topic',
  'label',
  'aspect',
  'comparison',
])

const GENERIC_VALUE_HEADERS = new Set([
  'description',
  'definition',
  'detail',
  'details',
  'characteristics',
  'characteristic',
  'example',
  'examples',
  'notes',
  'note',
  'explanation',
  'meaning',
  'role',
  'function',
  'clue',
  'clues',
  'how it works',
  'properties',
])

function isGenericHeaderWord(text: string, dictionary: Set<string>): boolean {
  return dictionary.has(normalizeSpace(text).toLowerCase())
}

function orderItemsDeterministically<T>(items: T[], seedText: string): T[] {
  if (items.length <= 1) return items
  const seed = hashString(seedText)
  if (items.length === 2) {
    return seed % 2 === 1 ? [items[1], items[0]] : [items[0], items[1]]
  }
  const offset = seed % items.length
  return [...items.slice(offset), ...items.slice(0, offset)]
}

function tryBuildCompareClassify(
  title: string,
  nodes: TipTapNode[],
): CompareClassifyExperience | null {
  const tableIndex = nodes.findIndex((n) => n.type === 'table')
  if (tableIndex < 0) return null

  const tableRows = parseTable(nodes[tableIndex])
  if (tableRows.length < 2) return null

  const colCount = tableRows[0].cells.length
  if (colCount !== 2 && colCount !== 3) return null
  if (!tableRows.every((r) => r.cells.length === colCount)) return null

  interface RawCandidate {
    title: string
    clues: string[]
  }

  let candidates: RawCandidate[] = []
  let choices: string[] = []

  if (colCount === 3) {
    if (tableRows.length < 3) return null
    const conceptA = normalizeSpace(tableRows[0].cells[1])
    const conceptB = normalizeSpace(tableRows[0].cells[2])
    if (!conceptA || !conceptB || conceptA.toLowerCase() === conceptB.toLowerCase()) return null

    const dataRows = tableRows.slice(1)
    const cluesA = splitIntoClues(
      dataRows.map((r) => (r.cells[0] ? `${r.cells[0]}: ${r.cells[1]}` : r.cells[1])),
      2,
      4,
    )
    const cluesB = splitIntoClues(
      dataRows.map((r) => (r.cells[0] ? `${r.cells[0]}: ${r.cells[2]}` : r.cells[2])),
      2,
      4,
    )
    if (cluesA.length === 0 || cluesB.length === 0) return null
    choices = [conceptA, conceptB]
    candidates = [
      { title: conceptA, clues: cluesA },
      { title: conceptB, clues: cluesB },
    ]
  } else {
    const firstRow = tableRows[0]
    const looksLikeTermHeader =
      isGenericHeaderWord(firstRow.cells[0], GENERIC_KEY_HEADERS) ||
      isGenericHeaderWord(firstRow.cells[1], GENERIC_VALUE_HEADERS)

    const avgCol0Len =
      tableRows.reduce((acc, r) => acc + r.cells[0].length, 0) / tableRows.length
    const avgCol1Len =
      tableRows.reduce((acc, r) => acc + r.cells[1].length, 0) / tableRows.length
    const looksLikeHeaderlessDefinitionTable =
      !firstRow.hasHeaderCell &&
      tableRows.length >= 2 &&
      avgCol0Len <= 34 &&
      avgCol1Len >= Math.max(24, avgCol0Len * 1.8)

    if (looksLikeTermHeader || looksLikeHeaderlessDefinitionTable) {
      const conceptRows = (looksLikeTermHeader ? tableRows.slice(1) : tableRows).slice(0, 4)
      if (conceptRows.length < 2) return null

      const built: RawCandidate[] = []
      const seenTitles = new Set<string>()
      for (const row of conceptRows) {
        const label = normalizeSpace(row.cells[0])
        const detail = normalizeSpace(row.cells[1])
        if (!label || !detail || label.length > 60 || seenTitles.has(label.toLowerCase())) {
          return null
        }
        seenTitles.add(label.toLowerCase())
        const clues = splitIntoClues([detail], 2, 4)
        if (clues.length === 0) return null
        built.push({ title: label, clues })
      }
      choices = built.map((b) => b.title)
      candidates = built
    } else {
      if (tableRows.length < 3) return null
      const conceptA = normalizeSpace(firstRow.cells[0])
      const conceptB = normalizeSpace(firstRow.cells[1])
      if (
        !conceptA ||
        !conceptB ||
        conceptA.length > 60 ||
        conceptB.length > 60 ||
        conceptA.toLowerCase() === conceptB.toLowerCase()
      ) {
        return null
      }
      const dataRows = tableRows.slice(1)
      const cluesA = splitIntoClues(dataRows.map((r) => r.cells[0]), 2, 4)
      const cluesB = splitIntoClues(dataRows.map((r) => r.cells[1]), 2, 4)
      if (cluesA.length === 0 || cluesB.length === 0) return null
      choices = [conceptA, conceptB]
      candidates = [
        { title: conceptA, clues: cluesA },
        { title: conceptB, clues: cluesB },
      ]
    }
  }

  const ordered = orderItemsDeterministically(candidates, `${title}:${choices.join('|')}`)
  const items: CompareClassifyItem[] = ordered.map((candidate, index) => ({
    id: `mystery-${index + 1}`,
    mysteryLabel: mysteryLabelForIndex(index),
    revealedTitle: candidate.title,
    clues: candidate.clues.map((text, clueIdx) => ({
      id: `mystery-${index + 1}-clue-${clueIdx + 1}`,
      text,
    })),
    correctChoice: candidate.title,
    hint: buildHint(candidate.clues[0]),
  }))

  const preNodes = nodes.slice(0, tableIndex)
  const postNodes = nodes.slice(tableIndex + 1)

  const introParagraphs = preNodes
    .filter((n) => n.type === 'paragraph' || n.type === 'heading' || n.type === 'blockquote')
    .map((n) => extractPlainText(n))
    .filter(Boolean)
  const leftoverPreNodes = preNodes.filter(
    (n) => n.type !== 'paragraph' && n.type !== 'heading' && n.type !== 'blockquote',
  )

  const introText = introParagraphs.join('\n\n')
  const remainingContent = makeRichDoc([...leftoverPreNodes, ...postNodes])
  const takeawayParts = candidates.map((c) => `${c.title}: ${c.clues[0]}`)

  return {
    kind: 'compare-classify',
    title,
    introText,
    mascotHook: `Before we look at the full breakdown for "${title}", inspect the clues hidden in each mystery card and match them to the right identity (${choices.join(' vs ')}).`,
    choices,
    items,
    takeawayTitle: 'Case uncovered!',
    takeawayText: takeawayParts.join('  •  '),
    remainingContent,
  }
}

function splitLabelAndDescription(
  node: TipTapNode,
  fallbackCategory: string,
): { label: string; category: string; description: string } {
  const fullText = extractPlainText(node)
  if (!fullText) return { label: 'Key Point', category: fallbackCategory, description: '' }

  // Check for "Label: description" / "Label — description" / "Label - description"
  const separatorMatch = fullText.match(/^([^:—-]{2,48}?)\s*(?::|—|–|\s-\s)\s+(.+)$/)
  if (separatorMatch) {
    return {
      label: normalizeSpace(separatorMatch[1]),
      category: fallbackCategory,
      description: normalizeSpace(separatorMatch[2]),
    }
  }

  // Check if the first text run is bold
  const firstParagraph =
    node.type === 'listItem'
      ? (node.content ?? []).find((c) => c.type === 'paragraph')
      : node
  const inlineChildren = firstParagraph?.content ?? []
  const firstInline = inlineChildren[0]
  const isFirstBold =
    firstInline?.type === 'text' &&
    Boolean(firstInline.marks?.some((m) => m.type === 'bold'))
  const boldText = isFirstBold ? normalizeSpace(firstInline.text ?? '') : ''

  if (boldText && boldText.length <= 44 && boldText.length < fullText.length - 4) {
    const rest = normalizeSpace(fullText.slice(boldText.length).replace(/^[:\-—–\s]+/, ''))
    return {
      label: boldText,
      category: fallbackCategory,
      description: rest || fullText,
    }
  }

  const words = fullText.split(' ')
  const shortLabel = words.slice(0, Math.min(4, words.length)).join(' ').replace(/[,:;.]$/, '')
  return {
    label: shortLabel.length > 36 ? `${shortLabel.slice(0, 33)}...` : shortLabel,
    category: fallbackCategory,
    description: fullText,
  }
}

function distributeHotspotCoordinates(count: number): Array<{ x: number; y: number }> {
  if (count <= 0) return []
  if (count === 1) return [{ x: 50, y: 50 }]
  if (count === 2) {
    return [
      { x: 32, y: 42 },
      { x: 68, y: 56 },
    ]
  }
  if (count === 3) {
    return [
      { x: 26, y: 36 },
      { x: 50, y: 64 },
      { x: 74, y: 36 },
    ]
  }
  if (count === 4) {
    return [
      { x: 28, y: 32 },
      { x: 72, y: 32 },
      { x: 28, y: 68 },
      { x: 72, y: 68 },
    ]
  }

  const coords: Array<{ x: number; y: number }> = []
  const topCount = Math.ceil(count / 2)
  const bottomCount = count - topCount

  for (let i = 0; i < topCount; i++) {
    const x = topCount === 1 ? 50 : Math.round(20 + (i / (topCount - 1)) * 60)
    const y = i % 2 === 0 ? 30 : 40
    coords.push({ x, y })
  }
  for (let i = 0; i < bottomCount; i++) {
    const x = bottomCount === 1 ? 50 : Math.round(24 + (i / (bottomCount - 1)) * 52)
    const y = i % 2 === 0 ? 68 : 58
    coords.push({ x, y })
  }
  return coords
}

function tryBuildInteractiveDiagram(
  title: string,
  nodes: TipTapNode[],
): InteractiveDiagramExperience | null {
  let imageNodeIndex = -1
  let imageMeta: { src: string; alt: string } | null = null

  for (let i = 0; i < nodes.length; i++) {
    const found = findImageInNode(nodes[i])
    if (found) {
      imageNodeIndex = i
      imageMeta = found
      break
    }
  }
  if (imageNodeIndex < 0 || !imageMeta) return null

  const consumedIndices = new Set<number>([imageNodeIndex])
  const parsedItems: Array<{ label: string; category: string; description: string }> = []

  // Nearest preceding heading serves as default category if concise
  let defaultCategory = 'Key Detail'
  for (let i = imageNodeIndex - 1; i >= 0; i--) {
    if (nodes[i].type === 'heading') {
      const h = extractPlainText(nodes[i])
      if (h && h.length <= 32) {
        defaultCategory = h
      }
      break
    }
  }

  // Strategy 1: bulletList or orderedList immediately or shortly after the image (or before if none after)
  const listSearchOrder: number[] = []
  for (let i = imageNodeIndex + 1; i < nodes.length; i++) listSearchOrder.push(i)
  for (let i = imageNodeIndex - 1; i >= 0; i--) listSearchOrder.push(i)

  let chosenListIdx = -1
  for (const idx of listSearchOrder) {
    const node = nodes[idx]
    if (node.type === 'bulletList' || node.type === 'orderedList') {
      const listItems = (node.content ?? []).filter((c) => c.type === 'listItem')
      if (listItems.length >= 2) {
        chosenListIdx = idx
        consumedIndices.add(idx)
        for (const li of listItems.slice(0, 8)) {
          const parsed = splitLabelAndDescription(li, defaultCategory)
          if (parsed.description) parsedItems.push(parsed)
        }
        break
      }
    }
  }

  // Strategy 2: Heading + paragraph pairs after the image
  if (parsedItems.length < 2) {
    const tempItems: Array<{ label: string; category: string; description: string }> = []
    const tempIndices: number[] = []
    for (let i = imageNodeIndex + 1; i < nodes.length - 1; i++) {
      if (nodes[i].type === 'heading' && nodes[i + 1].type === 'paragraph') {
        const label = extractPlainText(nodes[i])
        const description = extractPlainText(nodes[i + 1])
        if (label && description) {
          tempItems.push({ label, category: defaultCategory, description })
          tempIndices.push(i, i + 1)
          i += 1
        }
      }
    }
    if (tempItems.length >= 2) {
      parsedItems.push(...tempItems.slice(0, 8))
      for (const idx of tempIndices.slice(0, 16)) consumedIndices.add(idx)
    }
  }

  // Strategy 3: "Label: description" paragraphs after the image
  if (parsedItems.length < 2) {
    const tempItems: Array<{ label: string; category: string; description: string }> = []
    const tempIndices: number[] = []
    for (let i = imageNodeIndex + 1; i < nodes.length; i++) {
      if (nodes[i].type === 'paragraph') {
        const text = extractPlainText(nodes[i])
        if (/^[^:—-]{2,48}\s*(?::|—|–|\s-\s)\s+.+$/.test(text)) {
          const parsed = splitLabelAndDescription(nodes[i], defaultCategory)
          if (parsed.description) {
            tempItems.push(parsed)
            tempIndices.push(i)
          }
        }
      }
    }
    if (tempItems.length >= 2) {
      parsedItems.push(...tempItems.slice(0, 8))
      for (const idx of tempIndices.slice(0, 8)) consumedIndices.add(idx)
    }
  }

  if (parsedItems.length < 2) return null

  const coords = distributeHotspotCoordinates(parsedItems.length)
  const hotspots: DiagramHotspot[] = parsedItems.map((item, idx) => ({
    id: `hotspot-${idx + 1}`,
    x: coords[idx].x,
    y: coords[idx].y,
    label: item.label,
    category: item.category,
    description: item.description,
  }))

  const introParts: string[] = []
  const remainingNodes: TipTapNode[] = []
  const maxConsumed = Math.max(...consumedIndices)

  for (let i = 0; i < nodes.length; i++) {
    if (consumedIndices.has(i)) continue
    if (i < imageNodeIndex && (nodes[i].type === 'paragraph' || nodes[i].type === 'heading')) {
      const txt = extractPlainText(nodes[i])
      if (txt) introParts.push(txt)
      continue
    }
    if (chosenListIdx >= 0 && i > imageNodeIndex && i < chosenListIdx && nodes[i].type === 'heading') {
      const txt = extractPlainText(nodes[i])
      if (txt) introParts.push(txt)
      continue
    }
    if (i > maxConsumed || !consumedIndices.has(i)) {
      remainingNodes.push(nodes[i])
    }
  }

  let outroText = ''
  if (remainingNodes.length === 1 && remainingNodes[0].type === 'paragraph') {
    const candidateOutro = extractPlainText(remainingNodes[0])
    if (candidateOutro.length <= 220) {
      outroText = candidateOutro
      remainingNodes.length = 0
    }
  }

  return {
    kind: 'interactive-diagram',
    title,
    introText: introParts.join('\n\n'),
    imageUrl: imageMeta.src,
    imageAlt: imageMeta.alt || title,
    hotspots,
    outroText,
    remainingContent: makeRichDoc(remainingNodes),
  }
}

function summarizeNodes(nodes: TipTapNode[]): string {
  const text = extractDocText(nodes)
  if (text.length <= 90) return text
  return `${text.slice(0, 87).trimEnd()}...`
}

function tryBuildGuidedReveal(title: string, nodes: TipTapNode[]): GuidedRevealExperience | null {
  const meaningful = nodes.filter(
    (node) =>
      extractPlainText(node).length > 0 ||
      Boolean(findImageInNode(node)) ||
      node.type === 'codeBlock' ||
      node.type === 'table',
  )
  if (meaningful.length === 0) return null

  const headingIndices = meaningful
    .map((n, idx) => (n.type === 'heading' ? idx : -1))
    .filter((idx) => idx >= 0)

  const sections: GuidedRevealSection[] = []
  let mascotIntro = `Step through "${title}" one focused card at a time.`

  if (headingIndices.length >= 2) {
    const firstHeadingIdx = headingIndices[0]
    if (firstHeadingIdx > 0) {
      const preIntro = extractDocText(meaningful.slice(0, firstHeadingIdx))
      if (preIntro) {
        mascotIntro = preIntro
      }
    }

    for (let h = 0; h < headingIndices.length; h++) {
      const start = headingIndices[h]
      const end = h + 1 < headingIndices.length ? headingIndices[h + 1] : meaningful.length
      const slice = meaningful.slice(start, end)
      const headingText = extractPlainText(slice[0]) || `Part ${h + 1}`
      const bodyNodes = slice.length > 1 ? slice : [slice[0]]
      const bodyDoc = makeRichDoc(bodyNodes)
      if (!bodyDoc) continue
      const contentNodes = slice.slice(1)
      sections.push({
        id: `section-${sections.length + 1}`,
        title: headingText,
        summary: summarizeNodes(contentNodes.length > 0 ? contentNodes : slice),
        bodyDoc,
      })
    }
  } else {
    // Group plain blocks into 2..6 sequential reveal steps
    const blocks = meaningful.filter((n) => n.type !== 'horizontalRule')
    if (blocks.length < 2) return null

    const targetMax = 6
    const groupSize = blocks.length > targetMax ? Math.ceil(blocks.length / targetMax) : 1
    for (let i = 0; i < blocks.length; i += groupSize) {
      const chunk = blocks.slice(i, i + groupSize)
      const bodyDoc = makeRichDoc(chunk)
      if (!bodyDoc) continue
      const stepNum = sections.length + 1
      const firstHeading = chunk.find((n) => n.type === 'heading')
      const sectionTitle = firstHeading
        ? extractPlainText(firstHeading)
        : `Step ${stepNum}`
      sections.push({
        id: `section-${stepNum}`,
        title: sectionTitle,
        summary: summarizeNodes(chunk),
        bodyDoc,
      })
    }
  }

  if (sections.length < 2) return null

  return {
    kind: 'guided-reveal',
    title,
    mascotIntro,
    sections,
  }
}

export function parseRichDocToExperience(
  title: string,
  doc: RichDoc | null | undefined,
): LessonExperience | null {
  const nodes = asNodes(doc)
  if (nodes.length === 0) return null

  const totalText = extractDocText(nodes)
  const hasImage = nodes.some((n) => Boolean(findImageInNode(n)))
  if (totalText.length < MIN_LESSON_CHARS && !hasImage) {
    return null
  }

  const compare = tryBuildCompareClassify(title, nodes)
  if (compare) return compare

  const diagram = tryBuildInteractiveDiagram(title, nodes)
  if (diagram) return diagram

  if (totalText.length < MIN_LESSON_CHARS) return null

  return tryBuildGuidedReveal(title, nodes)
}
