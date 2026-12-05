import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'

import { NO_HEADS, withHeads } from './fold'
import { FOLDS_KEPT, SESSIONS_KEPT } from './register'

// Whole replies through the mod: turn.start, the rows the session stores, turn.complete, then a
// row drawn on the desktop. Each beneath hook stands for the engine: its store, its own row.

type Row = { type: 'user' | 'assistant' | 'attachment'; content: unknown[]; door?: string; name?: string; isMeta?: true; agentId?: string; origin?: string }

// The row that opens a turn: the person's prompt, or the harness's own.
const asks = (text = 'Fix it.'): Row => ({ type: 'user', door: 'prompt', origin: 'composer', content: [{ type: 'text', text }] })
const notifies = (origin = 'task-notification'): Row => ({ type: 'user', door: 'prompt', origin, isMeta: true, content: [{ type: 'text', text: '<task-notification>' }] })
// A peer's message, framed as the engine stored the hand-backs of a real session.
const handsBack = (from: string, door = 'delivery'): Row => ({ type: 'user', door, origin: 'peer', isMeta: true, content: [{ type: 'text', text: `Another Claude session sent a message:\n<agent-message from="${from}">\n[Subagent hand-back] The report.\n</agent-message>` }] })

const say = (text: string, agentId?: string): Row => ({ type: 'assistant', content: [{ type: 'text', text }], agentId })
const call = (id: string, agentId?: string): Row => ({ type: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input: {} }], agentId })
const result = (id: string, isError = false): Row => ({ type: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok', is_error: isError }] })
const work = (id: string) => [call(id), result(id)]

// A fold and a session record in the stored shape.
const KEY = 'folds-5:'
const savedFold = (head: string, more: string[] = []) => ({ texts: [head, ...more], errors: 0 })
const savedFolds = (folds: ReturnType<typeof savedFold>[]) => ({ folds, loose: withHeads(NO_HEADS, ['Kept.']) })

const kit = ($: Engine, on: On, saved: Record<string, unknown> = {}) => {
  const store = new Map(Object.entries(saved))
  const env = { session: 's1', disable: undefined as string | undefined, entrypoint: 'claude-desktop' as string | undefined }
  let n = 0

  on('session.id', () => ({ value: env.session }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    store.delete(e.key)
    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('env.get', (_, e) => ({ value: e.name === 'HUSH_DISABLE' ? env.disable : e.name === 'CLAUDE_CODE_ENTRYPOINT' ? env.entrypoint : undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.append', (_, e, next) => next(e))
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => $.ui.resolve(e).Text({ children: `engine: ${e.props.text}` }))

  return {
    store,
    env,
    start: () => $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' } as never),
    async turn(rows: Row[], mid?: () => unknown) {
      const turnId = `t${++n}`
      await $.turn.start({ turnId } as never)
      for (const { agentId, door, origin, ...message } of rows) {
        const role = message.type === 'attachment' ? undefined : message.type
        await $.session.append({ message: { ...message, role }, door: door ?? (message.type === 'assistant' ? 'response' : 'tool-result'), uuid: `u${n}-${Math.random()}`, origin: origin === undefined ? { kind: 'model', model: 'm' } : { kind: origin }, agentId } as never)
      }
      await mid?.()
      await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId, reason: 'answer' })
    },
    /** Everything a text row draws, as JSON. */
    async whole(text: string) {
      const ui = await $.ui.mount({ plugin: 'hush', component: 'AssistantMessage', surface: 'desktop', props: { text, isFirstOfReply: false } } as never)
      const all = JSON.stringify((await ui.find({ type: 'Box' })) ?? null)
      await ui.unmount()
      return all
    },
    /** What a text row draws: the fold's line, the row hidden, or the row whole. */
    async draw(text: string) {
      const ui = await $.ui.mount({ plugin: 'hush', component: 'AssistantMessage', surface: 'desktop', props: { text, isFirstOfReply: false } } as never)
      const all = JSON.stringify((await ui.find({ type: 'Box' })) ?? null)
      const engine = (await ui.find({ type: 'Text', text: /^engine/ }))?.text
      await ui.unmount()
      const line = /(Show|Hide) \d+ progress messages?/.exec(all)?.[0]
      return line ?? (engine === 'engine: ' ? 'hidden' : engine === `engine: ${text}` ? 'whole' : `? ${all} ${engine}`)
    },
  }
}

// A head written again in a later reply must not strand the earlier fold.
test('a progress text repeated in a later reply never leaves an earlier text hidden with no line', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Checking the tests.'), ...work('a'), say('Fixing it.'), ...work('b'), say('**Final A**')])
  await k.turn([say('Let me look.'), ...work('c'), say('Checking the tests.'), ...work('d'), say('**Final B**')])

  // The repeated text draws no line; the next one of its first fold does. It hides under both.
  expect(await k.draw('Fixing it.')).toBe('Show 2 progress messages')
  expect(await k.draw('Checking the tests.')).toBe('hidden')
  expect(await k.draw('Let me look.')).toBe('Show 2 progress messages')
  expect(await k.draw('**Final B**')).toBe('whole')
})

// The owner's goal, 2026-12-01: in a long exchange, only the person's messages and Hush's stay.
test('whatever comes before or after a Hush message, only Hush messages stay drawn', async ($, on) => {
  const k = kit($, on)
  const hush = (what: string) => `**${what}**\n\n---\n\nWhy it holds.\n\n---\n\n**Next:** open it.`
  const note: Row = { type: 'attachment', name: 'hook_additional_context', door: 'hook-context', origin: 'hook', content: [{ type: 'text', text: '<system-reminder>\nStop hook additional context: 12 lines changed\n</system-reminder>' }] }
  const reprompt: Row = { type: 'user', isMeta: true, door: 'note', origin: 'engine', content: [{ type: 'text', text: 'Stop hook feedback:\n[goal]: not yet' }] }
  await k.turn([asks(), say('Looking.'), ...work('a'), say(hush('Batch one is in.')), note, say('Noted, nothing to change.'), reprompt, say('Going on.'), ...work('b'), say(hush('Batch two is in.'))])
  await k.turn([notifies(), say('The run ended.'), ...work('c')])
  await k.turn([handsBack('stranger', 'prompt'), say('Reading its message.'), ...work('d'), say(hush('Batch three is in.'))])
  await k.turn([notifies('scheduled-trigger'), say('Still waiting.')])

  for (const what of ['Batch one is in.', 'Batch two is in.', 'Batch three is in.']) expect(await k.draw(hush(what))).toBe('whole')
  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
  expect(await k.draw('Noted, nothing to change.')).toBe('Show 2 progress messages')
  expect(await k.draw('Going on.')).toBe('hidden')
  expect(await k.draw('The run ended.')).toBe('Show 2 progress messages')
  expect(await k.draw('Reading its message.')).toBe('hidden')
  expect(await k.draw('Still waiting.')).toBe('Show 1 progress message')
})

test('while Claude works after a Hush message, only the newest text shows beside it', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('**Batch one is in.**')])
  await k.turn([notifies(), say('The run ended.'), ...work('b'), say('Reading the log.'), ...work('c')], async () => {
    expect(await k.draw('**Batch one is in.**')).toBe('whole')
    expect(await k.draw('The run ended.')).toBe('Show 1 progress message')
    expect(await k.draw('Reading the log.')).toBe('whole')
  })

  expect(await k.draw('The run ended.')).toBe('Show 2 progress messages')
  expect(await k.draw('Reading the log.')).toBe('hidden')
})

