import mongoose from 'mongoose'
import { Attachment } from './models'
import { getClaim, log } from './claims'
import { type Actor } from './auth'
import { invariant, id, multipart } from './http'
import { STATUS } from '@/lib/domain'
import { prepareFile, MAX_FILE_SIZE } from './file-data'
export async function upload(actor: Actor, claimId: string, request: Request) {
  invariant(
    Number(request.headers.get('content-length') || 0) <= MAX_FILE_SIZE + 65536,
    413,
    'Maximum file size is 8 MB.',
  )
  const form = await multipart(request, MAX_FILE_SIZE + 65536)
  const file = await prepareFile(form.get('file'))
  return mongoose.connection.transaction(async (session) => {
    const claim = await getClaim(actor, claimId, session)
    const kind = form.get('kind')
    invariant(
      kind === 'request' || kind === 'findings',
      400,
      'Invalid attachment type.',
    )
    invariant(
      kind === 'request'
        ? ['client', 'admin', 'secretary'].includes(actor.role) &&
            [STATUS[0], STATUS[1], STATUS[2], STATUS[3]].includes(claim.status)
        : ['surveyor', 'admin'].includes(actor.role) &&
            [STATUS[3], STATUS[6]].includes(claim.status),
      403,
      'Uploads are unavailable at this stage.',
    )
    claim.updatedAt = new Date()
    claim.markModified('updatedAt')
    await claim.save({ session })
    invariant(
      (await Attachment.countDocuments({ claim: claim._id }).session(session)) <
        50,
      400,
      'This claim has reached its attachment limit.',
    )
    const [attachment] = await Attachment.create(
      [
        {
          claim: claim._id,
          uploadedBy: actor._id,
          kind,
          ...file,
        },
      ],
      { session },
    )
    await log(
      actor,
      'Attachment uploaded',
      claim,
      session,
      file.filename,
      kind === 'findings' ? 'staff' : 'all',
    )
    return {
      _id: attachment._id,
      filename: file.filename,
      mime: file.mime,
      size: file.size,
    }
  })
}
export async function download(actor: Actor, attachmentId: string) {
  const file = await Attachment.findById(id(attachmentId)).select('+data')
  invariant(file, 404, 'Attachment not found.')
  await getClaim(actor, String(file.claim))
  invariant(
    actor.role !== 'client' || file.kind === 'request',
    404,
    'Attachment not found.',
  )
  return new Response(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.mime,
      'Content-Disposition': 'attachment; filename="' + file.filename + '"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
