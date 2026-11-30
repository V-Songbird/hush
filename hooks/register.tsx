import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import { NO_HEADS, fitted, foldOf, hasHead, headOf, isReprompt, kept, labelOf, looseOf, placeOf, textOf, withHeads } from './fold'
import type { Fold, Folds, FoldWords, Stored } from './fold'
import type { LiveState } from '../types'

// Hush's mod, optional: the command hooks in hooks.json are the product and never depend on it.
// On the desktop app, it folds the progress texts written between tool calls into one line, all
// but the newest while Claude works and all of them once the reply's final message arrives
// (`fold.ts`). Every other reply, and every other surface, the terminal included, is left to the app. It adds no command. HUSH_DISABLE=1 turns it off.

/** What the mod says, by language. English is the complete base. */
export const EN = {
  fold: {
    show: n => `Show ${n} ${n === 1 ? 'progress message' : 'progress messages'}`,
    hide: n => `Hide ${n} ${n === 1 ? 'progress message' : 'progress messages'}`,
    failed: n => `${n} failed`,
    warnings: n => `${n} ${n === 1 ? 'warning' : 'warnings'}`,
  } as FoldWords,
}
export const ES: typeof EN = {
  fold: {
    show: n => `Ver ${n} ${n === 1 ? 'mensaje de avance' : 'mensajes de avance'}`,
    hide: n => `Ocultar ${n} ${n === 1 ? 'mensaje de avance' : 'mensajes de avance'}`,
    failed: n => `${n} ${n === 1 ? 'falló' : 'fallaron'}`,
    warnings: n => `${n} ${n === 1 ? 'aviso' : 'avisos'}`,
  },
}

const SPANISH_NAMES = ['en', 'es'].map(d => new Intl.DisplayNames([d], { type: 'language' }).of('es')!.toLowerCase())

/** Whether Claude Code's `language` setting, free text such as "Español", "Spanish" or "es-MX", names Spanish. */
export const isSpanish = (v: unknown): boolean => {
  if (typeof v !== 'string') return false
  const t = v.trim().toLowerCase()
  return /^es(?:$|[-_])/.test(t) || SPANISH_NAMES.some(name => t.startsWith(name))
}

const lang = atom({ plugin: 'hush', key: 'lang' } as const, '' as '' | 'es' | 'en', { shape: 'lang-1' })

async function readLang($: EngineInterface): Promise<'es' | 'en'> {
  try {
    return isSpanish(await $.settings.read({ key: 'language' })) ? 'es' : 'en'
  } catch {
    return 'en'
  }
}

/** The mod's strings for the `language` setting; pure in ui.render, reading the cached session atom. */
async function stringsOf($: EngineInterface): Promise<typeof EN> {
  const cached = await read($, lang)
  const picked = cached !== '' ? cached : await readLang($)
  return picked === 'es' ? ES : EN
}

/** HUSH_DISABLE=1, read as `hooks/lib/gate.js` reads it: the product-wide off switch stops the mod too. */
async function isDisabled($: EngineInterface): Promise<boolean> {
  try {
    return (await $.env.get('HUSH_DISABLE'))?.trim() === '1'
  } catch {
    return false
  }
}

