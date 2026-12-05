// The final-only view: only the person's messages and Hush's messages stay drawn. Every other text
// Claude writes folds into one line that opens with a press. While Claude works, the newest text
// stays drawn too. Tool rows never join; the app's own header folds them.
//
// A Hush message is told by its shape, never by its place: a hook's note, a notification or another
// session's message can make Claude write more after it. An exchange runs from one turn the person
// opens to the next. Turns and prompts from anyone else, a re-prompt, a compaction and a prompt
// queued into the running turn all stay inside it. A Hush message, a compaction and a queued prompt
// of the person's each end a fold, so its line sits beside what it hides.
//
// An exchange with no Hush message, as while the voice is paused, keeps its last text: that may be
// the answer. It also keeps the text before a Stop hook's note that Claude answered without a
// re-prompt, and the texts that may have answered a message sent to the running turn.
//
// The folds are built from what the conversation stored, in stored order, never from what the
// desktop drew: the app draws a hidden window's rows only when the person comes back, so draw
// order during the reply is incomplete. A drawn row carries no id the stored row also carries, so
// it joins a fold by its first words, and a fold hides nothing unless one of its texts, found
// nowhere else, can draw its line: when in doubt, the row is drawn whole.

import type { FoldState, FoldsState } from '../types'

type Text = { kind: 'text'; head: string; isHush: boolean }
/** `isMixed`: it reached a running turn, so any text after it may answer it. */
type Break = { kind: 'break'; by: 'person' | 'message' | 'compaction' | 'note'; isMixed: boolean }
export type Item = Text | Break | { kind: 'error' }

export type Fold = FoldState
export type Folds = FoldsState

// The result line, bold and a block of its own: the one mark every `/hush:config` setting keeps.
// The emoji setting puts one emoji before it. A bold title with its text right below is not one.
const RESULT = /^(?:[^\p{L}\p{N}\s*]{1,4} )?\*\*[^\n]+\*\*[.!?:]?[ \t\r]*(?:\n[ \t\r]*\n|$)/u
// A message that lost its result line can still end on "Next:", in any language: it may ask
// something of the person.
const NEXT = /(?:^|\n)[ \t\r]*\n(?:[^\p{L}\p{N}\s*]{1,4} )?\*\*[^*\n]{1,40}(?:[:：]\*\*|\*\*[:：])[^\n]*$/u

/** Whether a text is a Hush message. */
export const isHushMessage = (text: string) => RESULT.test(text.trim()) || NEXT.test(text.trim())

const HEAD = 40
export const headOf = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, HEAD)

export const textOf = (text: string): Text => ({ kind: 'text', head: headOf(text), isHush: isHushMessage(text) })

const isReprompt = (text: string) => /^\w+ hook feedback:/.test(text)
export const isStopNote = (text: string) => /^(?:<system-reminder[^\n]*\n)?Stop hook additional context:/.test(text)

/** One row the conversation stored, as `session.append` gives it. */
export type Row = {
  type: string
  door: string
  /** `origin.kind`. */
  from: string
  name?: string
  isMeta?: boolean
  blocks: { type: string; text?: unknown; is_error?: unknown }[]
}

const OWN = ['task-notification', 'scheduled-trigger']
const PEERS = ['peer', 'peer-send-message', 'projects-relay', 'coordinator', 'observer', 'observer-activity', 'plugin']
const PEOPLE = ['composer', 'bridge', 'sdk', 'channel', 'slack-ping', 'auto-continuation']

/** Who sent a prompt, or undefined for a row that is not one. */
function senderOf(row: Row, text: string): 'person' | 'message' | 'own' | undefined {
  const isCommand = row.door === 'command' && row.isMeta !== true
  const isPrompt = row.door === 'prompt' || row.door === 'queue' || isCommand || (row.type === 'attachment' && row.name === 'queued_command')

  // The engine's queue row repeats the text of the prompt or delivery stored beside it, which says
  // who sent it.
  if (row.type === 'assistant' || (row.door === 'queue' && row.from === 'engine')) return undefined
  if (PEERS.includes(row.from)) return 'message'
  if (!isPrompt) return undefined
  if (PEOPLE.includes(row.from)) return 'person'
  if (OWN.includes(row.from) || text.includes('<task-notification>')) return 'own'

  return row.isMeta === true ? 'message' : 'person'
}

