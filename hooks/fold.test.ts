import { expect, test } from 'claude-code/testing'

import { NO_HEADS, endTurn, fitted, foldsOf, gather, hasHead, isHushMessage, joined, kept, labelOf, newExchange, placeOf, withHeads } from './fold'
import type { Exchange, Fold, Folds, Row } from './fold'
import { EN, ES } from './register'

const says = (text: string): Row => ({ type: 'assistant', door: 'response', from: 'model', blocks: [{ type: 'text', text }] })
const FAILS: Row = { type: 'user', door: 'tool-result', from: 'tool', blocks: [{ type: 'tool_result', is_error: true }] }
const asks: Row = { type: 'user', door: 'prompt', from: 'composer', blocks: [{ type: 'text', text: 'Go.' }] }
const queues: Row = { type: 'attachment', name: 'queued_command', door: 'delivery', from: 'composer', blocks: [{ type: 'text', text: 'And this?' }] }
const compacts: Row = { type: 'system', door: 'compaction', from: 'engine', blocks: [] }
const HUSH = '**All tests pass.**\n\n---\n\nThe check compared text.\n\n---\n\n**Next:** open the file.'

const run = (rows: (Row | string)[], from = newExchange()) => rows.reduce<Exchange>((exchange, row) => gather(exchange, typeof row === 'string' ? says(row) : row).exchange, from)
const textsOf = (exchange: Exchange, isWorking = false) => foldsOf(exchange, isWorking).folds.map(fold => fold.texts)
const fold = (texts: string[], errors = 0): Fold => ({ texts, errors })

// Every value of every `/hush:config` setting keeps a bold result as its own block.
test('shape: a Hush message is told whatever the message settings', () => {
  for (const text of [
    HUSH,
    '**All tests pass.**',
    '**All tests pass.**\n\nThe check compared text.\n\nNext: open the file.',
    '**Two of three pass.** \n\n**Next:** open the file.\n\n---\n\nThe body.',
    '✅ **All tests pass.**\n\n💡 The check compared text.\n\n👉 **Next:** open the file.',
    '⚠️ **Blocked.**\n\nWhy.',
    '**`auth.js` is fixed. See [the page](https://example.com).**\r\n\r\nThe check compared text.',
    '**Result**.\n\n**Cause**\nThe check compared text.\n\n**Next step**\nOpen the file.',
    '\n**Listo.**\n\nCuerpo.',
  ]) expect(isHushMessage(text)).toBe(true)
})

// Seen in real sessions: a message that lost its result line but still asked the person to act.
test('shape: a message that only kept its “Next:” line is a Hush message, in any language', () => {
  for (const next of ['**Siguiente paso:** avísame.', '**Next**: open it.', '**次のステップ：** 開く。', '👉 **Next:** open it.']) {
    expect(isHushMessage(`La revisión pasó.\n\n${next}`)).toBe(true)
  }
})

test('shape: progress is not, with a bold title over its text, a bold lead, a list or a rule', () => {
  for (const text of [
    'Checking the tests.',
    '**Fix the cache key**\nThis session changes one line.',
    '**Note:** the suite still runs.',
    '**Two** files are left.',
    'Reading:\n\n- **Cause:** text.\n- **Fix:** a number.',
    'Before.\n\n---\n\nAfter.',
    'It ends on a lead.\n\n**Cause:** text.\n\nMore.',
  ]) expect(isHushMessage(text)).toBe(false)
})

test('fold: everything but the Hush messages folds, on both sides of each', () => {
  const exchange = run([asks, 'One.', FAILS, 'Two.', HUSH, 'A note.', '**Second.**\n\nBody.', 'After.'])

  expect(foldsOf(exchange, false)).toEqual({ folds: [fold(['One.', 'Two.'], 1), fold(['A note.']), fold(['After.'])], shown: [] })
  expect(foldsOf(exchange, true)).toEqual({ folds: [fold(['One.', 'Two.'], 1), fold(['A note.'])], shown: ['After.'] })
})

test('fold: an exchange with no Hush message keeps its last text', () => {
  expect(foldsOf(run([asks, 'One.', 'Two.', 'The answer.']), false)).toEqual({ folds: [fold(['One.', 'Two.'])], shown: ['The answer.'] })
  expect(foldsOf(run([asks, 'The answer.']), false)).toEqual({ folds: [], shown: ['The answer.'] })
})

test('fold: a prompt queued into the turn keeps what may answer it, until a Hush message comes', () => {
  const plain = run([asks, 'One.', 'First answer.', queues, 'Second answer.', 'Third.'])

  expect(foldsOf(plain, false)).toEqual({ folds: [fold(['One.'])], shown: ['First answer.', 'Second answer.', 'Third.'] })
  expect(textsOf(run([HUSH], plain))).toEqual([['One.', 'First answer.'], ['Second answer.', 'Third.']])
})

