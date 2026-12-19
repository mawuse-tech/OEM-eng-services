import { About, Services, Process, Contact, Privacy } from '../../../PublicSite'
import { notFound } from 'next/navigation'
const pages = {
  about: About,
  services: Services,
  process: Process,
  contact: Contact,
  privacy: Privacy,
}
const titles = {
  about: 'About Us',
  services: 'Services',
  process: 'Our Process',
  contact: 'Contact Us',
  privacy: 'Privacy Policy',
}
export function generateStaticParams() {
  return Object.keys(pages).map((page) => ({ page }))
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ page: string }>
}) {
  const { page } = await params
  return { title: titles[page as keyof typeof titles] || 'Page not found' }
}
export default async function Page({
  params,
}: {
  params: Promise<{ page: string }>
}) {
  const { page } = await params
  const Component = pages[page as keyof typeof pages]
  if (!Component) notFound()
  return <Component />
}