/** The exchange so far, and what is known about the turn being opened. */
export type Exchange = {
  items: Item[]
  /** The last exchange held a Hush message: the voice is on, so a running turn folds as if this one did. */
  wasVoiced: boolean
  /** Claude has not written or called anything in this turn yet. */
  isFresh: boolean
  /** The person opened this turn; anyone else's row beside theirs does not change that. */
  isAsked: boolean
  /** Someone else, or a re-prompt, opened this turn. */
  isContinued: boolean
  /** A Stop hook's note or re-prompt at this stop; cleared once Claude writes or calls a tool. */
  stop: 'none' | 'noted' | 'reprompted'
}

export const newExchange = (wasVoiced = false): Exchange => ({ items: [], wasVoiced, isFresh: true, isAsked: false, isContinued: false, stop: 'none' })

const isVoiced = (items: Item[]) => items.some(item => item.kind === 'text' && item.isHush)

/** The exchange after a row. `isNew`: the row opened a new one, so the one before it is over. */
export function gather(before: Exchange, row: Row): { exchange: Exchange; isNew: boolean } {
  const text = row.blocks.map(block => (block.type === 'text' && typeof block.text === 'string' ? block.text : '')).join('')
  const sender = senderOf(row, text)
  const isWork = row.type === 'assistant' && row.blocks.some(block => block.type === 'text' || block.type === 'tool_use')
  const isNew = isWork && before.isFresh && (before.isAsked || !before.isContinued)
  const base = isNew ? newExchange(isVoiced(before.items) || (before.items.length === 0 && before.wasVoiced)) : before
  const isOpening = before.isFresh && !isWork
  const isFeedback = row.isMeta === true && isReprompt(text)
  const isNote = row.door === 'hook-context' && isStopNote(text)
  const items: Item[] = []

  if (isWork && base.stop === 'noted') items.push({ kind: 'break', by: 'note', isMixed: false })
  if (row.door === 'compaction') items.push({ kind: 'break', by: 'compaction', isMixed: false })
  if (sender === 'message' || (sender === 'person' && !isOpening)) items.push({ kind: 'break', by: sender, isMixed: !isOpening })

  for (const block of row.blocks) {
    if (row.type === 'assistant' && block.type === 'text' && typeof block.text === 'string' && headOf(block.text) !== '') items.push(textOf(block.text))
    if (block.type === 'tool_result' && block.is_error === true) items.push({ kind: 'error' })
  }

  const stop =
    isWork || row.door === 'compaction'
      ? 'none'
      : isFeedback
        ? 'reprompted'
        : isNote && base.stop !== 'reprompted' && base.items.some(item => item.kind === 'text')
          ? 'noted'
          : base.stop

  return {
    exchange: {
      items: items.length === 0 ? base.items : [...base.items, ...items],
      wasVoiced: base.wasVoiced,
      isFresh: base.isFresh && !isWork,
      isAsked: !isWork && (base.isAsked || (isOpening && sender === 'person')),
      isContinued: !isWork && (base.isContinued || sender === 'own' || sender === 'message' || isFeedback),
      stop,
    },
    isNew,
  }
}

/** The exchange once its turn ends. */
export const endTurn = (exchange: Exchange): Exchange => ({ ...exchange, isFresh: true, stop: 'none' })

/** The exchange's folds, and the first words of its texts that stay drawn, Hush messages aside. */
export function foldsOf({ items, wasVoiced }: Exchange, isWorking: boolean): { folds: Fold[]; shown: string[] } {
  const hasHush = isVoiced(items)
  const newest = items.findLast(item => item.kind === 'text')
  const stays = new Set<Item | undefined>(isWorking || !hasHush ? [newest] : [])

  if (!hasHush && !(isWorking && wasVoiced)) {
    let last: Item | undefined
    let isMixed = false

    for (const item of items) {
      if (item.kind === 'break' && item.by !== 'compaction') {
        stays.add(last)
        if (item.by !== 'note') isMixed = item.isMixed
      } else if (item.kind === 'text') {
        if (isMixed) stays.add(item)
        last = item
      }
    }
  }

  const folds: Fold[] = []
  let fold: Fold = { texts: [], errors: 0 }
  const end = () => {
    if (fold.texts.length > 0) folds.push(fold)
    fold = { texts: [], errors: 0 }
  }

  for (const item of items) {
    if (item.kind === 'error') fold.errors++
    else if (item.kind === 'break') {
      if (item.by !== 'message' && item.by !== 'note') end()
    } else if (item.isHush) end()
    else if (!stays.has(item)) fold.texts.push(item.head)
    else if (item !== newest) end()
  }
  end()

  return { folds, shown: items.flatMap(item => (item.kind === 'text' && !item.isHush && stays.has(item) ? [item.head] : [])) }
}