test('fold: while Claude works with the voice on, a queued prompt leaves only the newest text drawn', () => {
  const voiced = run([asks, 'One.', queues, 'Two.', 'Three.'], endTurn(run([asks, HUSH])))

  expect(voiced.wasVoiced).toBe(true)
  expect(foldsOf(voiced, true)).toEqual({ folds: [fold(['One.']), fold(['Two.'])], shown: ['Three.'] })
  expect(foldsOf(voiced, false).shown).toEqual(['One.', 'Two.', 'Three.'])
})

test('fold: a compaction splits a fold, so the rows the app may drop never hold the line of later ones', () => {
  expect(textsOf(run([asks, 'One.', 'Two.', compacts, 'Three.', HUSH]))).toEqual([['One.', 'Two.'], ['Three.']])
})

test("fold: a Stop hook's note keeps a plain text before it, unless a re-prompt or Hush message arrives", () => {
  const note: Row = { type: 'attachment', name: 'hook_additional_context', door: 'hook-context', from: 'hook', blocks: [{ type: 'text', text: '<system-reminder>\nStop hook additional context: 12 lines added.\n</system-reminder>' }] }
  const reprompt: Row = { type: 'user', door: 'note', from: 'engine', isMeta: true, blocks: [{ type: 'text', text: 'Stop hook feedback:\nnot yet' }] }

  const plain = run([asks, 'One.', 'Plain answer.', note, 'Checking.', 'Noted.'])
  expect(foldsOf(plain, false)).toEqual({ folds: [fold(['One.']), fold(['Checking.'])], shown: ['Plain answer.', 'Noted.'] })
  // Once a Hush message arrives, every non-Hush text joins the single fold before it.
  expect(foldsOf(run([HUSH], plain), false)).toEqual({ folds: [fold(['One.', 'Plain answer.', 'Checking.', 'Noted.'])], shown: [] })

  // A re-prompt in either order cancels the stop-note boundary.
  expect(foldsOf(run([asks, 'One.', 'First.', note, reprompt, 'Second.']), false)).toEqual({ folds: [fold(['One.', 'First.'])], shown: ['Second.'] })
  expect(foldsOf(run([asks, 'One.', 'First.', reprompt, note, 'Second.']), false)).toEqual({ folds: [fold(['One.', 'First.'])], shown: ['Second.'] })
})

test('exchange: only a turn the person opens starts a new one', () => {
  const before = endTurn(run([asks, 'One.', HUSH]))
  const opens = (row: Row) => gather(run([row], before), says('More.')).isNew
  const from = (sender: string, more: Partial<Row> = {}): Row => ({ type: 'user', door: 'prompt', from: sender, isMeta: true, blocks: [{ type: 'text', text: 'x' }], ...more })

  for (const row of [asks, from('bridge', { isMeta: false }), from('unclassified', { door: 'command', isMeta: false })]) expect(opens(row)).toBe(true)
  for (const row of [
    from('task-notification'),
    from('scheduled-trigger'),
    from('peer'),
    from('peer', { door: 'delivery' }),
    from('coordinator'),
    from('plugin'),
    from('unclassified'),
    from('engine', { door: 'note', blocks: [{ type: 'text', text: 'Stop hook feedback:\nnot yet' }] }),
  ]) expect(opens(row)).toBe(false)

  // A row beside the person's prompt does not continue the exchange before it, whichever comes first.
  expect(gather(run([asks, from('peer')], before), says('More.')).isNew).toBe(true)
  expect(gather(run([from('task-notification'), asks], before), says('More.')).isNew).toBe(true)
})

test('label: the line speaks the catalog it is given, whatever language the hidden texts use', () => {
  const texts = ['Now I check the store.', 'That is it.']

  expect(labelOf(fold(texts, 2), texts, ES.fold)).toEqual({ text: 'Ver 2 mensajes de avance', errors: '2 errores de herramientas' })
  expect(labelOf(fold(texts, 2), texts, ES.fold, true).text).toBe('Ocultar 2 mensajes de avance')
  expect(labelOf(fold(texts, 1), texts, ES.fold)).toEqual({ text: 'Ver 2 mensajes de avance', errors: '1 error de herramienta' })
  expect(labelOf(fold(texts), texts, EN.fold).text).toBe('Show 2 progress messages')
  expect(labelOf(fold(['One.'], 1), ['One.'], EN.fold)).toEqual({ text: 'Show 1 progress message', errors: '1 tool error' })
  expect(labelOf(fold(texts, 2), texts, EN.fold).errors).toBe('2 tool errors')
  expect(labelOf(fold(['One.']), ['One.'], EN.fold, true).text).toBe('Hide 1 progress message')
})

// The owner removed the warnings on 2026-12-01: a word like "failed" in a progress text read as
// a failure of the work. Only a tool result that came back as an error counts.
test('label: a folded text naming a failure adds no mark; a failed tool result does', () => {
  const said = foldsOf(run([asks, 'The server failed with a 500.', 'Retrying.', HUSH]), false).folds[0]!
  const ran = foldsOf(run([asks, 'Running.', FAILS, 'Retrying.', HUSH]), false).folds[0]!

  expect(labelOf(said, said.texts, EN.fold)).toEqual({ text: 'Show 2 progress messages' })
  expect(labelOf(ran, ran.texts, EN.fold)).toEqual({ text: 'Show 2 progress messages', errors: '1 tool error' })
})