// The final-only view (`fold.ts`). The reply being written: what the conversation stored for it,
// in order. Module variables: a hot reload mid-reply loses that reply's fold, never a fold
// already made, which lives in `$.state` and the store.
const EMPTY: Folds = { folds: [], loose: NO_HEADS }
const folds = atom({ plugin: 'hush', key: 'folds' } as const, EMPTY, { shape: 'folds-4' })
const opened = atom({ plugin: 'hush', key: 'open' } as const, [], { shape: 'open-1' })
// The reply being written, folded all but its newest text; it never reaches the store.
const NO_LIVE: LiveState = { fold: null, old: null }
const live = atom({ plugin: 'hush', key: 'live' } as const, NO_LIVE, { shape: 'live-1' })
const STORE = 'folds-4:'
export const FOLDS_KEPT = 300
// The store is one JSON file of at most 4 MiB in all, shared with every other key the mod keeps:
// eight sessions of at most 256 KiB each, in UTF-8 bytes, fill half of it.
export const SESSIONS_KEPT = 8
export const SESSION_BUDGET = 256 * 1024
let isReplying = false
// A prompt queued during the turn: the texts after it answer two prompts, so none of them folds.
let isMixed = false
// A subagent's words turned loose since the last save.
let hasUnsaved = false
let stored: Stored = { items: [], errors: 0 }
// A turn the harness opened, on a task notification, a scheduled trigger or a hand-back from one
// of this session's subagents, and the part after a re-prompt, continue the reply before it: that reply's last text was a status line, not the answer, so it joins the fold once
// the continuing turn ends. `pending` is the last finished reply and the heads it has not turned
// loose yet. They are held back in `$.state`, so they can still fold, and written loose to the
// store, so a reopened session, which has no `pending`, draws them whole.
type Pending = { stored: Stored; fold: Fold | null; held: string[] }
let pending: Pending | null = null
let isContinued = false
const HARNESS = ['task-notification', 'scheduled-trigger']
// A `peer` row may come from another session, whose message must not fold this session's answer.
// Only a sender seen working as a subagent here counts; a sender not seen, as after a reload,
// leaves the row to the rule for any other turn, which draws the text before it whole.
// The engine frames it as a turn's prompt ("Another Claude session sent a message:"), inside a
// reminder when it lands in a running turn ("... while you were working:"), or bare on the
// queue row before such a prompt; only the first `agent-message` counts, never one quoted below it.
const HANDBACK = /^(?:<system-reminder[^\n]*\n)?(?:[^\n<][^\n]*\n)?<agent-message from="([^"]+)">/
const ownAgents = new Set<string>()
// The person opened this reply: a hand-back delivered before its first row does not continue the last one.
let isAsked = false

function startReply() {
  stored = { items: [], errors: 0 }
  isMixed = false
}

// A damaged set of loose heads could answer "no" for a head it took, so the record is not read.
const isFolds = (v: unknown): v is Folds => {
  const { folds, loose } = (typeof v === 'object' && v !== null ? v : {}) as Partial<Folds>

  return Array.isArray(folds) && typeof loose === 'string' && loose.length === NO_HEADS.length && /^[A-Za-z0-9+/]+$/.test(loose)
}

/** Saves the session's folds, keeping the newest sessions' and dropping any older shape's. */
async function save($: EngineInterface, all: Folds) {
  const key = `${STORE}${await $.session.id()}`
  const others = (await $.store.keys()).filter(k => k.startsWith('folds-') && k !== key)
  const current = others.filter(k => k.startsWith(STORE))

  for (const k of [...others.filter(k => !k.startsWith(STORE)), ...current.slice(0, Math.max(0, current.length - (SESSIONS_KEPT - 1)))]) {
    await $.store.delete(k)
  }

  // Deleted first, so `keys()`, in insertion order, lists sessions oldest written first.
  await $.store.delete(key)
  await $.store.set(key, fitted({ ...all, loose: withHeads(all.loose, pending?.held ?? []) }, SESSION_BUDGET))
  hasUnsaved = false
}

/**
 * The reply stopped: fold what came before its final message, keep it past a reload. A reply cut
 * by a compaction folds nothing: its first rows may no longer be drawn, so all its texts turn loose.
 * A reply the harness continued folds again with the turn that continued it, in one fold.
 */
async function closeReply($: EngineInterface, isCut = false) {
  const canFold = !(isMixed || isCut)
  const before = canFold && isContinued ? pending : null
  const whole: Stored = before === null ? stored : { items: [...before.stored.items, ...stored.items], errors: before.stored.errors + stored.errors }
  // A continuing turn that ends on a tool call makes no fold: the one before it stays.
  const fold = canFold ? (foldOf(whole) ?? before?.fold ?? null) : null
  const old = before?.fold ?? null
  const held = looseOf(whole, fold)
  // The heads that turn loose now: the last reply's, unless this turn continued it, and this
  // reply's own when nothing may continue it.
  const loose = [...(before === null ? (pending?.held ?? []) : []), ...(canFold ? [] : held)]
  const isNew = fold !== null && fold !== old
  pending = canFold ? { stored: whole, fold, held } : null
  isContinued = false
  isAsked = false
  startReply()

  // The reply's fold replaces its live one only after it is written, so no row flickers whole.
  if (!isNew && loose.length === 0 && held.length === 0) {
    await update($, live, () => NO_LIVE)
    return
  }

  const all = await update($, folds, s => {
    const rest = isNew && old !== null ? s.folds.filter(f => !(f.head === old.head && f.final === old.final)) : s.folds
    // A held head an earlier fold also holds turns loose at once: held back, that fold would hide its row.
    const taken = held.filter(head => rest.some(f => f.texts.includes(head)))

    return kept({ folds: [...rest, ...(isNew ? [fold] : [])], loose: withHeads(s.loose, [...loose, ...taken]) }, FOLDS_KEPT)
  })
  await update($, live, () => NO_LIVE)

  if (all.folds.length > 0) {
    // A store that refuses the write leaves this session's folds in `$.state` until it ends.
    await save($, all).catch(() => undefined)
  }
}

