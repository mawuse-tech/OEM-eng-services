import mongoose from 'mongoose'
import { Attachment } from './models'
import { getClaim, log } from './claims'
import { type Actor } from './auth'
import { invariant, id, multipart } from './http'
import { canModifyAttachment, canUploadAttachment } from '@/lib/domain'
import { prepareFile, MAX_FILE_SIZE } from './file-data'
async function attachmentForm(request: Request) {
  invariant(
    Number(request.headers.get('content-length') || 0) <= MAX_FILE_SIZE + 65536,
    413,
    'Maximum file size is 8 MB.',
  )
  return multipart(request, MAX_FILE_SIZE + 65536)
}
export async function upload(actor: Actor, claimId: string, request: Request) {
  const form = await attachmentForm(request)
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
      canUploadAttachment(actor.role, claim.status, kind),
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
export async function changeAttachment(
  actor: Actor,
  attachmentId: string,
  replacement?: Request,
) {
  const file = replacement
    ? await prepareFile((await attachmentForm(replacement)).get('file'))
    : undefined
  return mongoose.connection.transaction(async (session) => {
    const attachment = await Attachment.findById(id(attachmentId)).session(
      session,
    )
    invariant(attachment, 404, 'Attachment not found.')
    const claim = await getClaim(actor, String(attachment.claim), session)
    invariant(
      actor.role !== 'client' || attachment.kind === 'request',
      404,
      'Attachment not found.',
    )
    invariant(
      canModifyAttachment(
        actor.role,
        claim.status,
        attachment.kind,
        String(attachment.uploadedBy) === String(actor._id),
      ),
      403,
      'This attachment cannot be changed.',
    )
    claim.updatedAt = new Date()
    claim.markModified('updatedAt')
    await claim.save({ session })
    const filename = attachment.filename
    if (file) {
      attachment.set({ ...file, uploadedBy: actor._id })
      await attachment.save({ session })
    } else {
      await Attachment.deleteOne({ _id: attachment._id }, { session })
    }
    await log(
      actor,
      file ? 'Attachment replaced' : 'Attachment removed',
      claim,
      session,
      file ? filename + ' → ' + file.filename : filename,
      attachment.kind === 'findings' ? 'staff' : 'all',
    )
    return { message: file ? 'Attachment replaced.' : 'Attachment removed.' }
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