// The same result line written before and after a tool call.
test('a final message written twice in one reply is never hidden', async ($, on) => {
  const k = kit($, on)
  const result = 'All 212 tests pass and the release notes are updated.'
  await k.turn([say('Reading.'), ...work('a'), say(result), ...work('w'), say(result)])

  expect(await k.draw(result)).toBe('whole')
  expect(await k.draw('Reading.')).toBe('Show 1 progress message')
})

// A later reply with no fold of its own.
test('a later text equal to an older progress text is drawn whole, and only that text', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Looking.'), ...work('a'), say('Checking the tests.'), ...work('b'), say('Final A.')])
  await k.turn([say('Checking the tests.')])
  await k.turn([say('Starting over.'), ...work('c')])

  expect(await k.draw('Checking the tests.')).toBe('whole')
  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
  expect(await k.draw('Starting over.')).toBe('whole')
})

test('a fold whose first text is kept elsewhere draws its line on the next one', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Looking.'), ...work('a'), say('Then this.'), ...work('b'), say('Final A.')])
  await k.turn([say('Looking.'), ...work('c')])

  expect(await k.draw('Looking.')).toBe('whole')
  expect(await k.draw('Then this.')).toBe('Show 1 progress message')
})

// A prompt queued while Claude works is answered inside the same turn.
test('a prompt queued mid-turn keeps the answer to the first prompt out of the fold', async ($, on) => {
  const k = kit($, on)
  const queued: Row = { type: 'attachment', name: 'queued_command', door: 'attachment', content: [{ type: 'text', text: 'And the docs?' }] }
  await k.turn([call('a'), result('a'), queued, say('The answer is 42.'), ...work('b'), say('Docs updated.')])
  await k.turn([call('c'), result('c'), { type: 'user', door: 'queue', content: [{ type: 'text', text: 'One more.' }] }, say('Second answer.'), ...work('d'), say('Done too.')])

  expect(await k.draw('The answer is 42.')).toBe('whole')
  expect(await k.draw('Second answer.')).toBe('whole')
})

