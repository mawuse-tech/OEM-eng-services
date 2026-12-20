import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { promisify } from 'node:util'
import { createServer } from 'node:net'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { SMTPServer } from 'smtp-server'
import mongoose from 'mongoose'
import { connectDB } from '../src/server/db'
import {
  ActivityLog,
  Delivery,
  ReportRevision,
  models,
} from '../src/server/models'
import { calculateInvoice, canTransition, STATUS } from '../src/lib/domain'

test('status rules and monetary calculation', () => {
  assert.equal(canTransition('client', STATUS[0], 'register'), false)
  assert.equal(canTransition('secretary', STATUS[0], 'register'), true)
  assert.equal(canTransition('admin', STATUS[4], 'approve'), false)
  assert.equal(canTransition('surveyor', STATUS[6], 'submit'), true)
  assert.deepEqual(
    calculateInvoice(
      [{ description: 'Inspection', quantity: 2, unitPrice: 125.55 }],
      15,
    ),
    { subtotal: 251.1, tax: 37.67, total: 288.77 },
  )
})
async function freePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = (server.address() as { port: number }).port
  await new Promise<void>((resolve) => server.close(() => resolve()))
  return port
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
test(
  'full four-role workflow, access control, revision, PDFs, notifications and email',
  { timeout: 240000 },
  async () => {
    const mongo = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    })
    let child: ChildProcess | undefined
    const mail: string[] = []
    let rejectDocumentMail = false
    const smtp = new SMTPServer({
      authOptional: true,
      disabledCommands: ['AUTH', 'STARTTLS'],
      onData(stream, _session, done) {
        const chunks: Buffer[] = []
        stream.on('data', (c) => chunks.push(c))
        stream.on('end', () => {
          const message = Buffer.concat(chunks).toString()
          if (rejectDocumentMail && message.includes('application/pdf')) {
            done(new Error('Simulated mail delivery failure'))
            return
          }
          mail.push(message)
          done()
        })
      },
    })
    const smtpPort = await freePort(),
      port = await freePort()
    const origin = 'http://127.0.0.1:' + port
    try {
      await new Promise<void>((resolve) =>
        smtp.listen(smtpPort, '127.0.0.1', resolve),
      )
      const env = {
        ...process.env,
        MONGODB_URI: mongo.getUri('oem_test'),
        APP_URL: origin,
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: String(smtpPort),
        SMTP_FROM: 'OEM <test@oem.test>',
        SMTP_ALLOW_INSECURE: 'true',
        NEXT_TELEMETRY_DISABLED: '1',
        JOB_SECRET: 'test-secret',
      }
      Object.assign(process.env, env)
      await connectDB()
      await Promise.all(models.map((m) => m.init()))
      const pass = 'TestPassword-12345'
      const bootstrapEnv = {
        ...env,
        BOOTSTRAP_ADMIN_NAME: 'Administrator',
        BOOTSTRAP_ADMIN_EMAIL: 'admin@oem.test',
        BOOTSTRAP_ADMIN_PASSWORD: pass,
      }
      const bootstrap = () =>
        promisify(execFile)(
          process.execPath,
          ['node_modules/tsx/dist/cli.mjs', 'scripts/bootstrap-admin.ts'],
          { env: bootstrapEnv },
        )
      await bootstrap()
      await assert.rejects(bootstrap, /An admin account already exists/)
      child = spawn(
        process.execPath,
        [
          'node_modules/next/dist/bin/next',
          'start',
          '--hostname',
          '127.0.0.1',
          '--port',
          String(port),
        ],
        { env, stdio: ['ignore', 'pipe', 'pipe'] },
      )
      let logs = ''
      child.stdout?.on('data', (c) => (logs += c))
      child.stderr?.on('data', (c) => (logs += c))
      for (let i = 0; i < 80; i++) {
        try {
          const r = await fetch(origin)
          if (r.ok) break
        } catch {}
        if (i === 79) throw new Error('Server failed to start: ' + logs)
        await wait(250)
      }
      const request = async (
        path: string,
        method = 'GET',
        body?: unknown,
        cookie = '',
        expected = 200,
      ) => {
        const headers: Record<string, string> = { Origin: origin }
        if (cookie) headers.Cookie = cookie
        if (body !== undefined && !(body instanceof FormData))
          headers['Content-Type'] = 'application/json'
        const response = await fetch(origin + '/api/' + path, {
          method,
          headers,
          body:
            body === undefined
              ? undefined
              : body instanceof FormData
                ? body
                : JSON.stringify(body),
        })
        const result = response.headers
          .get('content-type')
          ?.includes('application/json')
          ? await response.json()
          : Buffer.from(await response.arrayBuffer())
        assert.equal(
          response.status,
          expected,
          path +
            ' ' +
            JSON.stringify(Buffer.isBuffer(result) ? 'binary' : result),
        )
        return {
          result,
          cookie: response.headers.get('set-cookie')?.split(';')[0] || '',
        }
      }
      const tokenFor = async (address: string, mode: string) => {
        for (let attempt = 0; attempt < 50; attempt++) {
          const messages = mail.filter((m) => m.includes(address)).reverse()
          for (const m of messages) {
            const match = m
              .replace(/=\r?\n/g, '')
              .replace(/=3D/g, '=')
              .match(
                new RegExp('/account/' + mode + '\\?token=([a-zA-Z0-9_-]+)'),
              )
            if (match) return match[1]
          }
          await wait(100)
        }
        throw new Error('Email token not found for ' + address)
      }
      const login = async (address: string, password = pass) =>
        (await request('auth/login', 'POST', { email: address, password }))
          .cookie
      const admin = await login('admin@oem.test')
      await request(
        'auth/register',
        'POST',
        {
          name: 'Client',
          email: 'client@oem.test',
          phone: '0240000000',
          password: pass,
          type: 'insurance',
          company: 'Test Insurance',
          role: 'admin',
        },
        '',
        201,
      )
      await request(
        'auth/login',
        'POST',
        { email: 'client@oem.test', password: pass },
        '',
        403,
      )
      await request('auth/verify', 'POST', {
        token: await tokenFor('client@oem.test', 'verify'),
      })
      let client = await login('client@oem.test')
      assert.equal(
        (await request('auth/me', 'GET', undefined, client)).result.user.role,
        'client',
      )
      await request(
        'users',
        'POST',
        { name: 'Secretary', email: 'secretary@oem.test', role: 'secretary' },
        admin,
        201,
      )
      await request(
        'users',
        'POST',
        { name: 'Surveyor', email: 'surveyor@oem.test', role: 'surveyor' },
        admin,
        201,
      )
      await request(
        'users',
        'POST',
        { name: 'Other Surveyor', email: 'other@oem.test', role: 'surveyor' },
        admin,
        201,
      )
      for (const email of [
        'secretary@oem.test',
        'surveyor@oem.test',
        'other@oem.test',
      ])
        await request('auth/reset', 'POST', {
          token: await tokenFor(email, 'reset'),
          password: pass,
        })
      const secretary = await login('secretary@oem.test'),
        surveyor = await login('surveyor@oem.test'),
        other = await login('other@oem.test')
      const surveyorId = (await request('auth/me', 'GET', undefined, surveyor))
        .result.user._id
      const cfg = (await request('settings', 'GET', undefined, admin)).result
      await request(
        'settings',
        'PATCH',
        {
          ...cfg,
          taxRate: 15,
          paymentTermsDays: 30,
          paymentDetails: 'Test bank account',
        },
        admin,
      )
      const initialRequest = new FormData()
      initialRequest.set(
        'request',
        JSON.stringify({
          category: cfg.categories[0],
          registration: 'TEST 123',
          incidentDate: '2026-12-01',
          location: 'Accra',
          externalReference: 'INS-123',
          description: 'Vehicle damage assessment',
        }),
      )
      initialRequest.append(
        'files',
        new File(['%PDF-1.4\nInitial evidence'], 'initial.pdf', {
          type: 'application/pdf',
        }),
      )
      const { result } = await request(
        'claims',
        'POST',
        initialRequest,
        client,
        201,
      )
      const claimId = result.claim._id
      const action = (
        name: string,
        cookie: string,
        data: unknown = {},
        expected = 200,
      ) =>
        request(
          'claims/' + claimId + '/' + name,
          'POST',
          data,
          cookie,
          expected,
        )
      await request('claims/' + claimId, 'GET', undefined, other, 404)
      await request('claims/' + claimId, 'GET', undefined, '', 401)
      await action('register', client, {}, 403)
      let denied = await fetch(
        origin + '/api/claims/' + claimId + '/register',
        {
          method: 'POST',
          headers: {
            Cookie: secretary,
            Origin: 'https://untrusted.example',
            'Content-Type': 'application/json',
          },
          body: '{}',
        },
      )
      assert.equal(denied.status, 403)
      const initialDetail = (
        await request('claims/' + claimId, 'GET', undefined, client)
      ).result
      assert.equal(initialDetail.attachments.length, 1)
      assert.equal(initialDetail.attachments[0].canEdit, true)
      const invalidFile = new FormData()
      invalidFile.set('kind', 'request')
      invalidFile.set(
        'file',
        new File(['<script>alert(1)</script>'], 'payload.pdf', {
          type: 'application/pdf',
        }),
      )
      await action('attachments', client, invalidFile, 400)
      await request(
        'auth/register',
        'POST',
        {
          name: 'Second Client',
          email: 'second@oem.test',
          phone: '0000000000',
          password: pass,
          type: 'public',
        },
        '',
        201,
      )
      await request('auth/verify', 'POST', {
        token: await tokenFor('second@oem.test', 'verify'),
      })
      const secondClient = await login('second@oem.test')
      await request('claims/' + claimId, 'GET', undefined, secondClient, 404)
      await request(
        'attachments/' + initialDetail.attachments[0]._id,
        'GET',
        undefined,
        secondClient,
        404,
      )

      const file = new FormData()
      file.append('kind', 'request')
      file.append(
        'file',
        new File(['%PDF-1.4\nTest evidence'], 'evidence.pdf', {
          type: 'application/pdf',
        }),
      )
      const uploaded = (await action('attachments', client, file, 201)).result
      await request('attachments/' + uploaded._id, 'GET', undefined, other, 404)
      const uploadedPath = 'attachments/' + uploaded._id
      await request(uploadedPath, 'DELETE', undefined, secondClient, 404)
      await request(uploadedPath, 'PATCH', invalidFile, client, 400)
      assert.equal(
        (
          await request(uploadedPath, 'GET', undefined, client)
        ).result.toString(),
        '%PDF-1.4\nTest evidence',
      )
      const replacement = new FormData()
      const image = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/R7wAAAAASUVORK5CYII=',
        'base64',
      )
      replacement.append(
        'file',
        new File([image], 'replacement.png', { type: 'image/png' }),
      )
      await request(uploadedPath, 'PATCH', replacement, secondClient, 404)
      await request(uploadedPath, 'PATCH', replacement, client)
      assert.deepEqual(
        (await request(uploadedPath, 'GET', undefined, client)).result,
        image,
      )
      const replacedDetail = (
        await request('claims/' + claimId, 'GET', undefined, client)
      ).result
      assert.equal(replacedDetail.attachments.length, 2)
      assert.equal(
        replacedDetail.attachments.find(
          (a: { _id: string }) => a._id === uploaded._id,
        ).filename,
        'replacement.png',
      )
      const originalPath = 'attachments/' + initialDetail.attachments[0]._id
      await request(originalPath, 'DELETE', undefined, client)
      await request(originalPath, 'GET', undefined, client, 404)
      assert.equal(
        (await request('claims/' + claimId, 'GET', undefined, client)).result
          .attachments.length,
        1,
      )
      const registered = (await action('register', secretary)).result.claim
      assert.match(registered.reference, /^OEM-\d{4}-\d{6}$/)
      await action('assign', secretary, { surveyor: surveyorId })
      await request('claims/' + claimId, 'GET', undefined, surveyor)
      await request('attachments/' + uploaded._id, 'GET', undefined, surveyor)
      await action('start', surveyor)
      const findings = {
        findings: 'Front panel damage',
        observations: 'Visual inspection',
        assessment: 'Repair assessment',
        recommendations: 'Replace affected component',
      }
      await action('save-findings', surveyor, findings)
      assert.equal(
        (
          await request('dashboard', 'GET', undefined, surveyor)
        ).result.cards.find(
          (c: { label: string }) => c.label === 'Draft findings',
        ).value,
        1,
      )
      await action('submit', surveyor, findings)
      await request(uploadedPath, 'DELETE', undefined, client, 403)
      await request(uploadedPath, 'PATCH', replacement, admin, 403)
      await action('approve', admin, {}, 409)
      await action('review', admin)
      await action('revise', admin, { note: 'Clarify assessment' })
      await action('submit', surveyor, {
        ...findings,
        assessment: 'Updated assessment',
      })
      await action('review', admin)
      let detail = (await request('claims/' + claimId, 'GET', undefined, admin))
        .result
      await action('save-report', admin, {
        ...detail.report,
        title: 'OEM Technical Survey Report',
      })
      await request(
        'claims/' + claimId + '/report.pdf',
        'GET',
        undefined,
        client,
        404,
      )
      const preview = (
        await request(
          'claims/' + claimId + '/report.pdf',
          'GET',
          undefined,
          admin,
        )
      ).result
      assert.ok(preview.toString().startsWith('%PDF'))
      await action('approve', admin)
      await action('save-invoice', admin, {
        items: [{ description: 'Inspection', quantity: 2, unitPrice: 125.55 }],
        currency: 'GHS',
        taxRate: 15,
        paymentDetails: 'Test bank',
        date: '2026-12-19',
        dueDate: '2027-01-18',
      })
      await action('invoice', admin)
      detail = (await request('claims/' + claimId, 'GET', undefined, client))
        .result
      assert.equal(detail.invoice.total, 288.77)
      assert.equal(detail.findings, null)
      assert.equal(detail.revisions.length, 0)
      assert.ok(
        (
          await request(
            'claims/' + claimId + '/invoice.pdf',
            'GET',
            undefined,
            client,
          )
        ).result
          .toString()
          .startsWith('%PDF'),
      )
      rejectDocumentMail = true
      await action('deliver', admin, {}, 502)
      assert.equal(
        await Delivery.countDocuments({ claim: claimId, status: 'failed' }),
        1,
      )
      assert.equal(
        (await request('claims/' + claimId, 'GET', undefined, admin)).result
          .claim.status,
        STATUS[8],
      )
      rejectDocumentMail = false
      await action('deliver', admin)
      assert.equal(
        await Delivery.countDocuments({ claim: claimId, status: 'sent' }),
        1,
      )
      assert.ok(
        mail.some(
          (m) => m.includes('application/pdf') && m.includes('client@oem.test'),
        ),
      )
      await action('payment', admin, {
        paymentStatus: 'Partially paid',
        paidAmount: 100,
      })
      const partial = (await request('dashboard', 'GET', undefined, admin))
        .result
      assert.ok(Math.abs(partial.outstanding.GHS - 188.77) < 0.001)
      await action('payment', admin, { paymentStatus: 'Paid' })
      await action('complete', admin)
      assert.equal(await ReportRevision.countDocuments({ claim: claimId }), 5)
      assert.ok((await ActivityLog.countDocuments({ claim: claimId })) >= 12)
      const notices = (await request('notifications', 'GET', undefined, client))
        .result
      assert.ok(notices.unread > 0)
      await request('notifications/all', 'PATCH', undefined, client)
      assert.equal(
        (await request('notifications', 'GET', undefined, client)).result
          .unread,
        0,
      )
      assert.equal(
        (await request('documents', 'GET', undefined, client)).result.documents
          .length,
        1,
      )
      if (process.env.RUN_BROWSER_TESTS === '1') {
        const { chromium } = await import('playwright')
        const browser = await chromium.launch({ headless: true })
        try {
          for (const [role, cookie] of [
            ['admin', admin],
            ['secretary', secretary],
            ['surveyor', surveyor],
            ['client', client],
          ]) {
            const context = await browser.newContext({
              viewport: { width: 1440, height: 900 },
            })
            const page = await context.newPage()
            const errors: string[] = []
            page.on('pageerror', (error) => errors.push(error.message))
            if (role === 'admin') {
              await page.goto(origin + '/account/login')
              await page.getByLabel('Email address').fill('admin@oem.test')
              await page.getByLabel('Password', { exact: true }).fill(pass)
              await page
                .getByRole('button', { name: 'Sign in', exact: true })
                .click()
            } else {
              await context.addCookies([
                {
                  name: 'oem_session',
                  value: cookie.split('=')[1],
                  url: origin,
                  httpOnly: true,
                },
              ])
              await page.goto(origin + '/portal')
            }
            await page.getByRole('heading', { name: /Welcome,/ }).waitFor()
            await page
              .getByRole('heading', { name: 'Claims by status' })
              .waitFor()
            assert.ok(
              await page.evaluate(
                () =>
                  document.documentElement.scrollWidth <= window.innerWidth + 1,
              ),
              'desktop overflow ' + role,
            )
            if (process.env.BROWSER_SCREENSHOT_DIR)
              await page.screenshot({
                path:
                  process.env.BROWSER_SCREENSHOT_DIR +
                  '/' +
                  role +
                  '-desktop.png',
              })
            await page
              .getByRole('button', {
                name: role === 'client' ? 'My survey requests' : 'Claims',
                exact: true,
              })
              .click()
            await page
              .getByRole('button', { name: 'Open', exact: true })
              .first()
              .click()
            await page
              .getByRole('heading', { name: 'Supporting documents' })
              .waitFor()
            await page
              .getByRole('button', { name: 'Preview', exact: true })
              .first()
              .click()
            await page.getByRole('dialog').waitFor()
            await page.getByRole('button', { name: 'Close dialog' }).click()
            await page.setViewportSize({ width: 390, height: 844 })
            await page.getByRole('button', { name: 'Open navigation' }).click()
            await page
              .getByRole('button', { name: 'Overview', exact: true })
              .click()
            await page.getByRole('heading', { name: /Welcome,/ }).waitFor()
            await page.locator('.p-sidebar').waitFor({ state: 'hidden' })
            assert.ok(
              await page.evaluate(
                () =>
                  document.documentElement.scrollWidth <= window.innerWidth + 1,
              ),
              'mobile overflow ' + role,
            )
            if (process.env.BROWSER_SCREENSHOT_DIR)
              await page.screenshot({
                path:
                  process.env.BROWSER_SCREENSHOT_DIR +
                  '/' +
                  role +
                  '-mobile.png',
              })
            assert.deepEqual(errors, [], 'browser errors ' + role)
            await context.close()
          }
          const page = await browser.newPage({
            viewport: { width: 390, height: 844 },
          })
          await page.route('https://images.unsplash.com/**', (route) =>
            route.abort(),
          )
          await page.goto(origin)
          await page.getByRole('button', { name: 'Open navigation' }).click()
          await page.getByRole('link', { name: 'Client portal' }).click()
          await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
          assert.ok(
            await page.evaluate(
              () =>
                document.documentElement.scrollWidth <= window.innerWidth + 1,
            ),
            'mobile account overflow',
          )
          await page.close()
        } finally {
          await browser.close()
        }
      }
      await request('auth/forgot', 'POST', { email: 'client@oem.test' })
      await request('auth/reset', 'POST', {
        token: await tokenFor('client@oem.test', 'reset'),
        password: 'NewPassword-12345',
      })
      await request('auth/me', 'GET', undefined, client, 401)
      client = await login('client@oem.test', 'NewPassword-12345')
      await request('auth/logout', 'POST', {}, client)
      await request('auth/me', 'GET', undefined, client, 401)
      const protectedPage = await fetch(origin + '/portal', {
        redirect: 'manual',
      })
      assert.equal(protectedPage.status, 307)
      for (const path of [
        '/',
        '/about',
        '/services',
        '/process',
        '/contact',
        '/privacy',
        '/account/login',
      ])
        assert.equal((await fetch(origin + path)).status, 200)
    } finally {
      if (child && child.exitCode === null) {
        child.kill()
        await once(child, 'exit').catch(() => {})
      }
      await mongoose.disconnect()
      await new Promise<void>((resolve) => smtp.close(() => resolve()))
      await mongo.stop()
    }
  },
)