const all = (folds: Fold[], ...loose: string[]): Folds => ({ folds, loose: withHeads(NO_HEADS, loose) })

test('place: the first text draws the line, the others hide, and a loose or shown one stays whole', () => {
  const a = fold(['Found it.', 'Then this.'])

  expect(placeOf(all([a]), 'Found  it.')).toEqual({ fold: a, place: 'head', hidden: a.texts, lines: ['Found it.'] })
  expect(placeOf(all([a]), 'Then this.')?.place).toBe('member')
  expect(placeOf(all([a]), 'Elsewhere.')).toBeUndefined()
  expect(placeOf(all([a], 'Then this.'), 'Then this.')).toBeUndefined()
  expect(placeOf(all([a]), 'Then this.', ['Then this.'])).toBeUndefined()
  expect(placeOf(all([a], 'Then this.'), 'Found it.')?.hidden).toEqual(['Found it.'])
  // With its first text loose, the next one draws the line.
  expect(placeOf(all([a], 'Found it.'), 'Then this.')).toEqual({ fold: a, place: 'head', hidden: ['Then this.'], lines: ['Then this.'] })
})

test('place: a Hush message is never hidden, even by a fold that holds its first words', () => {
  expect(placeOf(all([fold(['**Done.**', 'Then this.'])]), '**Done.**')).toBeUndefined()
})

test('place: a text written twice hides under each fold that holds it, and never draws a line', () => {
  const twice = fold(['Checking.', 'Look.', 'Checking.'])
  const other = fold(['Checking.', 'Read.'])

  expect(placeOf(all([twice, other]), 'Checking.')).toEqual({ fold: twice, place: 'member', hidden: twice.texts, lines: ['Look.', 'Read.'] })
  expect(placeOf(all([twice, other]), 'Look.')?.place).toBe('head')
  // One of its folds has no text to draw a line, so nothing may hide it.
  expect(placeOf(all([twice, fold(['Checking.'])]), 'Checking.')).toBeUndefined()
  expect(placeOf(all([twice, fold(['Checking.'])]), 'Look.')?.hidden).toEqual(['Look.'])
})

test('loose: a fixed size whatever it takes, and never forgets a head it took', () => {
  const heads = Array.from({ length: 20000 }, (_, i) => `Progress text number ${i}.`)
  const loose = withHeads(NO_HEADS, heads)

  expect(loose.length).toBe(NO_HEADS.length)
  expect(heads.every(head => hasHead(loose, head))).toBe(true)
  expect(hasHead(NO_HEADS, heads[0]!)).toBe(false)
  expect(withHeads(loose, [heads[5]!])).toBe(loose)
  // A head it never took may read as loose, which only draws that row whole.
  const strangers = Array.from({ length: 1000 }, (_, i) => `Never written ${i}.`).filter(head => hasHead(loose, head)).length
  expect(strangers).toBeLessThan(50)
})

test('joined: the current exchange’s folds come last, and what it shows turns loose', () => {
  const both = joined(all([fold(['One.'])]), { folds: [fold(['Two.'])], shown: ['Three.'] })

  expect(both.folds.map(f => f.texts)).toEqual([['One.'], ['Two.']])
  expect(hasHead(both.loose, 'Three.')).toBe(true)
})

test('kept: the dropped folds’ texts turn loose, so a text they shared with a kept fold stays whole', () => {
  const two = kept(all([fold(['Step 1.', 'Shared.']), fold(['Step 2.', 'Shared.'])]), 1)

  expect(two.folds.map(f => f.texts[0])).toEqual(['Step 2.'])
  expect(placeOf(two, 'Shared.')).toBeUndefined()
  expect(placeOf(two, 'Step 1.')).toBeUndefined()
  expect(placeOf(two, 'Step 2.')?.place).toBe('head')
})

test('fitted: the record fits its budget by dropping its oldest folds, whose texts turn loose', () => {
  const three = all([fold(['Step 1.']), fold(['Step 2.']), fold(['Step 3.'])])
  const size = new TextEncoder().encode(JSON.stringify(three)).length

  expect(fitted(three, size)).toEqual(three)
  const fit = fitted(three, size - 1)
  expect(fit.folds.map(f => f.texts[0])).toEqual(['Step 2.', 'Step 3.'])
  expect(hasHead(fit.loose, 'Step 1.')).toBe(true)
  expect(fitted(three, 10).folds).toEqual([])
})

test('fitted: the budget counts bytes, so text outside ASCII cannot pass it', () => {
  const two = all([fold(['進捗 1 を確認します。']), fold(['進捗 2 を確認します。'])])
  const json = JSON.stringify(two)

  expect(fitted(two, json.length).folds.length).toBeLessThan(2)
  expect(fitted(two, new TextEncoder().encode(json).length).folds.length).toBe(2)
})
