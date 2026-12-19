import mongoose from 'mongoose'

let connection: Promise<typeof mongoose> | undefined
export async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing')
  if (mongoose.connection.readyState === 1) return mongoose
  connection ??= mongoose
    .connect(process.env.MONGODB_URI, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 8000,
    })
    .catch((error) => {
      connection = undefined
      throw error
    })
  return connection
}
