import { z } from 'zod'
import { required, string } from './http'
const date = z.iso.date()
export const requestSchema = z.object({
  category: required(),
  registration: required(80),
  incidentDate: date,
  location: required(),
  externalReference: string().default(''),
  description: required(10000),
})
export const findingsSchema = z.object({
  findings: string(20000),
  observations: string(20000),
  assessment: string(20000),
  recommendations: string(20000),
})
export const reportSchema = findingsSchema.extend({
  title: required(),
  introduction: string(10000),
  footer: string(5000),
})
export const invoiceSchema = z
  .object({
    items: z
      .array(
        z.object({
          description: required(500),
          quantity: z.number().finite().min(0.01).max(100000),
          unitPrice: z.number().finite().min(0).max(100000000),
        }),
      )
      .min(1)
      .max(100),
    currency: z.string().regex(/^[A-Z]{3}$/),
    taxRate: z.number().min(0).max(100),
    paymentDetails: string(5000),
    date,
    dueDate: date,
  })
  .refine((v) => v.dueDate >= v.date, {
    message: 'Due date must be on or after invoice date.',
  })
export const settingsSchema = z.object({
  companyName: required(),
  companyAddress: string(1000),
  companyEmail: z.email(),
  companyPhone: string(100),
  currency: z.string().regex(/^[A-Z]{3}$/),
  taxRate: z.number().min(0).max(100),
  paymentDetails: string(5000),
  paymentTermsDays: z.number().int().min(0).max(365),
  claimPrefix: z.string().regex(/^[A-Z0-9-]{1,12}$/),
  invoicePrefix: z.string().regex(/^[A-Z0-9-]{1,12}$/),
  categories: z.array(required()).min(1).max(50),
  servicePrices: z
    .array(
      z.object({
        description: required(500),
        unitPrice: z.number().min(0).max(100000000),
      }),
    )
    .max(100)
    .default([]),
  reportTitle: required(),
  reportIntroduction: string(10000),
  reportFooter: string(5000),
})
