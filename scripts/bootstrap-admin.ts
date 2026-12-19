import nextEnv from '@next/env'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { connectDB } from '../src/server/db'
import { User, ActivityLog, Counter, models } from '../src/server/models'
import { email, password, required } from '../src/server/http'
nextEnv.loadEnvConfig(process.cwd())
async function main() {
  const name = required().parse(process.env.BOOTSTRAP_ADMIN_NAME)
  const address = email.parse(process.env.BOOTSTRAP_ADMIN_EMAIL)
  const secret = password.parse(process.env.BOOTSTRAP_ADMIN_PASSWORD)
  await connectDB()
  await Promise.all(models.map((model) => model.init()))
  if (await User.exists({ role: 'admin' }))
    throw new Error('An admin account already exists.')
  const passwordHash = await bcrypt.hash(secret, 12)
  await mongoose.connection.transaction(async (session) => {
    // The unique counter makes the one-time operation safe under concurrent invocations.
    await Counter.create([{ key: 'bootstrap-admin', value: 1 }], { session })
    const [admin] = await User.create(
      [
        {
          name,
          email: address,
          passwordHash,
          role: 'admin',
          verifiedAt: new Date(),
        },
      ],
      { session },
    )
    await ActivityLog.create(
      [
        {
          actor: admin._id,
          action: 'Initial administrator created',
          visibility: 'admin',
        },
      ],
      { session },
    )
  })
  console.log(
    'Administrator created. Remove BOOTSTRAP_ADMIN_PASSWORD from your environment.',
  )
}
main()
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