/**
 * While Claude works, every text of the reply but the newest folds, so only the newest shows. Like
 * a finished fold, but on what was stored so far: none after a queued prompt, and none that would
 * take a text the last reply still holds back, which a turn it does not continue leaves drawn.
 */
async function showLive($: EngineInterface) {
  const before = isContinued ? pending : null
  const items = [...(before?.stored.items ?? []), ...stored.items]
  const newest = items.findLastIndex(item => item.kind === 'text' && item.head !== '')
  const fold = isMixed || newest < 0 ? null : foldOf({ items: items.slice(0, newest + 1), errors: (before?.stored.errors ?? 0) + stored.errors })
  const isClash = before === null && fold !== null && fold.texts.some(head => pending?.held.includes(head))

  await update($, live, () => ({ fold: isClash ? null : fold, old: before?.fold ?? null }))
}

/** The fold a row belongs to, read while drawing so a new fold or a press draws it again. */
async function foldAt($: EngineInterface, text: string) {
  const all = await read($, folds)
  const { fold, old } = await read($, live)
  // The reply being written stands in for the fold of the reply it continues.
  const view = fold === null ? all : { ...all, folds: [...all.folds.filter(f => !(old !== null && f.head === old.head && f.final === old.final)), fold] }
  const at = placeOf(view, text)

  return at === undefined ? undefined : { ...at, isOpen: (await read($, opened)).includes(at.fold.head) }
}

/**
 * A folded row on the desktop: the first draws the line, the rest draw nothing until it opens.
 * Undefined for a row outside every fold, which the caller leaves to the app.
 */