// The loose heads: a fixed-size set of bits, base64 digits, each head setting four of them. It
// answers "maybe" for a head it never took, which draws that row whole, and never "no" for one it
// took, so a long session neither forgets a loose head nor grows.
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const SIZE = 32768
export const NO_HEADS = 'A'.repeat(SIZE)

function spotsOf(head: string) {
  let a = 0x811c9dc5
  let b = 0x9747b28c

  for (let i = 0; i < head.length; i++) {
    a = Math.imul(a ^ head.charCodeAt(i), 16777619)
    b = Math.imul(b ^ head.charCodeAt(i), 0x5bd1e995)
  }

  return [0, 1, 2, 3].map(i => ((a + i * (b | 1)) >>> 0) % (SIZE * 6))
}

export const hasHead = (loose: string, head: string) => spotsOf(head).every(spot => (DIGITS.indexOf(loose[Math.floor(spot / 6)] ?? 'A') >> spot % 6) & 1)

export function withHeads(loose: string, heads: string[]): string {
  if (heads.every(head => hasHead(loose, head))) return loose
  const digits = Array.from(loose.length === SIZE ? loose : NO_HEADS, digit => DIGITS.indexOf(digit))

  for (const spot of heads.flatMap(spotsOf)) {
    const idx = Math.floor(spot / 6)
    digits[idx] = (digits[idx] ?? 0) | (1 << (spot % 6))
  }

  return digits.map(digit => DIGITS[digit]).join('')
}

/** The newest `n` folds; the texts of the dropped ones turn loose, so none of their rows starts hiding. */
export function kept(all: Folds, n: number): Folds {
  const dropped = all.folds.slice(0, Math.max(0, all.folds.length - n))

  return dropped.length === 0 ? all : { folds: all.folds.slice(dropped.length), loose: withHeads(all.loose, dropped.flatMap(fold => fold.texts)) }
}

/** The finished folds with an exchange's own added. */
export const joined = (all: Folds, { folds, shown }: { folds: Fold[]; shown: string[] }): Folds => ({ folds: [...all.folds, ...folds], loose: withHeads(all.loose, shown) })

/**
 * Where a drawn text row sits: a fold's line, a hidden member, or outside every fold. A fold's
 * line is drawn by its first text that is written once in all the folds and is not loose; with
 * none, that fold hides nothing. Any other text of a fold hides while every fold holding its words
 * has a line, so a text written twice still opens from each. `lines` names those folds' lines.
 * `shown` is the first words the current exchange keeps drawn, not in `loose` yet.
 */
export function placeOf(all: Folds, text: string, shown: string[] = []): { fold: Fold; place: 'head' | 'member'; hidden: string[]; lines: string[] } | undefined {
  const head = headOf(text)
  const isLoose = (other: string) => shown.includes(other) || hasHead(all.loose, other)

  if (isHushMessage(text) || isLoose(head)) return undefined

  const holding = all.folds.filter(fold => fold.texts.includes(head))
  const fold = holding[0]

  if (fold === undefined) return undefined

  const times = new Map<string, number>()
  for (const other of all.folds.flatMap(f => f.texts)) times.set(other, (times.get(other) ?? 0) + 1)
  const lineOf = ({ texts }: Fold) => texts.find(other => times.get(other) === 1 && !isLoose(other))
  const lines = holding.flatMap(f => lineOf(f) ?? [])

  if (lines.length < holding.length) return undefined

  const hidden = fold.texts.filter(
    other => !isLoose(other) && (times.get(other) === 1 || all.folds.every(f => !f.texts.includes(other) || lineOf(f) !== undefined)),
  )

  return { fold, place: head === lines[0] ? 'head' : 'member', hidden, lines }
}

/** The per-session record as stored: under its budget in UTF-8 bytes, the oldest folds dropped first. */
export function fitted(all: Folds, budget: number): Folds {
  const bytes = (folds: Folds) => new TextEncoder().encode(JSON.stringify(folds)).length
  let fit = all

  while (fit.folds.length > 0 && bytes(fit) > budget) {
    fit = kept(fit, fit.folds.length - 1)
  }

  return fit
}

/** The folded line's words in the person's language, from the catalogs in `register.tsx`. */
export type FoldWords = { show: (n: number) => string; hide: (n: number) => string; failed: (n: number) => string }

/**
 * The folded line's words, an action that says what a press does; the tool errors come last, so
 * they are never cut off first. `hidden` is the texts the line hides.
 */
export function labelOf(fold: Fold, hidden: string[], w: FoldWords, isOpen = false): { text: string; errors?: string } {
  return {
    text: (isOpen ? w.hide : w.show)(hidden.length),
    ...(fold.errors > 0 && { errors: w.failed(fold.errors) }),
  }
}