// A background task that finishes mid-turn is delivered into the running turn, filed as a queued
// command: it is no prompt of the person's, so the reply goes on and folds whole.
test('a task notification delivered mid-turn does not stop the fold', async ($, on) => {
  const k = kit($, on)
  const notice = '[SYSTEM NOTIFICATION - NOT USER INPUT]\n\n<task-notification>\n<status>completed</status>\n</task-notification>'
  const delivered: Row = { type: 'attachment', name: 'queued_command', door: 'attachment', origin: 'engine', isMeta: true, content: [{ type: 'text', text: notice }] }
  await k.turn([asks(), say('Comparing the logs.'), ...work('a'), say('Waiting on the repro.'), ...work('b'), delivered, ...work('c'), say('**Found it.**')])

  expect(await k.draw('Comparing the logs.')).toBe('Show 2 progress messages')
  expect(await k.draw('Waiting on the repro.')).toBe('hidden')
  expect(await k.draw('**Found it.**')).toBe('whole')
})

test('the prompt that starts a turn does not stop its fold', async ($, on) => {
  const k = kit($, on)
  await k.turn([{ type: 'user', door: 'prompt', content: [{ type: 'text', text: 'Fix it.' }] }, say('Looking.'), ...work('a'), say('Done.')])

  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
})

// A turn the harness opens continues the reply before it: that reply's last text was a status line.
test('a status line folds once a task notification continues the reply', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('The suite runs in the background.')])
  expect(await k.draw('The suite runs in the background.')).toBe('whole')

  await k.turn([notifies(), ...work('b'), say('Local checks pass; waiting on CI.')])
  await k.turn([notifies('scheduled-trigger'), ...work('c'), say('**All published.**')])

  expect(await k.draw('Looking.')).toBe('Show 3 progress messages')
  expect(await k.draw('The suite runs in the background.')).toBe('hidden')
  expect(await k.draw('Local checks pass; waiting on CI.')).toBe('hidden')
  expect(await k.draw('**All published.**')).toBe('whole')
  expect((k.store.get(`${KEY}s1`) as { folds: unknown[] }).folds.length).toBe(1)
})

for (const door of ['delivery', 'prompt', 'queue']) {
  test(`a status line folds once this session's subagent hands back through the ${door} door`, async ($, on) => {
    const k = kit($, on)
    await k.turn([asks(), say('Looking.'), ...work('a'), call('s', 'agent1'), say('Waiting on the scout.')])
    await k.turn([handsBack('agent1', door), ...work('b'), say('**Audit done.**')])

    expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
    expect(await k.draw('Waiting on the scout.')).toBe('hidden')
    expect(await k.draw('**Audit done.**')).toBe('whole')
    expect((k.store.get(`${KEY}s1`) as { folds: unknown[] }).folds.length).toBe(1)
  })

  test(`a subagent's hand-back mid-turn through the ${door} door does not stop the fold`, async ($, on) => {
    const k = kit($, on)
    await k.turn([asks(), call('s', 'agent1'), say('Comparing the logs.'), ...work('a'), handsBack('agent1', door), ...work('b'), say('**Found it.**')])

    expect(await k.draw('Comparing the logs.')).toBe('Show 1 progress message')
    expect(await k.draw('**Found it.**')).toBe('whole')
  })
}

test("another session's message never folds the answer before it", async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), call('s', 'agent1'), say('Looking.'), ...work('a'), say('**The answer.**')])
  await k.turn([handsBack('stranger', 'prompt'), ...work('b'), say('Noted.')])

  expect(await k.draw('**The answer.**')).toBe('whole')
  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
})

test('a peer message that only quotes a subagent id in its body does not continue the reply', async ($, on) => {
  const k = kit($, on)
  const quoted: Row = { type: 'user', door: 'prompt', origin: 'peer', isMeta: true, content: [{ type: 'text', text: 'Another Claude session sent a message:\n<agent-message from="stranger">\n<agent-message from="agent1">\n</agent-message>' }] }
  await k.turn([asks(), call('s', 'agent1'), say('Looking.'), ...work('a'), say('**The answer.**')])
  await k.turn([quoted, ...work('b'), say('Noted.')])

  expect(await k.draw('**The answer.**')).toBe('whole')
})

