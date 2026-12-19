import nodemailer from 'nodemailer'
import { Notification, User } from './models'

export async function sendMail(
  to: string,
  subject: string,
  text: string,
  attachments?: { filename: string; content: Buffer; contentType: string }[],
) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM)
    throw new Error('Email service is not configured')
  const port = Number(process.env.SMTP_PORT || 587)
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && process.env.SMTP_ALLOW_INSECURE !== 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  })
  const result = await transport.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject,
    text,
    attachments,
  })
  if (!result.accepted.length) throw new Error('Recipient was not accepted')
  return result.messageId
}
export async function flushNotifications(limit = 10) {
  for (let i = 0; i < limit; i++) {
    const now = new Date()
    const item = await Notification.findOneAndUpdate(
      {
        $or: [
          { emailStatus: 'pending' },
          { emailStatus: 'sending', lockedUntil: { $lt: now } },
          {
            emailStatus: 'failed',
            lockedUntil: { $lt: now },
            attempts: { $lt: 5 },
          },
        ],
      },
      {
        $set: {
          emailStatus: 'sending',
          lockedUntil: new Date(Date.now() + 120_000),
        },
        $inc: { attempts: 1 },
      },
      { new: true, sort: { createdAt: 1 } },
    )
    if (!item) break
    try {
      const user = await User.findById(item.user)
      if (!user?.active) throw new Error('Account unavailable')
      await sendMail(
        user.email,
        'OEM Engineering Services — ' + item.title,
        item.message +
          '\n\nOpen your portal: ' +
          process.env.APP_URL +
          '/portal',
      )
      await Notification.updateOne(
        { _id: item._id, attempts: item.attempts },
        {
          $set: { emailStatus: 'sent', emailedAt: new Date(), emailError: '' },
        },
      )
    } catch {
      await Notification.updateOne(
        { _id: item._id, attempts: item.attempts },
        {
          $set: {
            emailStatus: 'failed',
            emailError: 'Email could not be sent',
            lockedUntil: new Date(Date.now() + 60_000 * 2 ** item.attempts),
          },
        },
      )
    }
  }
}
