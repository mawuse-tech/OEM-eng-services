import { NextRequest, NextResponse, after } from 'next/server'
import { z } from 'zod'
import { connectDB } from '@/server/db'
import { models } from '@/server/models'
import {
  checkOrigin,
  errorResponse,
  invariant,
  json,
  multipart,
  HttpError,
} from '@/server/http'
import { allow, authRoute, getActor, rateLimit } from '@/server/auth'
import {
  claimDetails,
  createClaim,
  documentPDF,
  listClaims,
  mutateClaim,
  settings,
} from '@/server/claims'
import {
  createStaff,
  dashboard,
  listUsers,
  listDocuments,
  markNotifications,
  notifications,
  updateSettings,
  updateUser,
} from '@/server/management'
import { changeAttachment, download, upload } from '@/server/uploads'
import { prepareFile, MAX_FILE_SIZE } from '@/server/file-data'
import { flushNotifications, sendMail } from '@/server/mail'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
let initialized: Promise<unknown> | undefined
async function handler(
  request: NextRequest,
  { params }: { params: Promise<{ segments: string[] }> },
) {
  try {
    const [resource, key, action] = (await params).segments
    const method = request.method,
      query = request.nextUrl.searchParams
    if (resource === 'jobs' && key === 'email' && method === 'POST') {
      invariant(
        process.env.JOB_SECRET &&
          request.headers.get('authorization') ===
            'Bearer ' + process.env.JOB_SECRET,
        401,
        'Unauthorized.',
      )
      await connectDB()
      await flushNotifications(25)
      return NextResponse.json({ message: 'Notification queue processed.' })
    }
    checkOrigin(request)
    if (resource === 'contact' && method === 'POST') {
      invariant(
        Number(request.headers.get('content-length') || 0) < 32000,
        413,
        'Enquiry too large.',
      )
      const form = await multipart(request, 32000)
      invariant(!form.get('botcheck'), 400, 'Invalid enquiry.')
      const input = z
        .object({
          name: z.string().trim().min(1).max(200),
          email: z.email(),
          type: z.string().max(100),
          message: z.string().trim().min(1).max(5000),
        })
        .parse(Object.fromEntries(form))
      if (process.env.MONGODB_URI) {
        await connectDB()
        await rateLimit('contact:' + input.email, 5, 60)
        await rateLimit(
          'contact-ip:' +
            (request.headers
              .get('x-forwarded-for')
              ?.split(',')
              .at(-1)
              ?.trim() || 'unknown'),
          30,
          60,
        )
      }
      if (process.env.WEB3FORMS_ACCESS_KEY) {
        const forward = new FormData()
        for (const field of [
          'type',
          'name',
          'company',
          'email',
          'phone',
          'registration',
          'claim',
          'date',
          'location',
          'message',
        ])
          forward.set(field, String(form.get(field) || '').slice(0, 5000))
        forward.set('access_key', process.env.WEB3FORMS_ACCESS_KEY)
        forward.set('subject', 'New OEM website enquiry')
        forward.set('from_name', 'OEM Engineering Services website')
        const result = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          body: forward,
          signal: AbortSignal.timeout(15000),
        })
        const data = await result.json()
        invariant(result.ok && data.success, 502, 'Enquiry could not be sent.')
      } else {
        invariant(
          process.env.CONTACT_EMAIL,
          503,
          'Enquiry service is unavailable.',
        )
        const lines = [
          'type',
          'name',
          'company',
          'email',
          'phone',
          'registration',
          'claim',
          'date',
          'location',
          'message',
        ].map(
          (field) =>
            field + ': ' + String(form.get(field) || '').slice(0, 5000),
        )
        await sendMail(
          process.env.CONTACT_EMAIL,
          'OEM website enquiry',
          lines.join('\n'),
        )
      }
      return NextResponse.json({ success: true })
    }
    await connectDB()
    initialized ??= Promise.all(models.map((model) => model.init())).catch(
      (error) => {
        initialized = undefined
        throw error
      },
    )
    await initialized
    if (resource === 'auth') return await authRoute(request, key)
    const actor = await getActor(request)
    if (resource === 'documents' && method === 'GET')
      return NextResponse.json(await listDocuments(actor))
    if (resource === 'dashboard' && method === 'GET')
      return NextResponse.json(await dashboard(actor))
    if (resource === 'claims') {
      if (!key && method === 'GET')
        return NextResponse.json(await listClaims(actor, query))
      if (!key && method === 'POST') {
        allow(actor, 'client')
        let input: unknown
        let files: Awaited<ReturnType<typeof prepareFile>>[] = []
        if (
          request.headers.get('content-type')?.startsWith('multipart/form-data')
        ) {
          const form = await multipart(request, 5 * MAX_FILE_SIZE + 256000)
          const entries = form.getAll('files')
          invariant(
            entries.length <= 5,
            400,
            'Attach up to five files when submitting a request.',
          )
          try {
            input = JSON.parse(String(form.get('request') || ''))
          } catch {
            throw new HttpError(400, 'Invalid survey request.')
          }
          files = await Promise.all(entries.map(prepareFile))
        } else input = await json(request, z.unknown())
        const claim = await createClaim(actor, input, files)
        after(() => flushNotifications())
        return NextResponse.json({ claim }, { status: 201 })
      }
      if (key && !action && method === 'GET')
        return NextResponse.json(await claimDetails(actor, key))
      if (action === 'attachments' && method === 'POST')
        return NextResponse.json(await upload(actor, key, request), {
          status: 201,
        })
      if (
        (action === 'report.pdf' || action === 'invoice.pdf') &&
        method === 'GET'
      ) {
        const doc = await documentPDF(actor, key, action.split('.')[0])
        return new Response(new Uint8Array(doc.buffer), {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition':
              (query.get('download') === '1' ? 'attachment' : 'inline') +
              '; filename="' +
              doc.filename +
              '"',
            'Cache-Control': 'private, no-store',
            'X-Frame-Options': 'SAMEORIGIN',
          },
        })
      }
      if (key && action && method === 'POST') {
        const claim = await mutateClaim(
          actor,
          key,
          action,
          await json(request, z.unknown()),
        )
        after(() => flushNotifications())
        return NextResponse.json({ claim })
      }
    }
    if (resource === 'attachments' && key && !action) {
      if (method === 'GET') return await download(actor, key)
      if (method === 'DELETE')
        return NextResponse.json(await changeAttachment(actor, key))
      if (method === 'PATCH')
        return NextResponse.json(await changeAttachment(actor, key, request))
    }
    if (resource === 'users') {
      if (!key && method === 'GET')
        return NextResponse.json(await listUsers(actor, query))
      if (!key && method === 'POST')
        return NextResponse.json(
          await createStaff(actor, await json(request, z.unknown())),
          { status: 201 },
        )
      if (key && method === 'PATCH')
        return NextResponse.json(
          await updateUser(actor, key, await json(request, z.unknown())),
        )
    }
    if (resource === 'settings') {
      if (method === 'GET') {
        const cfg = await settings()
        return NextResponse.json(
          actor.role === 'admin' ? cfg : { categories: cfg.categories },
        )
      }
      if (method === 'PATCH')
        return NextResponse.json(
          await updateSettings(actor, await json(request, z.unknown())),
        )
    }
    if (resource === 'notifications') {
      if (method === 'GET') return NextResponse.json(await notifications(actor))
      if (method === 'PATCH')
        return NextResponse.json(
          await markNotifications(actor, key === 'all' ? undefined : key),
        )
    }
    if (resource === 'email-queue' && method === 'POST') {
      allow(actor, 'admin')
      await flushNotifications(25)
      return NextResponse.json({ message: 'Email queue processed.' })
    }
    throw new HttpError(404, 'Endpoint not found.')
  } catch (error) {
    return errorResponse(error)
  }
}
export const GET = handler
export const POST = handler
export const PATCH = handler
export const DELETE = handler