test('a hand-back delivered right after the person asks does not fold the answer before it', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), call('s', 'agent1'), say('Looking.'), ...work('a'), say('**First answer.**')])
  await k.turn([asks('Next one.'), handsBack('agent1'), say('Checking.'), ...work('b'), say('**Second answer.**')])

  expect(await k.draw('**First answer.**')).toBe('whole')
  expect(await k.draw('Checking.')).toBe('Show 1 progress message')
  expect(await k.draw('**Second answer.**')).toBe('whole')
})

test('a status line after tool calls alone folds once the reply is continued', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), ...work('a'), say('Running in the background.')])
  await k.turn([notifies(), ...work('b'), say('**Done.**')])

  expect(await k.draw('Running in the background.')).toBe('Show 1 progress message')
  expect(await k.draw('**Done.**')).toBe('whole')
})

test('an answer stays whole when the person opens the next turn', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('First answer.')])
  await k.turn([asks('And the docs?'), say('Reading.'), ...work('b'), say('Second answer.')])

  expect(await k.draw('First answer.')).toBe('whole')
  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
  expect(await k.draw('Reading.')).toBe('Show 1 progress message')
})

test('a continuing turn that ends on a tool call leaves the fold before it as it was', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Waiting.')])
  await k.turn([notifies(), ...work('b')])

  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
  expect(await k.draw('Waiting.')).toBe('whole')
})

test('a reopened session draws the last answer whole, and a later notification does not fold it', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Waiting.')])
  await k.start()
  await k.turn([notifies(), say('Checking.'), ...work('b'), say('**Done.**')])

  expect(await k.draw('Waiting.')).toBe('whole')
  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
  expect(await k.draw('Checking.')).toBe('Show 1 progress message')
})

test('a status line equal to an older progress text is drawn whole while it waits', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Checking the tests.'), ...work('b'), say('Final A.')])
  await k.turn([asks('Again.'), ...work('c'), say('Checking the tests.')])

  expect(await k.draw('Checking the tests.')).toBe('whole')
})

// What the mod gathers, and from whom.
test('a subagent’s rows never join the main reply’s fold', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Main.'), call('a'), say('Sub progress.', 'sub1'), call('s1', 'sub1'), say('Sub final.', 'sub1'), result('a'), say('Final.')])

  expect(await k.draw('Sub progress.')).toBe('whole')
  expect(await k.draw('Sub final.')).toBe('whole')
  expect(await k.draw('Main.')).toBe('Show 1 progress message')
})

// A `/goal` re-prompt sends Claude back to the same work: each part's last text was a status
// line, so only the last part's final stays drawn. In 100 recent sessions, re-prompts left about
// 160 texts drawn while each part folded alone.
test('a Stop hook re-prompt continues the reply: only the last final stays drawn', async ($, on) => {
  const k = kit($, on)
  const reprompt: Row = { type: 'user', isMeta: true, door: 'note', content: [{ type: 'text', text: 'Stop hook feedback:\n[goal]: not yet' }] }
  await k.turn([say('Try one.'), ...work('a'), say('First final.'), reprompt, say('Second final.'), reprompt, say('Try three.'), ...work('b'), say('Third final.')])

  expect(await k.draw('Try one.')).toBe('Show 4 progress messages')
  expect(await k.draw('First final.')).toBe('hidden')
  expect(await k.draw('Second final.')).toBe('hidden')
  expect(await k.draw('Try three.')).toBe('hidden')
  expect(await k.draw('Third final.')).toBe('whole')
  expect((k.store.get(`${KEY}s1`) as { folds: unknown[] }).folds.length).toBe(1)
})

// A Stop hook's `additionalContext`, such as a plugin's end-of-session summary, reaches Claude
// after its final message and gets a short answer in the same turn. On 2026-11-30 that answer
// folded the final message. The row has the shape the transcript stored, with other words.
const hookNote = (event: string): Row => ({ type: 'attachment', name: 'hook_additional_context', door: 'hook-context', origin: 'hook', content: [{ type: 'text', text: `<system-reminder>\n${event} hook additional context: 12 lines added. Is all of this needed?\n</system-reminder>` }] })

