import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import { NO_HEADS, endTurn, fitted, foldsOf, gather, hasHead, headOf, joined, kept, labelOf, newExchange, placeOf, withHeads } from './fold'
import type { Folds, FoldWords } from './fold'
import type { ViewState } from '../types'

// Hush's mod, optional: the command hooks in hooks.json are the product and never depend on it.
// On the desktop app, it folds every text Claude writes that is not a Hush message into one line,
// all but the newest while Claude works (`fold.ts`). A Hush message, and every other surface, the
// terminal included, is left to the app. It adds no command. HUSH_DISABLE=1 turns it off.

/** What the mod says, by language. English is the complete base. */
export const EN = {
  fold: {
    show: n => `Show ${n} ${n === 1 ? 'progress message' : 'progress messages'}`,
    hide: n => `Hide ${n} ${n === 1 ? 'progress message' : 'progress messages'}`,
    failed: n => `${n} tool ${n === 1 ? 'error' : 'errors'}`,
  } as FoldWords,
}
export const ES: typeof EN = {
  fold: {
    show: n => `Ver ${n} ${n === 1 ? 'mensaje de avance' : 'mensajes de avance'}`,
    hide: n => `Ocultar ${n} ${n === 1 ? 'mensaje de avance' : 'mensajes de avance'}`,
    failed: n => `${n} ${n === 1 ? 'error de herramienta' : 'errores de herramientas'}`,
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

/** A `claude -p` or Agent SDK run. Any other or unknown entrypoint may be drawn on the desktop. */
async function isHeadless($: EngineInterface): Promise<boolean> {
  try {
    return /^sdk-(?:cli|ts|py)$/.test((await $.env.get('CLAUDE_CODE_ENTRYPOINT'))?.trim() ?? '')
  } catch {
    return false
  }
}

// The final-only view (`fold.ts`).
const EMPTY: Folds = { folds: [], loose: NO_HEADS }
const NOTHING: ViewState = { past: EMPTY, now: { folds: [], shown: [] } }
const view = atom({ plugin: 'hush', key: 'view' } as const, NOTHING, { shape: 'view-1' })
const opened = atom({ plugin: 'hush', key: 'open' } as const, [], { shape: 'open-2' })
const STORE = 'folds-5:'
export const FOLDS_KEPT = 300
// The store is one JSON file of at most 4 MiB in all, shared with every other key the mod keeps:
// 32 sessions of at most 64 KiB each, in UTF-8 bytes, fill half of it. `NO_HEADS` alone takes half
// of a session's share.
export const SESSIONS_KEPT = 32
export const SESSION_BUDGET = 64 * 1024
let isReplying = false
// A subagent's words turned loose since the last save.
let hasUnsaved = false
// The current exchange. A module variable: a reload or a reopened session starts a new one, and
// leaves the one before it as the store last had it, its last text drawn if it was.
let exchange = newExchange()

// A damaged set of loose heads could answer "no" for a head it took, so the record is not read.
const isFolds = (v: unknown): v is Folds => {
  const { folds, loose } = (typeof v === 'object' && v !== null ? v : {}) as Partial<Folds>

  return Array.isArray(folds) && typeof loose === 'string' && loose.length === NO_HEADS.length && /^[A-Za-z0-9+/]+$/.test(loose)
}

/** Saves the session's folds, the current exchange's too, keeping the newest sessions' and dropping any older shape's. */
async function save($: EngineInterface, { past, now }: ViewState) {
  // Nothing draws a headless run, and a batch of them would push out the sessions the person reopens.
  if (await isHeadless($)) return

  const key = `${STORE}${await $.session.id()}`
  const others = (await $.store.keys()).filter(k => k.startsWith('folds-') && k !== key)
  const current = others.filter(k => k.startsWith(STORE))

  for (const k of [...others.filter(k => !k.startsWith(STORE)), ...current.slice(0, Math.max(0, current.length - (SESSIONS_KEPT - 1)))]) {
    await $.store.delete(k)
  }

  // Deleted first, so `keys()`, in insertion order, lists sessions oldest written first.
  await $.store.delete(key)
  await $.store.set(key, fitted(kept(joined(past, now), FOLDS_KEPT), SESSION_BUDGET))
  hasUnsaved = false
}

/** Draws the current exchange's folds; `isNew` first files the one before it with the finished ones. */
const show = ($: EngineInterface, isNew = false) => update($, view, ({ past, now }) => ({ past: isNew ? kept(joined(past, now), FOLDS_KEPT) : past, now: foldsOf(exchange, isReplying) }))

/** The fold a row belongs to, read while drawing so a new fold or a press draws it again. */
async function foldAt($: EngineInterface, text: string) {
  const { past, now } = await read($, view)
  const at = placeOf({ ...past, folds: [...past.folds, ...now.folds] }, text, now.shown)

  if (at === undefined) return undefined

  const open = await read($, opened)
  return { ...at, isOpen: at.lines.some(line => open.includes(line)) }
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
  const id = headOf(e.props.text)

  if (place === 'member') {
    return isOpen ? draw() : hide()
  }

  const label = labelOf(fold, hidden, (await stringsOf($)).fold, isOpen)
  const toggle = () => void update($, opened, list => (list.includes(id) ? list.filter(h => h !== id) : [...list, id]))
  const line = (
    // The desktop draws its own button and ignores a nested `Text`'s props, so the Button dims
    // and the error count sits beside it, where its colour shows.
    <Box key={`fold-${id}`} flexDirection="row" flexWrap="wrap">
      <Button key={`toggle-${id}`}plain dimColor onPress={toggle}>{`${isOpen ? '▾' : '▸'} ${label.text}`}</Button>
      {label.errors === undefined ? null : <Text color="error">{` · ${label.errors}`}</Text>}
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
    await update($, view, () => ({ ...NOTHING, past: isFolds(saved) ? saved : EMPTY }))
    await update($, opened, () => [])
    const picked = await readLang($)
    await update($, lang, () => picked)
    exchange = newExchange()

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
    }

    return next(e)
  })

  // What the conversation stored. The row that opens a turn may arrive on either side of `turn.start`.
  on('session.append', async ($, e, next) => {
    const row = await next(e)

    if (await isDisabled($)) return row

    const blocks = Array.isArray(e.message.content) ? e.message.content : []

    // A subagent's texts are never a reply's, but the app may draw them: their words turn loose,
    // so a main fold never hides one. Nothing is gathered for the subagent.
    if (e.agentId !== undefined) {
      const heads = e.message.type === 'assistant' ? blocks.flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [headOf(block.text)] : [])) : []
      const { loose } = (await read($, view)).past

      if (!heads.every(head => hasHead(loose, head))) {
        await update($, view, s => ({ ...s, past: { ...s.past, loose: withHeads(s.past.loose, heads) } }))
        hasUnsaved = true
      }

      return row
    }

    const { type, name, isMeta } = e.message as { type: string; name?: string; isMeta?: boolean }
    const from = (e.origin as { kind?: string }).kind ?? ''
    const { items } = exchange
    const after = gather(exchange, { type, name, isMeta, door: e.door, from, blocks })
    exchange = after.exchange

    if (after.isNew || exchange.items !== items) await show($, after.isNew)

    return row
  }).catch(($, e, next) => next(e))

  // The main loop's turn ended, and with it the newest text's turn to stay drawn, unless it may be
  // the answer. A subagent's turn is not one.
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)

    if (e.agentId === undefined) {
      isReplying = false

      if (await isDisabled($)) {
        exchange = newExchange()
        await update($, view, s => ({ ...s, now: NOTHING.now }))
        return done
      }

      exchange = endTurn(exchange)
      hasUnsaved = true
      await show($)
    }

    // A subagent may end after the reply's last save: its words stay loose past a reopen. A store
    // that refuses the write leaves this session's folds in `$.state` until it ends.
    const all = await read($, view)
    if (hasUnsaved && all.past.folds.length + all.now.folds.length > 0) await save($, all).catch(() => undefined)

    return done
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || (await isDisabled($))) return next(e)

    // A hidden text goes to the app empty, so it may drop the row and its gap, not just its words.
    const folded = await drawFolded($, e, () => next(e), () => next({ ...e, props: { ...e.props, text: '' } }))

    return folded ?? next(e)
  })
}
