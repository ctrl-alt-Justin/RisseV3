import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import { serveTutor } from '../server/tutor.ts'

const lessonId = '00000000-0000-4000-8000-000000000011'
const studentId = '00000000-0000-4000-8000-000000000001'
const env = {
  VITE_SUPABASE_URL: 'https://school.example.test',
  VITE_SUPABASE_ANON_KEY: 'public-test-key',
  GOOGLE_GENERATIVE_AI_API_KEY: 'test-provider-key',
}

test('Tutor API validates access and streams grounded replies', async (t) => {
  const localFetch = fetch
  let role = 'student'
  let locked = false
  let truncated = false
  let geminiCalls = 0
  let providerPrompt: { systemInstruction: { parts: { text: string }[] }; contents: { parts: { text: string }[] }[] }

  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(String(input))
    if (url.origin === env.VITE_SUPABASE_URL) {
      assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer valid-student-token')
      switch (url.pathname) {
        case '/auth/v1/user':
          return Response.json({ id: studentId, aud: 'authenticated' })
        case '/rest/v1/profiles':
          return Response.json({ role })
        case '/rest/v1/rpc/tutor_curriculum':
          assert.equal(JSON.parse(String(options?.body)).p_lesson, lessonId)
          return Response.json(locked ? [] : [{
            module_id: 'robotics',
            module_title: 'Learning Robotics',
            lesson_title: 'Gears',
            lesson_text: 'Gear ratios can increase torque.',
            completed_steps: 2,
            total_steps: 5,
          }])
      }
    }
    assert.equal(url.hostname, 'generativelanguage.googleapis.com')
    assert.equal(new Headers(options?.headers).get('x-goog-api-key'), env.GOOGLE_GENERATIVE_AI_API_KEY)
    providerPrompt = JSON.parse(String(options?.body))
    geminiCalls++
    const bytes = new TextEncoder().encode(
      'data: {"candidates":[{"content":{"parts":[{"text":"Use the larger gear ⚙."},{"text":"hidden thought","thought":true}]}}]}\r\n\r\n'
        + (truncated ? '' : 'data: {"candidates":[{"finishReason":"STOP"}]}\n\n'),
    )
    const split = bytes.findIndex((byte) => byte === 0xe2) + 1
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, split))
        controller.enqueue(bytes.slice(split))
        controller.close()
      },
    }))
  })

  const server = createServer((req, res) => void serveTutor(req, res, env))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const address = server.address()
  assert(address && typeof address !== 'string')
  const url = `http://127.0.0.1:${address.port}/api/chat`
  const ask = (body: unknown, token = 'valid-student-token') => localFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  const request = { draft: { question: 'Can you explain gear ratios?' }, history: [], lessonId, mode: 'socratic' }
  const events = async (response: Response) => (await response.text()).trim().split('\n').map((line) => JSON.parse(line))

  await t.test('rejects missing authorization, malformed requests, mentors, and locked lessons', async () => {
    assert.equal((await ask(request, '')).status, 401)
    assert.equal((await ask({ ...request, history: [{ question: 'Malformed previous turn' }] })).status, 400)
    role = 'mentor'
    assert.equal((await ask(request)).status, 403)
    role = 'student'
    locked = true
    assert.equal((await ask(request)).status, 403)
    locked = false
    assert.equal(geminiCalls, 0)
  })

  await t.test('provides immediate safety guidance in competition mode without calling Gemini', async () => {
    const response = await ask({ ...request, draft: { question: 'My battery is smoking' }, mode: 'competition' })
    assert.deepEqual(await events(response), [
      { text: 'Step away from the equipment and alert your teacher or lab mentor immediately. If there is fire or spreading smoke, move to safety and have someone call emergency services.' },
      { done: true },
    ])
    assert.equal(geminiCalls, 0)
  })

  await t.test('uses lesson content and text attachments, preserving streaming boundaries', async () => {
    const response = await ask({ ...request, draft: { ...request.draft, attachment: { name: 'drive.ino', text: 'const int rpm = 100;' } } })
    assert.equal(response.headers.get('content-type'), 'application/x-ndjson; charset=utf-8')
    assert.deepEqual(await events(response), [{ text: 'Use the larger gear ⚙.' }, { done: true }])
    assert.match(providerPrompt.systemInstruction.parts[0].text, /Gear ratios can increase torque/)
    assert.match(providerPrompt.systemInstruction.parts[0].text, /ANTI-FRUSTRATION RULE ACTIVE/)
    assert.match(providerPrompt.systemInstruction.parts[0].text, /finished 2 of 5 lessons/)
    assert.match(providerPrompt.contents.at(-1)!.parts[0].text, /const int rpm = 100/)
  })

  await t.test('reports an interrupted provider stream without marking it complete', async () => {
    truncated = true
    const result = await events(await ask(request))
    assert.deepEqual(result, [{ text: 'Use the larger gear ⚙.' }, { error: 'Risse couldn’t finish the answer. Try again.' }])
  })

  await t.test('sets the assistant response format for a Scribby Do circuit snapshot', async () => {
    truncated = false
    const attachment = {
      name: 'scribby-do-circuit.json',
      text: JSON.stringify({
        revision: 2,
        components: [],
        mentorActivity: {
          goal: 'Light up an LED',
          currentStepNumber: 1,
          totalSteps: 4,
          currentStepInstruction: 'Place breadboard',
          completedSteps: [],
          allStepsCompleted: false,
        },
      }),
    }
    const response = await ask({ ...request, context: 'breadboard', draft: { question: 'What should I do next?', attachment } })
    assert.equal(response.status, 200)
    assert.deepEqual((await events(response)).at(-1), { done: true })
    assert.match(providerPrompt.systemInstruction.parts[0].text, /Scribby Do simulator/)
    assert.match(providerPrompt.systemInstruction.parts[0].text, /mentorActivity/)
    assert.match(providerPrompt.systemInstruction.parts[0].text, /visualReferences/)
    assert.match(providerPrompt.contents.at(-1)!.parts[0].text, /"revision":2/)
    assert.match(providerPrompt.contents.at(-1)!.parts[0].text, /"mentorActivity"/)
  })
})