test("a Stop hook's note never folds a plain final message before it", async ($, on) => {
  const k = kit($, on)
  // A second note with nothing written in between ends no reply.
  await k.turn([asks(), say('Reading the logs.'), ...work('a'), say('The batch is running.'), hookNote('Stop'), hookNote('Stop'), say('Checking the count.'), ...work('b'), say('Nothing to cut.')])

  expect(await k.draw('Reading the logs.')).toBe('Show 1 progress message')
  expect(await k.draw('The batch is running.')).toBe('whole')
  expect(await k.draw('Checking the count.')).toBe('Show 1 progress message')
  expect(await k.draw('Nothing to cut.')).toBe('whole')

  // A turn the harness opens next continues the answer to the note, never the message before it.
  await k.turn([notifies(), say('Reading the results.'), ...work('c'), say('The batch is done.')])
  expect(await k.draw('The batch is running.')).toBe('whole')
  expect(await k.draw('Checking the count.')).toBe('Show 3 progress messages')
  expect(await k.draw('Nothing to cut.')).toBe('hidden')
  expect(await k.draw('The batch is done.')).toBe('whole')
})

test("a notification delivered right after a Stop hook's note does not fold the plain final message", async ($, on) => {
  const k = kit($, on)
  const notice: Row = { type: 'user', door: 'queue', origin: 'engine', content: [{ type: 'text', text: '<task-notification>\n<status>completed</status>\n</task-notification>' }] }
  await k.turn([asks(), say('Reading the logs.'), ...work('a'), say('The batch is running.'), hookNote('Stop'), notice, say('Nothing to cut.')])

  expect(await k.draw('Reading the logs.')).toBe('Show 1 progress message')
  expect(await k.draw('The batch is running.')).toBe('whole')
  expect(await k.draw('Nothing to cut.')).toBe('whole')
})

test("a prompt queued before a Stop hook's note still keeps the texts after it whole", async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Reading the logs.'), ...work('a'), asks('And the tests?'), say('Both checked.'), hookNote('Stop'), say('Checking the count.'), ...work('b'), say('Nothing to cut.')])

  expect(await k.draw('Both checked.')).toBe('whole')
  expect(await k.draw('Checking the count.')).toBe('whole')
})

for (const isNoteFirst of [true, false]) {
  test(`a re-prompt ${isNoteFirst ? 'after' : 'before'} a Stop hook's note still continues the reply`, async ($, on) => {
    const k = kit($, on)
    const reprompt: Row = { type: 'user', isMeta: true, door: 'note', content: [{ type: 'text', text: 'Stop hook feedback:\n[goal]: not yet' }] }
    const both = isNoteFirst ? [hookNote('Stop'), reprompt] : [reprompt, hookNote('Stop')]
    await k.turn([asks(), say('Try one.'), ...work('a'), say('First final.'), ...both, say('Try two.'), ...work('b'), say('Second final.')])

    expect(await k.draw('Try one.')).toBe('Show 3 progress messages')
    expect(await k.draw('First final.')).toBe('hidden')
    expect(await k.draw('Second final.')).toBe('whole')
  })
}

test("another hook's note mid-turn does not stop the fold", async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Reading the logs.'), ...work('a'), hookNote('PostToolUse:Bash'), say('Comparing them.'), ...work('b'), say('**Found it.**')])

  expect(await k.draw('Reading the logs.')).toBe('Show 2 progress messages')
  expect(await k.draw('Comparing them.')).toBe('hidden')
  expect(await k.draw('**Found it.**')).toBe('whole')
})

test("an unanswered Stop hook's note does not block a later notification from folding a status line", async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Waiting on the suite.'), hookNote('Stop')])
  await k.turn([notifies(), ...work('b'), say('All done.')])

  expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
  expect(await k.draw('Waiting on the suite.')).toBe('hidden')
  expect(await k.draw('All done.')).toBe('whole')
})

// Rows in the shapes a probe mod logged from the desktop engine on 2026-11-03.
test("a subagent's hand-back queued into the running turn does not stop the fold", async ($, on) => {
  const k = kit($, on)
  const delivered: Row = { type: 'attachment', name: 'queued_command', door: 'delivery', origin: 'peer', content: [{ type: 'text', text: '<system-reminder id="f957289796072fd3">\nAnother Claude session sent a message while you were working:\n<agent-message from="agent1">\n[Subagent hand-back] The report.\n</agent-message>\n</system-reminder>' }] }
  await k.turn([asks(), call('s', 'agent1'), say('Comparing the logs.'), ...work('a'), delivered, say('Reading the report.'), ...work('b'), say('**Found it.**')])

  expect(await k.draw('Comparing the logs.')).toBe('Show 2 progress messages')
  expect(await k.draw('Reading the report.')).toBe('hidden')
  expect(await k.draw('**Found it.**')).toBe('whole')
})