async function drawFolded(
  $: EngineInterface,
  e: RenderInput<'AssistantMessage', 'desktop'>,
  draw: () => Promise<RenderElement>,
  hide: () => Promise<RenderElement>,
): Promise<RenderElement | undefined> {
  const at = await foldAt($, e.props.text)

  if (at === undefined) {
    return undefined
  }

  const { Box, Button, Text } = $.ui.resolve(e)
  const { fold, place, hidden, isOpen } = at

  if (place === 'member') {
    return isOpen ? draw() : hide()
  }

  const label = labelOf(fold, hidden, (await stringsOf($)).fold, isOpen)
  const toggle = () => void update($, opened, list => (list.includes(fold.head) ? list.filter(h => h !== fold.head) : [...list, fold.head]))
  const line = (
    // The desktop draws its own button and ignores a nested `Text`'s props, so the Button dims
    // and the marks sit beside it, where their colour shows.
    <Box key={`fold-${fold.head}`} flexDirection="row" flexWrap="wrap">
      <Button key={`toggle-${fold.head}`} plain dimColor onPress={toggle}>{`${isOpen ? '▾' : '▸'} ${label.text}`}</Button>
      {label.errors === undefined ? null : <Text color="error">{` · ${label.errors}`}</Text>}
      {label.warnings === undefined ? null : <Text color="warning">{` · ${label.warnings}`}</Text>}
    </Box>
  )

  return isOpen ? (
    <Box flexDirection="column">
      {line}
      {await draw()}
    </Box>
  ) : (
    line
  )
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    if (await isDisabled($)) return next(e)

    // Each session sees its own folds: the saved ones, or none, never another session's.
    const saved = await $.store.get(`${STORE}${await $.session.id()}`)
    await update($, folds, () => (isFolds(saved) ? saved : EMPTY))
    await update($, opened, () => [])
    await update($, live, () => NO_LIVE)
    const picked = await readLang($)
    await update($, lang, () => picked)
    pending = null
    isContinued = false
    isAsked = false
    ownAgents.clear()

    return next(e)
  })

  on('classic.ConfigChange', async ($, e, next) => {
    const picked = await readLang($)
    await update($, lang, () => picked)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined && !(await isDisabled($))) {
      isReplying = true
      startReply()
    }

    return next(e)
  })

  // What the reply stored, and what ends it: a re-prompt (a Stop hook's, `/goal`'s), a prompt the
  // person queued while Claude worked, or a compaction.
  on('session.append', async ($, e, next) => {
    const row = await next(e)
    const blocks = Array.isArray(e.message.content) ? e.message.content : []

    // A subagent's texts are never a reply's, but the app may draw them: their words turn loose,
    // so a main fold never hides one. Nothing is gathered for the subagent.
    if (e.agentId !== undefined) {
      ownAgents.add(e.agentId)
      const heads = e.message.type === 'assistant' ? blocks.flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [headOf(block.text)] : [])) : []

      if (heads.length > 0 && !(await isDisabled($))) {
        const { loose } = await read($, folds)

        if (!heads.every(head => hasHead(loose, head))) {
          await update($, folds, s => ({ ...s, loose: withHeads(s.loose, heads) }))
          hasUnsaved = true
        }
      }

      return row
    }

    const text = blocks.map(block => (block.type === 'text' && typeof block.text === 'string' ? block.text : '')).join('')
    const kind = (e.origin as { kind?: string }).kind ?? ''
    // A hand-back reaches the turn as a `peer` user row, as a `peer` queued command while the turn
    // runs, or as an `engine` queue row first; a notification's queue row is `engine` too.
    const isHandback = e.message.type !== 'assistant' && (kind === 'peer' || kind === 'engine') && ownAgents.has(HANDBACK.exec(text)?.[1] ?? '')
    const isOwn = HARNESS.includes(kind) || isHandback || (kind === 'engine' && text.includes('<task-notification>'))

    // The row that opens a turn says who opened it, whichever side of `turn.start` it arrives on.
    if ((e.door === 'prompt' || e.door === 'queue' || isHandback) && stored.items.length === 0) {
      isAsked ||= !isOwn
      isContinued = isOwn && !isAsked
    }

    // `isReplying` stays false under HUSH_DISABLE=1, so nothing is gathered.
    if (isReplying) {
      // A task notification delivered into the running turn is filed as a queued command, under
      // the engine's origin; only its text tells it from the person's queued prompt. Each delivery
      // is followed by an `engine` queue row with its bare text, which is no prompt either.
      const isHarness = isOwn || text.includes('<task-notification>')
      const isPrompt = !isOwn && (e.door === 'prompt' || e.door === 'queue' || (e.message.type === 'attachment' && e.message.name === 'queued_command' && !isHarness))

      // The prompt that starts the turn arrives before anything is gathered and ends nothing.
      if (isPrompt && stored.items.length > 0) {
        await closeReply($)
        isMixed = true
      }

      // The app may stop drawing the rows before a compaction: what came before it folds nothing.
      // A prompt queued before it still mixes two answers in what follows.
      if (e.door === 'compaction') {
        const wasMixed = isMixed
        await closeReply($, true)
        isMixed = wasMixed
      }

      for (const block of blocks) {
        if (e.message.type === 'assistant' && block.type === 'text' && typeof block.text === 'string') stored.items.push(textOf(block.text))
        if (e.message.type === 'assistant' && block.type === 'tool_use') stored.items.push({ kind: 'tool' })
        if (block.type === 'tool_result' && block.is_error === true) stored.errors++
      }

      if (e.message.type === 'assistant' && blocks.some(block => block.type === 'text')) {
        await showLive($)
      }

      // A re-prompt sends Claude back to the same work: what came before it was a status line.
      if (e.message.type === 'user' && e.message.isMeta === true && isReprompt(text)) {
        await closeReply($)
        isContinued = true
      }
    }

    return row
  }).catch(($, e, next) => next(e))

  // The main loop's turn ended: fold what came before its final message. A subagent's turn is not one.
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)

    if (e.agentId !== undefined) {
      // A subagent may end after the reply's last save: keep its words loose past a reopen.
      const all = await read($, folds)

      if (hasUnsaved && all.folds.length > 0) await save($, all).catch(() => undefined)

      return done
    }

    // Gathering stops either way, so a reply switched off mid-turn leaves no later turn gathering.
    isReplying = false

    if (await isDisabled($)) {
      startReply()
      await update($, live, () => NO_LIVE)
    } else {
      await closeReply($)
    }

    return done
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || (await isDisabled($))) return next(e)

    // A hidden text goes to the app empty, so it may drop the row and its gap, not just its words.
    const folded = await drawFolded($, e, () => next(e), () => next({ ...e, props: { ...e.props, text: '' } }))

    return folded ?? next(e)
  })
}
