import { it, expect, vi, afterEach } from 'vitest'
import { sendBackupEmail } from '../email.js'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('attaches the backup as a .txt, and leaves out one too big to email', async () => {
  vi.stubEnv('BREVO_API_KEY', 'k'); vi.stubEnv('MAIL_FROM', 'from@example.com')
  const sent = []
  vi.stubGlobal('fetch', async (_url, init) => { sent.push(JSON.parse(init.body)); return new Response('{}', { status: 201 }) })
  const at = new Date('2026-12-25T05:00:00Z')
  await sendBackupEmail('a@example.com', '{"app":"Yggdrasil","t":"진격"}', at, 1)
  expect(sent[0].to).toEqual([{ email: 'a@example.com' }])
  expect(sent[0].attachment[0].name).toBe('yggdrasil-backup-2026-12-25.txt')
  expect(JSON.parse(Buffer.from(sent[0].attachment[0].content, 'base64').toString('utf8')).t).toBe('진격')
  expect(sent[0].textContent).toContain('1 title,')
  await sendBackupEmail('a@example.com', 'x'.repeat(8 * 1024 * 1024), at, 9)
  expect(sent[1].attachment).toBeUndefined()
  expect(sent[1].textContent).toContain('too big')
})