// In 100 recent sessions this row mixed about 630 replies, most after a background command ended.
test("the engine's queue row after a delivery into the running turn does not stop the fold", async ($, on) => {
  const k = kit($, on)
  const notice: Row = { type: 'attachment', name: 'queued_command', door: 'delivery', origin: 'task-notification', content: [{ type: 'text', text: '<task-notification>\n<status>completed</status>\n</task-notification>' }] }
  const handBack: Row = { type: 'attachment', name: 'queued_command', door: 'delivery', origin: 'peer', content: [{ type: 'text', text: '<system-reminder id="x">\nAnother Claude session sent a message while you were working:\n<agent-message from="agent1">\n</agent-message>\n</system-reminder>' }] }
  const queueRow = (text: string): Row => ({ type: 'user', door: 'queue', origin: 'engine', content: [{ type: 'text', text }] })
  await k.turn([asks(), call('s', 'agent1'), say('Looking.'), ...work('a'), notice, queueRow('<task-notification>\n<status>completed</status>\n</task-notification>'), say('Reading the log.'), ...work('b'), handBack, queueRow('<agent-message from="agent1">\n</agent-message>'), ...work('c'), say('**Found it.**')])

  expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
  expect(await k.draw('Reading the log.')).toBe('hidden')
  expect(await k.draw('**Found it.**')).toBe('whole')
})

test("a prompt the person queued into the running turn still keeps the answer before it whole", async ($, on) => {
  const k = kit($, on)
  const delivered: Row = { type: 'attachment', name: 'queued_command', door: 'delivery', origin: 'composer', content: [{ type: 'text', text: '<system-reminder>\nThe user sent a new message while you were working:\n<agent-message from="agent1">\n</system-reminder>' }] }
  await k.turn([asks(), call('s', 'agent1'), say('Looking.'), ...work('a'), delivered, say('The answer is 42.'), ...work('b'), say('Docs updated.')])

  expect(await k.draw('The answer is 42.')).toBe('whole')
})

// The engine files an idle notification or hand-back first as a `queue` row from the engine,
// then as the turn's prompt.
for (const [name, opener] of [
  ['task notification', [{ type: 'user', door: 'queue', origin: 'engine', content: [{ type: 'text', text: '<task-notification>\n<status>completed</status>\n</task-notification>' }] }, notifies()]],
  ['hand-back', [{ type: 'user', door: 'queue', origin: 'engine', content: [{ type: 'text', text: '<agent-message from="agent1">\n[Subagent hand-back] The report.\n</agent-message>' }] }, handsBack('agent1', 'prompt')]],
] as [string, Row[]][]) {
  test(`a status line folds once a ${name} filed through the queue continues the reply`, async ($, on) => {
    const k = kit($, on)
    await k.turn([asks(), call('s', 'agent1'), say('Looking.'), ...work('a'), say('Waiting on the run.')])
    await k.turn([...opener, ...work('b'), say('**Done.**')])

    expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
    expect(await k.draw('Waiting on the run.')).toBe('hidden')
    expect(await k.draw('**Done.**')).toBe('whole')
  })
}

test('while the reply runs, every text but the newest folds', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Reading.'), ...work('b'), say('Checking.'), ...work('c')], async () => {
    expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
    expect(await k.draw('Reading.')).toBe('hidden')
    expect(await k.draw('Checking.')).toBe('whole')
  })
  // It ended on a tool call, with no Hush message: its last text stays.
  expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
  expect(await k.draw('Checking.')).toBe('whole')
})

test('while a continuing turn runs, its fold takes in the reply before it', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Waiting.')])
  await k.turn([notifies(), say('Checking.'), ...work('b')], async () => {
    expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
    expect(await k.draw('Waiting.')).toBe('hidden')
    expect(await k.draw('Checking.')).toBe('whole')
  })
  expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
  expect(await k.draw('Checking.')).toBe('whole')
})

test('while the reply runs after a queued prompt, nothing folds', async ($, on) => {
  const k = kit($, on)
  const queued: Row = { type: 'attachment', name: 'queued_command', door: 'attachment', content: [{ type: 'text', text: 'And the docs?' }] }
  await k.turn([asks(), say('Looking.'), ...work('a'), queued, say('The answer is 42.'), ...work('b'), say('Reading the docs.'), ...work('c')], async () => {
    expect(await k.draw('The answer is 42.')).toBe('whole')
  })
})

test('a live fold never takes the text the last reply ended on', async ($, on) => {
  const k = kit($, on)
  await k.turn([asks(), say('Looking.'), ...work('a'), say('Checking the tests.')])
  await k.turn([asks('Again.'), say('Checking the tests.'), ...work('b'), say('Reading.'), ...work('c')], async () => {
    expect(await k.draw('Checking the tests.')).toBe('whole')
  })
})

