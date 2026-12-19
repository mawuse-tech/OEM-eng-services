import { z } from 'zod'
import { NextResponse } from 'next/server'
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function invariant(
  condition: unknown,
  status: number,
  message: string,
): asserts condition {
  if (!condition) throw new HttpError(status, message)
}
export function id(value: string) {
  invariant(/^[a-f0-9]{24}$/i.test(value), 400, 'Invalid resource ID.')
  return value
}
export const string = (max = 200) => z.string().trim().max(max)
export const required = (max = 200) =>
  string(max).min(1, 'This field is required.')
export const email = z.string().trim().toLowerCase().email().max(254)
export const password = z
  .string()
  .min(12, 'Use at least 12 characters.')
  .refine(
    (value) => Buffer.byteLength(value) <= 72,
    'Password must be at most 72 UTF-8 bytes.',
  )
async function boundedBody(request: Request, maximum: number) {
  invariant(
    Number(request.headers.get('content-length') || 0) <= maximum,
    413,
    'Request is too large.',
  )
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maximum) {
          await reader.cancel()
          throw new HttpError(413, 'Request is too large.')
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }
  }
  return Buffer.concat(chunks, size)
}
export async function multipart(request: Request, maximum: number) {
  const type = request.headers.get('content-type') || ''
  invariant(
    type.startsWith('multipart/form-data'),
    400,
    'Expected a multipart form.',
  )
  const body = await boundedBody(request, maximum)
  try {
    return await new Response(new Uint8Array(body), {
      headers: { 'Content-Type': type },
    }).formData()
  } catch {
    throw new HttpError(400, 'Invalid multipart form.')
  }
}
export async function json<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  let body: unknown
  try {
    body = JSON.parse((await boundedBody(request, 256000)).toString('utf8'))
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(400, 'Invalid JSON.')
  }
  return schema.parse(body)
}
export function errorResponse(error: unknown) {
  if (error instanceof HttpError)
    return NextResponse.json({ error: error.message }, { status: error.status })
  if (error instanceof z.ZodError)
    return NextResponse.json(
      {
        error: error.issues
          .map((i) => i.path.join('.') + ' ' + i.message)
          .join('; '),
      },
      { status: 400 },
    )
  if ((error as { code?: number })?.code === 11000)
    return NextResponse.json(
      { error: 'This record already exists. Refresh and try again.' },
      { status: 409 },
    )
  console.error(
    'API request failed',
    error instanceof Error ? error.name : 'unknown',
  )
  return NextResponse.json(
    { error: 'The service is temporarily unavailable. Please try again.' },
    { status: 500 },
  )
}
export function checkOrigin(request: Request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return
  const origin = request.headers.get('origin')
  const expected = new URL(process.env.APP_URL || request.url).origin
  invariant(origin === expected, 403, 'Invalid request origin.')
}
