import { invariant } from './http'
export const MAX_FILE_SIZE = 8 * 1024 * 1024
function mimeOf(buffer: Buffer) {
  if (buffer.subarray(0, 5).toString() === '%PDF-') return 'application/pdf'
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))
    return 'image/jpeg'
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'image/png'
  if (
    buffer.subarray(0, 4).toString() === 'RIFF' &&
    buffer.subarray(8, 12).toString() === 'WEBP'
  )
    return 'image/webp'
  return ''
}
export type FileData = {
  filename: string
  mime: string
  size: number
  data: Buffer
}
export async function prepareFile(
  file: FormDataEntryValue | null,
): Promise<FileData> {
  invariant(
    file instanceof File && file.size > 0 && file.size <= MAX_FILE_SIZE,
    400,
    'Provide a file up to 8 MB.',
  )
  const data = Buffer.from(await file.arrayBuffer()),
    mime = mimeOf(data)
  invariant(mime, 400, 'Only PDF, JPEG, PNG and WebP files are supported.')
  const filename =
    file.name.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(-150) || 'attachment'
  return { filename, mime, size: file.size, data }
}