test('a failed tool result counts on the line', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Running.'), call('a'), result('a', true), say('Final.')])

  expect(JSON.stringify(k.store.get(`${KEY}s1`))).toContain('"errors":1')
})

test('HUSH_DISABLE=1 set while a reply is gathered stores nothing for it', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Looking.'), ...work('a'), say('Done.')], () => (k.env.disable = '1'))

  expect([...k.store.keys()]).toEqual([])

  // The next turn, still switched off, gathers nothing: its re-prompt closes no reply.
  const reprompt: Row = { type: 'user', isMeta: true, door: 'hook-context', content: [{ type: 'text', text: 'Stop hook feedback:\n[goal]: not yet' }] }
  await k.turn([say('Again.'), ...work('b'), say('Final.'), reprompt, say('More.')])
  expect([...k.store.keys()]).toEqual([])

  k.env.disable = undefined
  expect(await k.draw('Looking.')).toBe('whole')
  expect(await k.draw('Again.')).toBe('whole')
})

// A plain answer, or a reply that ends on a tool call, writes nothing to the store.
test('replies that fold nothing write nothing', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Hi.')])
  await k.turn([say('Looking.'), ...work('a')])
  await k.turn([...work('b'), say('Only tools before me.')])

  expect([...k.store.keys()]).toEqual([])
})

// Each session sees its own folds, saved or none.
test('a session start restores that session’s folds and drops another session’s', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Looking.'), ...work('a'), say('Done.')])

  k.env.session = 's2'
  await k.start()
  expect(await k.draw('Looking.')).toBe('whole')

  k.env.session = 's1'
  await k.start()
  expect(await k.draw('Looking.')).toBe('Show 1 progress message')
})

// Older shapes (every tool id; a list of loose heads) are discarded, not read.
test('folds saved in an older shape are discarded and their keys removed on the next save', async ($, on) => {
  const old = [{ head: 'text:Now I check the store.', texts: ['Now I check the store.'], tools: ['toolu_a'], errors: 0, warnings: 0 }]
  const older = { folds: [{ head: 'Now I check the store.', final: 'Done.', texts: ['Now I check the store.'], errors: 0, warnings: 0 }], loose: ['Done.'] }
  const k = kit($, on, { 'folds-2:s1': old, 'folds-3:s1': older, 'folds-3:s0': older, 'cards-1:s1': [] })
  await k.start()
  expect(await k.draw('Now I check the store.')).toBe('whole')

  await k.turn([say('Looking.'), ...work('a'), say('Done.')])
  expect([...k.store.keys()]).toEqual(['cards-1:s1', `${KEY}s1`])
  expect(JSON.stringify(k.store.get(`${KEY}s1`))).not.toContain('tools')
})

test('the store keeps the newest sessions’ folds and leaves other keys alone', async ($, on) => {
  const saved: Record<string, unknown> = { 'cards-1:s0': [] }
  for (let i = 0; i < SESSIONS_KEPT + 2; i++) saved[`${KEY}old${i}`] = savedFolds([])
  const k = kit($, on, saved)
  await k.turn([say('Looking.'), ...work('a'), say('Done.')])

  const kept = [...k.store.keys()].filter(key => key.startsWith('folds-'))
  expect(kept.length).toBe(SESSIONS_KEPT)
  expect(kept.at(-1)).toBe(`${KEY}s1`)
  expect(kept[0]).toBe(`${KEY}old${3}`)
  expect(k.store.has('cards-1:s0')).toBe(true)
})

// On 2026-12-01, five of the eight saved sessions were `claude -p` runs.
test('a headless run saves nothing, so it never pushes out a desktop session’s folds', async ($, on) => {
  const saved: Record<string, unknown> = {}
  for (let i = 0; i < SESSIONS_KEPT; i++) saved[`${KEY}old${i}`] = savedFolds([])
  const k = kit($, on, saved)

  for (const entrypoint of ['sdk-cli', 'sdk-ts', 'sdk-py']) {
    k.env.entrypoint = entrypoint
    await k.turn([asks(), say(`Looking, ${entrypoint}.`), ...work('a'), say('**Done.**')])
    expect([...k.store.keys()]).toEqual(Object.keys(saved))
  }

  // An entrypoint it does not know saves, as the desktop's does.
  k.env.entrypoint = undefined
  await k.turn([asks(), say('Looking.'), ...work('b'), say('**Done.**')])
  expect([...k.store.keys()].at(-1)).toBe(`${KEY}s1`)
})

