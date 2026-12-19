import PDFDocument from 'pdfkit'
import { DEFAULT_SETTINGS } from '@/lib/domain'
export type DocumentContext = {
  company: typeof DEFAULT_SETTINGS
  client: {
    name: string
    email: string
    phone: string
    company?: string
    address?: string
  }
  reference: string
  registration: string
  category: string
}
const money = (value: number, currency: string) =>
  currency +
  ' ' +
  value.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
function pdf(
  title: string,
  context: DocumentContext,
  draw: (doc: PDFKit.PDFDocument) => void,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      bufferPages: true,
      info: { Title: title, Author: context.company.companyName },
    })
    const chunks: Buffer[] = []
    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    const { company, client } = context
    doc
      .fillColor('#102941')
      .font('Helvetica-Bold')
      .fontSize(24)
      .text(company.companyName)
    doc
      .fillColor('#647383')
      .font('Helvetica')
      .fontSize(10)
      .text(
        [company.companyAddress, company.companyEmail, company.companyPhone]
          .filter(Boolean)
          .join(' | '),
      )
    doc
      .moveDown()
      .strokeColor('#dc7c36')
      .lineWidth(2)
      .moveTo(48, doc.y)
      .lineTo(547, doc.y)
      .stroke()
      .moveDown()
    doc.fillColor('#102941').font('Helvetica-Bold').fontSize(21).text(title)
    doc
      .moveDown(0.5)
      .font('Helvetica')
      .fontSize(11)
      .text('Claim reference: ' + context.reference)
      .text('Vehicle: ' + context.registration)
      .text('Service: ' + context.category)
    doc
      .moveDown(0.5)
      .font('Helvetica-Bold')
      .text('Client')
      .font('Helvetica')
      .text(
        [
          client.name,
          client.company,
          client.address,
          client.email,
          client.phone,
        ]
          .filter(Boolean)
          .join('\n'),
      )
      .moveDown()
    draw(doc)
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      const bottom = doc.page.margins.bottom
      doc.page.margins.bottom = 0
      doc
        .fillColor('#647383')
        .font('Helvetica')
        .fontSize(9)
        .text(
          company.companyName + '  |  ' + (i + 1) + ' / ' + range.count,
          48,
          doc.page.height - 28,
          { align: 'right', lineBreak: false, width: 499 },
        )
      doc.page.margins.bottom = bottom
    }
    doc.end()
  })
}
export function reportPDF(report: any, context: DocumentContext) {
  return pdf(report.title, context, (doc) => {
    const sections = [
      ['Introduction', report.introduction],
      ['Findings', report.findings],
      ['Observations', report.observations],
      ['Assessment', report.assessment],
      ['Recommendations', report.recommendations],
      ['Additional notes', report.footer],
    ]
    for (const [label, value] of sections)
      if (value) {
        doc.fillColor('#102941').font('Helvetica-Bold').fontSize(13).text(label)
        doc
          .font('Helvetica')
          .fontSize(11)
          .fillColor('#26394a')
          .text(value, { lineGap: 3 })
          .moveDown()
      }
    if (report.approvedAt)
      doc
        .fontSize(10)
        .text(
          'Approved: ' +
            new Date(report.approvedAt).toLocaleDateString('en-GH'),
        )
  })
}
export function invoicePDF(invoice: any, context: DocumentContext) {
  return pdf('Invoice ' + invoice.number, context, (doc) => {
    doc
      .text(
        'Invoice date: ' + new Date(invoice.date).toISOString().slice(0, 10),
      )
      .text('Due date: ' + new Date(invoice.dueDate).toISOString().slice(0, 10))
      .text('Payment status: ' + invoice.paymentStatus)
      .moveDown()
    doc
      .font('Helvetica-Bold')
      .text('Service / quantity × unit price / amount')
      .moveDown(0.5)
      .font('Helvetica')
    for (const item of invoice.items)
      doc
        .text(item.description)
        .fillColor('#647383')
        .text(
          item.quantity +
            ' × ' +
            money(item.unitPrice, invoice.currency) +
            '     ' +
            money(
              Math.round(item.quantity * Math.round(item.unitPrice * 100)) /
                100,
              invoice.currency,
            ),
          { align: 'right' },
        )
        .fillColor('#102941')
        .moveDown(0.5)
    doc
      .moveDown()
      .text('Subtotal: ' + money(invoice.subtotal, invoice.currency), {
        align: 'right',
      })
      .text(
        'Tax (' +
          invoice.taxRate +
          '%): ' +
          money(invoice.tax, invoice.currency),
        { align: 'right' },
      )
      .font('Helvetica-Bold')
      .fontSize(15)
      .text('Total: ' + money(invoice.total, invoice.currency), {
        align: 'right',
      })
      .moveDown()
    doc
      .font('Helvetica')
      .fontSize(11)
      .text(
        'Amount paid: ' +
          money(
            invoice.paymentStatus === 'Paid'
              ? invoice.total
              : invoice.paidAmount || 0,
            invoice.currency,
          ),
        { align: 'right' },
      )
      .text(
        'Balance due: ' +
          money(
            invoice.paymentStatus === 'Paid'
              ? 0
              : Math.max(0, invoice.total - (invoice.paidAmount || 0)),
            invoice.currency,
          ),
        { align: 'right' },
      )
      .moveDown()
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Payment details')
      .font('Helvetica')
      .text(invoice.paymentDetails || 'Contact OEM for payment instructions.')
  })
}