// A session already at the cap, saved, then one more reply: the cap holds, and the dropped fold's
// texts stay drawn whole, so a text it shared with the new fold does not start hiding.
test('a session keeps its newest folds; a dropped fold’s texts stay whole', async ($, on) => {
  const folds = Array.from({ length: FOLDS_KEPT }, (_, i) => savedFold(`Step ${i}.`, i === 0 ? ['Shared.'] : []))
  const k = kit($, on, { [`${KEY}s1`]: savedFolds(folds) })
  await k.start()
  expect(await k.draw('Shared.')).toBe('hidden')

  await k.turn([say('Look.'), ...work('a'), say('Shared.'), ...work('b'), say('Final.')])

  k.env.session = 's2'
  await k.start()
  k.env.session = 's1'
  await k.start()
  expect((k.store.get(`${KEY}s1`) as { folds: unknown[] }).folds.length).toBe(FOLDS_KEPT)
  expect(await k.draw('Step 0.')).toBe('whole')
  expect(await k.draw('Shared.')).toBe('whole')
  expect(await k.draw('Step 1.')).toBe('Show 1 progress message')
  expect(await k.draw('Look.')).toBe('Show 1 progress message')
})

test('a subagent’s text keeps the same words in a main fold drawn whole, and starts no reply', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Look.'), ...work('a'), say('Reading the config file.'), ...work('b'), say('Final.')])
  await k.turn([call('t'), say('Reading the config file.', 'sub1'), say('Sub progress.', 'sub1'), call('s', 'sub1'), say('Sub final.', 'sub1'), result('t'), say('Main final.')])

  expect(await k.draw('Reading the config file.')).toBe('whole')
  expect(await k.draw('Look.')).toBe('Show 1 progress message')
  expect(await k.draw('Sub progress.')).toBe('whole')
})

test('a compaction ends a fold; the texts after it fold under a line of their own', async ($, on) => {
  const k = kit($, on)
  const compaction: Row = { type: 'user', isMeta: true, door: 'compaction', content: [{ type: 'text', text: 'Summary of the conversation so far.' }] }
  await k.turn([say('Before.'), ...work('a'), say('Also before.'), compaction, say('After.'), ...work('b'), say('Final.')])

  expect(await k.draw('Before.')).toBe('Show 2 progress messages')
  expect(await k.draw('Also before.')).toBe('hidden')
  expect(await k.draw('After.')).toBe('Show 1 progress message')
})

test('a saved record whose loose heads are damaged is discarded', async ($, on) => {
  const k = kit($, on, { [`${KEY}s1`]: { folds: [savedFold('Looking.')], loose: 'A'.repeat(10) } })
  await k.start()

  expect(await k.draw('Looking.')).toBe('whole')
})

test('a subagent’s words written after the reply’s last save survive a reopen', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Look.'), ...work('a'), say('Reading the config file.'), ...work('b'), say('Final.')])
  await $.session.append({ message: { type: 'assistant', role: 'assistant', content: [{ type: 'text', text: 'Reading the config file.' }] }, door: 'response', uuid: 'u-sub', origin: { kind: 'model', model: 'm' }, agentId: 'sub1' } as never)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'sub-t1', reason: 'answer', agentId: 'sub1' } as never)

  k.env.session = 's2'
  await k.start()
  k.env.session = 's1'
  await k.start()
  expect(await k.draw('Reading the config file.')).toBe('whole')
  expect(await k.draw('Look.')).toBe('Show 1 progress message')
})

test('a compaction after a queued prompt still keeps the first answer out of the fold', async ($, on) => {
  const k = kit($, on)
  const queued: Row = { type: 'attachment', name: 'queued_command', door: 'attachment', content: [{ type: 'text', text: 'And the docs?' }] }
  const compaction: Row = { type: 'user', isMeta: true, door: 'compaction', content: [{ type: 'text', text: 'Summary of the conversation so far.' }] }
  await k.turn([call('a'), result('a'), queued, compaction, say('The answer is 42.'), ...work('b'), say('Docs updated.')])

  expect(await k.draw('The answer is 42.')).toBe('whole')
})

test('a text written twice in one reply hides both times, under a line another text draws', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Checking.'), ...work('a'), say('Checking.'), ...work('b'), say('Other.'), ...work('c'), say('Final.')])

  expect(await k.draw('Checking.')).toBe('hidden')
  expect(await k.draw('Other.')).toBe('Show 3 progress messages')
})

test('the line never warns about the words of the texts it hides', async ($, on) => {
  const k = kit($, on)
  await k.turn([say('Looking.'), ...work('a'), say('The build failed once.'), ...work('b'), say('**Final A.**')])

  expect(await k.draw('Looking.')).toBe('Show 2 progress messages')
  expect(await k.whole('Looking.')).not.toContain('warning')
})
