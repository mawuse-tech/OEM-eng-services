import { useEffect, useState } from 'react'
import onstraction from './assets/onstraction.png'
import aboutTruck from './assets/truck_landscape_1800x1200.jpg'
import './App.css'

const services = [
  {
    n: '01',
    title: 'Motor vehicle accident inspection',
    text: 'A structured inspection of a vehicle following an incident, with observations recorded for the agreed scope.',
    icon: '⌖',
  },
  {
    n: '02',
    title: 'Vehicle damage assessment',
    text: 'Clear descriptions of visible damage to help claims teams understand the condition presented for review.',
    icon: '◈',
  },
  {
    n: '03',
    title: 'Motor claims support',
    text: 'Technical inspection findings prepared to support an insurer’s motor claims assessment process.',
    icon: '▤',
  },
  {
    n: '04',
    title: 'Technical inspection & documentation',
    text: 'Relevant vehicle details, damage notes and inspection observations assembled in a useful format.',
    icon: '⌕',
  },
  {
    n: '05',
    title: 'Photographic evidence',
    text: 'Organised photographs that document vehicle condition and support the written inspection findings.',
    icon: '▣',
  },
  {
    n: '06',
    title: 'Repair scope & cost assessment',
    text: 'Assessment of repair scope and related costs, subject to the agreed service scope for each engagement.',
    icon: '＋',
  },
]
const steps = [
  [
    '01',
    'Assessment request',
    'Share the incident, vehicle and contact details available for the case.',
  ],
  [
    '02',
    'Inspection coordination',
    'We coordinate the inspection arrangements with the relevant parties.',
  ],
  [
    '03',
    'Inspect & document',
    'Vehicle condition, relevant damage and supporting photographs are recorded.',
  ],
  [
    '04',
    'Report submission',
    'Findings are compiled and submitted through the agreed process.',
  ],
]
const faq = [
  [
    'What does OEM Engineering Services do?',
    'OEM provides vehicle accident inspection, damage assessment, technical documentation and reporting services to support motor claims assessment.',
  ],
  [
    'Does OEM inspect vehicles after accidents?',
    'Yes. Vehicle inspections can be requested and coordinated according to the case requirements and agreed arrangements.',
  ],
  [
    'Who can request an inspection?',
    'Insurance companies, claims teams, fleet operators, corporate vehicle owners and other organisations can enquire.',
  ],
  [
    'What information is needed?',
    'Useful details include the vehicle registration, incident date and location, a contact person and a brief incident description. An insurer or claim reference can be included where available.',
  ],
  [
    'Does OEM work with insurance companies?',
    'OEM is a technical service provider that works with insurers and motor claims departments. Enquire to discuss a suitable working arrangement.',
  ],
  [
    'What happens after an inspection?',
    'Inspection findings, photographs and relevant technical observations are compiled into a report and submitted to the relevant party through the agreed process.',
  ],
  [
    'Does OEM approve insurance claims?',
    'No. OEM provides technical findings to support the process. Claim decisions remain with the relevant insurer.',
  ],
]
const nav = [
  ['Home', '/'],
  ['About Us', '/about'],
  ['Services', '/services'],
  ['Our Process', '/process'],
  ['Contact Us', '/contact'],
]
const paths = {
  '/': 'Home',
  '/about': 'About Us',
  '/services': 'Services',
  '/process': 'Our Process',
  '/contact': 'Contact Us',
  '/privacy': 'Privacy Policy',
}
function go(path) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}
function Link({ to, children, className = '' }) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault()
          go(to)
        }
      }}
    >
      {children}
    </a>
  )
}
function ButtonLink({ to, children, light = false }) {
  return (
    <Link to={to} className={`button ${light ? 'button-light' : ''}`}>
      {children}
      <span aria-hidden="true">↗</span>
    </Link>
  )
}
function Header() {
  const [open, setOpen] = useState(false)
  return (
    <header className="header">
      <div className="topline">
        <div className="wrap topline-inner">
          <span>Vehicle inspection & technical reporting</span>
          <span>Professional support for motor claims</span>
        </div>
      </div>
      <div className="wrap navrow">
        <Link
          to="/"
          className="brand"
          aria-label="OEM Engineering Services home"
        >
          <span className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span>
            <b>OEM</b>
            <small>ENGINEERING SERVICES</small>
          </span>
        </Link>
        <button
          className="menu-toggle"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span />
          <span />
          <span />
        </button>
        <nav
          className={open ? 'nav open' : 'nav'}
          aria-label="Main navigation"
          onClick={(e) => {
            if (e.target.closest('a')) setOpen(false)
          }}
        >
          {nav.map(([label, path]) => (
            <Link
              key={path}
              to={path}
              className={window.location.pathname === path ? 'active' : ''}
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
          <ButtonLink to="/contact">Request an assessment</ButtonLink>
        </nav>
      </div>
    </header>
  )
}
function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-main">
        <div className="footer-about">
          <Link to="/" className="brand brand-white">
            <span className="brand-mark">
              <i />
              <i />
              <i />
            </span>
            <span>
              <b>OEM</b>
              <small>ENGINEERING SERVICES</small>
            </span>
          </Link>
          <p>
            Independent vehicle damage inspections and technical reporting to
            support informed motor claims assessment.
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          {nav.slice(0, 4).map(([l, p]) => (
            <Link key={p} to={p}>
              {l}
            </Link>
          ))}
          <Link to="/privacy">Privacy policy</Link>
        </div>
        <div>
          <h4>Services</h4>
          {services.slice(0, 4).map((s) => (
            <Link key={s.n} to="/services">
              {s.title}
            </Link>
          ))}
        </div>
        <div>
          <h4>Get in touch</h4>
          <p>Contact details to be confirmed.</p>
          <p className="muted">
            Add verified phone, email and office information before launch.
          </p>
          <ButtonLink to="/contact">Contact OEM</ButtonLink>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} OEM Engineering Services</span>
        <span>
          Vehicle inspection · Damage assessment · Technical reporting
        </span>
      </div>
    </footer>
  )
}
function Eyebrow({ children }) {
  return (
    <div className="eyebrow">
      <span />
      {children}
    </div>
  )
}
function SectionHead({ tag, title, body }) {
  return (
    <div className="section-head">
      <Eyebrow>{tag}</Eyebrow>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
    </div>
  )
}
function ServiceGrid({ limit }) {
  const rows = limit ? services.slice(0, limit) : services
  return (
    <div className="service-grid">
      {rows.map((s) => (
        <article className="service-card" key={s.n}>
          <div className="service-top">
            <span className="service-icon" aria-hidden="true">
              {s.icon}
            </span>
            <span className="service-number">{s.n}</span>
          </div>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          <Link to="/services" className="text-link">
            Explore service <span>↗</span>
          </Link>
        </article>
      ))}
    </div>
  )
}
function Steps() {
  return (
    <div className="steps">
      {steps.map(([n, t, d]) => (
        <article className="step" key={n}>
          <span className="step-no">{n}</span>
          <div>
            <h3>{t}</h3>
            <p>{d}</p>
          </div>
        </article>
      ))}
    </div>
  )
}
function Cta({
  title = 'Let’s discuss your inspection requirements',
  text = 'Talk with OEM about vehicle assessments, claims support or an insurance partnership.',
  button = 'Start a conversation',
}) {
  return (
    <section className="cta-band">
      <div className="wrap cta-inner">
        <div>
          <Eyebrow>WORK WITH OEM</Eyebrow>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <ButtonLink to="/contact">{button}</ButtonLink>
      </div>
    </section>
  )
}
function Hero({ label, title, copy, image = true }) {
  return (
    <section className={`hero ${image ? 'hero-image' : ''}`}>
      <div className="hero-shade" />
      <div className="wrap hero-content">
        <Eyebrow>{label}</Eyebrow>
        <h1>{title}</h1>
        <p>{copy}</p>
        <div className="hero-actions">
          <ButtonLink to="/contact">Request an assessment</ButtonLink>
          <Link to="/services" className="button button-outline">
            Explore our services <span>↓</span>
          </Link>
        </div>
        <div className="hero-note">
          <span className="note-line" />
          Technical observations. Clear reporting.
        </div>
      </div>
      <div className="hero-caption">
        <span>INSPECTION · DOCUMENTATION · REPORTING</span>
        <span>01 / 04</span>
      </div>
    </section>
  )
}
function Home() {
  return (
    <>
      <Hero
        label="VEHICLE INSPECTION & MOTOR CLAIMS SUPPORT"
        title={
          <>
            Independent vehicle damage assessment.
            <br />
            <em>Clearer claims decisions.</em>
          </>
        }
        copy="OEM Engineering Services provides structured vehicle inspections and technical reports to support insurance motor claims assessment."
      />
      <section className="intro-section section-pad">
        <div className="wrap intro-grid">
          <div className="intro-visual">
            <img
              src="https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1100&q=85"
              alt="Automotive technician examining a vehicle in a workshop"
              loading="lazy"
            />
            <div className="image-tag">
              <b>OEM</b>
              <span>INSPECTION & REPORTING</span>
            </div>
          </div>
          <div className="intro-copy">
            <Eyebrow>WHO WE ARE</Eyebrow>
            <h2>Technical insight for the moments that matter.</h2>
            <p>
              When a vehicle is involved in an accident, clear and relevant
              information helps claims teams assess what comes next. OEM records
              visible damage and technical observations in a structured report
              for the insurer or client.
            </p>
            <p>
              We work as a technical service provider. Insurance coverage and
              claim decisions remain with the relevant insurer.
            </p>
            <Link to="/about" className="text-link">
              Discover OEM <span>↗</span>
            </Link>
          </div>
        </div>
      </section>
      <section className="services-section section-pad">
        <div className="wrap">
          <SectionHead
            tag="OUR SERVICES"
            title="Inspection expertise, documented with care."
            body="Practical inspection and documentation services for insurers, fleet operators and organisations managing vehicle claims."
          />
          <ServiceGrid limit={3} />
          <div className="center-link">
            <Link to="/services" className="button button-dark">
              View all services <span>↗</span>
            </Link>
          </div>
        </div>
      </section>
      <section className="commit-section section-pad">
        <div className="wrap commit-grid">
          <div>
            <Eyebrow>OUR APPROACH</Eyebrow>
            <h2>Good assessments begin with good evidence.</h2>
            <p className="lead">
              A consistent, considered approach to every inspection and report.
            </p>
            <ButtonLink to="/about" light>
              How we work
            </ButtonLink>
          </div>
          <div className="commit-list">
            {[
              [
                '01',
                'Evidence-led observations',
                'Documenting what can be seen and relevant to the agreed inspection scope.',
              ],
              [
                '02',
                'Clear technical reporting',
                'Presenting observations in a structured, readable format.',
              ],
              [
                '03',
                'Professional coordination',
                'Working with insurers, vehicle owners and other relevant parties.',
              ],
              [
                '04',
                'Careful documentation',
                'Recording damage descriptions and photographic evidence with attention to detail.',
              ],
            ].map((x) => (
              <article key={x[0]}>
                <span>{x[0]}</span>
                <div>
                  <h3>{x[1]}</h3>
                  <p>{x[2]}</p>
                </div>
                <b>↗</b>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="process-section section-pad">
        <div className="wrap">
          <SectionHead
            tag="HOW IT WORKS"
            title="A clear path from request to report."
            body="Our process is coordinated around the case and the arrangements agreed with the client."
          />
          <Steps />
          <div className="center-link">
            <Link to="/process" className="text-link">
              See the complete process <span>↗</span>
            </Link>
          </div>
        </div>
      </section>
      <section className="partner-section">
        <div className="partner-image">
          <img
            src={onstraction}
            alt="Two engineers reviewing documents beside heavy equipment at a worksite"
            loading="lazy"
          />
        </div>
        <div className="partner-copy">
          <Eyebrow>FOR INSURERS & CLAIMS TEAMS</Eyebrow>
          <h2>Reliable technical support for motor claims.</h2>
          <p>
            OEM helps insurers obtain documented vehicle condition findings
            through coordinated inspections and clear technical reporting. Our
            role is to support the assessment workflow with relevant
            observations and evidence.
          </p>
          <ButtonLink to="/contact" light>
            Discuss an insurance partnership
          </ButtonLink>
        </div>
      </section>
      <section className="insurance-partners section-pad">
        <div className="wrap">
          <SectionHead
            tag="INSURANCE PARTNERS"
            title="Working with insurers across Ghana."
            body="OEM supports motor claims work with these insurance partners."
          />
          <div className="insurance-partner-list">
            {[
              [
                'SUNU Assurances Ghana',
                'sunu.png',
                'https://www.sunuassurancesghana.com/',
              ],
              [
                'Prime Insurance Company Limited',
                'prime.png',
                'https://www.primeinsuranceghana.com/',
              ],
              [
                'Phoenix Insurance Company Ghana Limited',
                'phoenix.jpg',
                'https://phoenixinsurancegh.com/',
              ],
              [
                'Coronation Insurance Ghana',
                'coronation.png',
                'https://coronation.com.gh/',
              ],
              [
                'Loyalty Insurance Company Ltd.',
                'loyalty.png',
                'https://loyaltyinsurancegh.com/',
              ],
            ].map(([name, logo, url]) => (
              <a
                className={`insurance-partner ${logo === 'loyalty.png' ? 'insurance-partner-loyalty' : ''}`}
                href={url}
                target="_blank"
                rel="noreferrer"
                key={name}
              >
                <img
                  src={`/partners/${logo}`}
                  alt={`${name} logo`}
                  loading="lazy"
                />
                <span className="insurance-partner-name">{name}</span>
                <b aria-hidden="true">↗</b>
              </a>
            ))}
          </div>
        </div>
      </section>
      <section className="audience-section section-pad">
        <div className="wrap audience-grid">
          <div>
            <Eyebrow>WHO WE WORK WITH</Eyebrow>
            <h2>Support for the people managing vehicle incidents.</h2>
          </div>
          <div className="audiences">
            {[
              'Insurance companies & claims departments',
              'Fleet operators & corporate vehicle owners',
              'Automotive businesses & organisations',
              'Individuals with a vehicle inspection enquiry',
            ].map((x, i) => (
              <div key={x}>
                <span>0{i + 1}</span>
                {x}
                <b>↗</b>
              </div>
            ))}
          </div>
        </div>
      </section>
      <FAQ />
      <Cta />
    </>
  )
}
function FAQ() {
  const [active, setActive] = useState(0)
  return (
    <section className="faq-section section-pad">
      <div className="wrap faq-grid">
        <div>
          <Eyebrow>COMMON QUESTIONS</Eyebrow>
          <h2>Clear answers about our role.</h2>
          <p>
            Have a case-specific question? Contact our team to discuss the
            details.
          </p>
          <Link to="/contact" className="text-link">
            Ask OEM directly <span>↗</span>
          </Link>
        </div>
        <div className="faq-list">
          {faq.map(([q, a], i) => (
            <article
              className={active === i ? 'faq-item faq-active' : 'faq-item'}
              key={q}
            >
              <button
                aria-expanded={active === i}
                onClick={() => setActive(active === i ? -1 : i)}
              >
                <span>{q}</span>
                <b>{active === i ? '−' : '+'}</b>
              </button>
              {active === i && <p>{a}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
function PageHero({ eyebrow, title, copy }) {
  return (
    <section className="page-hero">
      <div className="wrap">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      <div className="page-hero-index">OEM / ENGINEERING SERVICES</div>
    </section>
  )
}
function About() {
  return (
    <>
      <PageHero
        eyebrow="ABOUT OEM"
        title="Independent expertise. Thoughtful documentation."
        copy="We support organisations with vehicle damage inspections and technical reporting that contributes to informed motor claims assessment."
      />
      <section className="section-pad">
        <div className="wrap about-intro">
          <div className="about-stamp">
            <img
              src={aboutTruck}
              alt="A technician inspecting an orange truck"
              loading="lazy"
            />
          </div>
          <div>
            <Eyebrow>OUR ROLE</Eyebrow>
            <h2>Technical service, focused on vehicle condition.</h2>
            <p>
              OEM Engineering Services is a technical service provider for
              vehicle accident inspection, damage assessment, automotive
              engineering evaluation and reporting. We document relevant
              observations and submit findings to the insurer or client through
              the agreed process.
            </p>
            <p>
              Our work can help claims teams understand the vehicle condition
              presented for assessment. It does not replace the insurer’s
              responsibility for coverage and claim decisions.
            </p>
          </div>
        </div>
      </section>
      <section className="mission-section section-pad">
        <div className="wrap mission-grid">
          <article>
            <Eyebrow>PROPOSED MISSION</Eyebrow>
            <h2>
              Make vehicle inspection findings clearer, more useful and easier
              to act on.
            </h2>
            <p>Draft wording for company review and approval.</p>
          </article>
          <article>
            <Eyebrow>PROPOSED VISION</Eyebrow>
            <h2>
              Be a trusted technical resource for vehicle damage assessment and
              reporting.
            </h2>
            <p>Draft wording for company review and approval.</p>
          </article>
        </div>
      </section>
      <section className="section-pad">
        <div className="wrap">
          <SectionHead
            tag="OUR VALUES"
            title="Principles that guide our work."
            body="These are the service principles OEM aims to bring to every engagement."
          />
          <div className="values-grid">
            {[
              ['Integrity', 'Present observations honestly and responsibly.'],
              [
                'Objectivity',
                'Base findings on the vehicle condition and available evidence.',
              ],
              [
                'Professionalism',
                'Coordinate respectfully and work to the agreed scope.',
              ],
              [
                'Attention to detail',
                'Record relevant damage and technical observations carefully.',
              ],
              [
                'Accountability',
                'Treat each assignment and its documentation with care.',
              ],
              [
                'Clear communication',
                'Make findings and next steps understandable.',
              ],
            ].map(([t, d], i) => (
              <article key={t}>
                <span>0{i + 1}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="about-image-band">
        <img
          src="https://images.unsplash.com/photo-1625047509248-ec889cbff17f?auto=format&fit=crop&w=1800&q=85"
          alt="Close view of an automotive professional inspecting a vehicle"
          loading="lazy"
        />
        <div>
          <Eyebrow>OUR APPROACH</Eyebrow>
          <h2>
            Observe carefully.
            <br />
            Record clearly.
          </h2>
        </div>
      </section>
      <Cta title="Learn how OEM can support your organisation" />
    </>
  )
}
function Services() {
  return (
    <>
      <PageHero
        eyebrow="SERVICES"
        title="Vehicle inspection and reporting, shaped around the case."
        copy="Explore the proposed service categories OEM can provide. Confirm the available scope and arrangements directly with the company."
      />
      <section className="section-pad">
        <div className="wrap">
          <ServiceGrid />
          <div className="scope-note">
            <b>Scope note</b>
            <p>
              Service categories are based on the business brief and should be
              confirmed against OEM’s actual operating scope before publication
              or engagement. Repair scope and cost assessment is subject to
              confirmation.
            </p>
          </div>
        </div>
      </section>
      <section className="distinction-section section-pad">
        <div className="wrap distinction-grid">
          <div>
            <Eyebrow>UNDERSTANDING THE ROLE</Eyebrow>
            <h2>
              Inspection, documentation and claims assessment work together.
            </h2>
            <p>
              OEM’s technical service focuses on inspecting vehicle condition
              and reporting relevant findings. The insurer uses those findings
              alongside the policy, claim information and its own processes to
              make a claim decision.
            </p>
          </div>
          <div className="distinction-list">
            {[
              [
                'Inspect',
                'Observe vehicle condition and visible damage within the agreed scope.',
              ],
              [
                'Document',
                'Record relevant descriptions, photographs and technical observations.',
              ],
              [
                'Support',
                'Submit a structured report to inform the insurer’s assessment process.',
              ],
            ].map((x, i) => (
              <article key={x[0]}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{x[0]}</h3>
                  <p>{x[1]}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <Cta
        title="Discuss a service requirement"
        text="Tell us about your organisation or inspection need and we can discuss the appropriate scope."
        button="Enquire about services"
      />
    </>
  )
}
function Process() {
  return (
    <>
      <PageHero
        eyebrow="OUR PROCESS"
        title="A considered workflow from first enquiry to report."
        copy="Each assignment is coordinated according to the case requirements and arrangements agreed with the client."
      />
      <section className="section-pad">
        <div className="wrap">
          <SectionHead
            tag="THE WORKFLOW"
            title="Four connected stages."
            body="The details and timing of each assignment depend on the case and agreed coordination."
          />
          <Steps />
          <div className="process-detail">
            {[
              [
                'Enquiry & information',
                'We gather the vehicle and incident information available and clarify the requested inspection scope.',
              ],
              [
                'Scheduling & coordination',
                'Inspection arrangements are coordinated with the relevant parties and agreed contacts.',
              ],
              [
                'Inspection & evidence',
                'The vehicle is inspected at the agreed location or through other agreed arrangements. Relevant damage, photographs and observations are documented.',
              ],
              [
                'Technical findings & submission',
                'The findings are assembled into a report and shared through the agreed submission process. Follow-up communication may take place where applicable.',
              ],
            ].map((x, i) => (
              <article key={x[0]}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{x[0]}</h3>
                  <p>{x[1]}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="checklist-section section-pad">
        <div className="wrap checklist-grid">
          <div>
            <Eyebrow>BEFORE YOU ENQUIRE</Eyebrow>
            <h2>Information that can help us coordinate.</h2>
            <p>
              The exact information required depends on the case and the agreed
              process. Share what is available; additional details can be
              clarified directly.
            </p>
          </div>
          <ul>
            {[
              'Vehicle registration',
              'Incident date and location',
              'Insurer or claim reference, if available',
              'Contact details for coordination',
              'Brief description of the incident',
              'Preferred inspection arrangements, if known',
            ].map((x) => (
              <li key={x}>
                <span>✓</span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Cta
        title="Ready to discuss an inspection?"
        button="Request an assessment"
      />
    </>
  )
}
const WEB3FORMS_ACCESS_KEY = '76e6203b-e794-4632-8dc4-ab266316e20c'
function Contact() {
  const [form, setForm] = useState({
    type: 'Vehicle Inspection',
    name: '',
    company: '',
    email: '',
    phone: '',
    registration: '',
    claim: '',
    date: '',
    location: '',
    message: '',
  })
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const assess = [
    'Vehicle Inspection',
    'Insurance Partnership',
    'Fleet / Corporate Enquiry',
  ].includes(form.type)
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const formElement = e.currentTarget
    setBusy(true)
    setStatus('')
    try {
      const formData = new FormData(formElement)
      formData.append('access_key', WEB3FORMS_ACCESS_KEY)
      formData.append(
        'subject',
        `New ${form.type} enquiry — OEM Engineering Services`,
      )
      formData.append('from_name', 'OEM Engineering Services website')
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData,
      })
      const result = await response.json()
      if (!response.ok || !result.success)
        throw new Error(
          result.message || 'Your enquiry could not be sent. Please try again.',
        )
      setStatus('Thank you. Your enquiry has been sent successfully.')
      setForm({
        type: 'Vehicle Inspection',
        name: '',
        company: '',
        email: '',
        phone: '',
        registration: '',
        claim: '',
        date: '',
        location: '',
        message: '',
      })
      formElement.reset()
    } catch (error) {
      setStatus(
        error.message ||
          'We could not send your enquiry. Please check your connection and try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHero
        eyebrow="CONTACT OEM"
        title="Tell us what you need assessed."
        copy="Use the enquiry form to describe an inspection request, partnership discussion or other service enquiry."
      />
      <section className="section-pad contact-section">
        <div className="wrap contact-grid">
          <aside className="contact-aside">
            <Eyebrow>GET IN TOUCH</Eyebrow>
            <h2>Start a conversation.</h2>
            <p>
              Send us your enquiry using the form. Our team can follow up using
              the contact details you provide.
            </p>
            <div className="contact-details">
              <div className="contact-detail">
                <span>Email</span>
                <a href="mailto:wisdomasem@oemengservices.biz">
                  wisdomasem@oemengservices.biz
                </a>
              </div>
              <div className="contact-detail">
                <span>Phone</span>
                <a href="tel:+233242324469">024 232 4469</a>
              </div>
              <a
                className="whatsapp-link"
                href="https://wa.me/233242324469"
                target="_blank"
                rel="noreferrer"
              >
                <svg
                  className="whatsapp-icon"
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M16 3a12.8 12.8 0 0 0-11 19.3L3.5 29l6.9-1.8A12.8 12.8 0 1 0 16 3Z"
                  />
                  <path
                    fill="#fff"
                    d="M11.2 8.5c-.3-.1-.7-.1-1 .1-.4.2-1.1 1-1.2 2.2-.1 1.4.9 3 1.1 3.3.2.3 2 3.4 5 4.7 2.5 1.1 3 .9 3.6.8.6-.1 1.8-.7 2.1-1.4.3-.7.3-1.3.2-1.4-.1-.2-.3-.3-.7-.5l-2-.9c-.3-.1-.5-.2-.7.2l-.9 1.1c-.2.2-.3.3-.7.1-.4-.2-1.5-.6-2.8-1.8-1-.9-1.7-2-1.9-2.4-.2-.4 0-.5.2-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-.9-2.2c-.2-.5-.4-.5-.7-.5h-.5Z"
                  />
                </svg>{' '}
                Message us on WhatsApp
              </a>
              <p className="contact-request-tip">
                For inspection requests, include the vehicle registration,
                incident date and location, and any claim reference available.
              </p>
            </div>
            <div className="contact-note">
              <b>Privacy reminder</b>
              <p>
                Share only the details needed for your enquiry. Do not include
                confidential claim records or sensitive personal information.
              </p>
            </div>
          </aside>
          <form className="contact-form" onSubmit={submit}>
            <div className="form-title">
              <h3>Enquiry details</h3>
              <span>* Required fields</span>
            </div>
            <label>
              Enquiry type{' '}
              <select name="type" value={form.type} onChange={change}>
                <option>Vehicle Inspection</option>
                <option>Insurance Partnership</option>
                <option>Fleet / Corporate Enquiry</option>
                <option>General Enquiry</option>
              </select>
            </label>
            <div className="form-row">
              <label>
                Full name *
                <input
                  required
                  name="name"
                  value={form.name}
                  onChange={change}
                  autoComplete="name"
                />
              </label>
              <label>
                Company or organisation
                <input
                  name="company"
                  value={form.company}
                  onChange={change}
                  autoComplete="organization"
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Email address *
                <input
                  required
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={change}
                  autoComplete="email"
                />
              </label>
              <label>
                Phone number
                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={change}
                  autoComplete="tel"
                />
              </label>
            </div>
            {assess && (
              <>
                <div className="form-row">
                  <label>
                    Vehicle registration
                    <input
                      name="registration"
                      value={form.registration}
                      onChange={change}
                    />
                  </label>
                  <label>
                    Insurer or claim reference
                    <input name="claim" value={form.claim} onChange={change} />
                  </label>
                </div>
                <div className="form-row">
                  <label>
                    Incident date
                    <input
                      type="date"
                      name="date"
                      value={form.date}
                      onChange={change}
                    />
                  </label>
                  <label>
                    Incident location
                    <input
                      name="location"
                      value={form.location}
                      onChange={change}
                    />
                  </label>
                </div>
              </>
            )}
            <label>
              Message or additional details *
              <textarea
                required
                rows="5"
                name="message"
                value={form.message}
                onChange={change}
                placeholder="Briefly describe your enquiry or inspection requirement."
              />
            </label>
            <label className="consent">
              <input type="checkbox" required />
              <span>
                I have read the <Link to="/privacy">Privacy Policy</Link> and
                agree to submit these details to OEM for follow-up.
              </span>
            </label>
            <input
              type="checkbox"
              name="botcheck"
              style={{ display: 'none' }}
              tabIndex="-1"
              autoComplete="off"
            />
            <button
              className="button button-dark submit-button"
              disabled={busy}
            >
              {busy && <span className="submit-spinner" aria-hidden="true" />}
              {busy ? 'Sending…' : 'Send enquiry'}{' '}
              {!busy && <span aria-hidden="true">↗</span>}
            </button>
            {status && (
              <p className="form-status" role="status">
                {status}
              </p>
            )}
            <p className="form-footnote">
              Your enquiry is sent through Web3Forms to the verified recipient
              email associated with this access key. Do not include confidential
              claim records or sensitive personal information.
            </p>
          </form>
        </div>
      </section>
    </>
  )
}
function Privacy() {
  return (
    <>
      <PageHero
        eyebrow="PRIVACY POLICY"
        title="Your information deserves careful handling."
        copy="How OEM collects, uses and protects information submitted through this website."
      />
      <section className="section-pad">
        <div className="wrap policy-content">
          {[
            [
              'Information collected',
              'When you use the enquiry form, OEM collects your name, organisation, email address, phone number, enquiry type and any information you choose to provide about a vehicle or incident.',
            ],
            [
              'How information may be used',
              'Information may be used to respond to enquiries, coordinate requested inspections, prepare reports, communicate with relevant parties and administer the company’s services.',
            ],
            [
              'Retention',
              'Information is retained only for as long as needed for the stated purpose and applicable business, contractual or legal requirements.',
            ],
            [
              'Sharing',
              'Where appropriate, information may be shared with the relevant client, insurer or parties involved in an agreed inspection or reporting process.',
            ],
            [
              'Security',
              'OEM uses appropriate safeguards to protect information against unauthorised access, loss or misuse.',
            ],
            [
              'Your questions',
              'For questions or requests relating to personal information, contact OEM through the enquiry form on the Contact Us page.',
            ],
          ].map(([h, p]) => (
            <article key={h}>
              <h2>{h}</h2>
              <p>{p}</p>
            </article>
          ))}
        </div>
      </section>
      <Cta title="Questions about your information?" />
    </>
  )
}
function NotFound() {
  return (
    <main className="not-found">
      <Eyebrow>404 · PAGE NOT FOUND</Eyebrow>
      <h1>This road doesn’t lead anywhere.</h1>
      <p>
        The page may have moved. Return to the home page or contact OEM for
        assistance.
      </p>
      <ButtonLink to="/">Back to home</ButtonLink>
    </main>
  )
}
function App() {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => {
    const listener = () => setPath(window.location.pathname)
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }, [])
  useEffect(() => {
    const title = paths[path] || 'Page not found'
    document.title = `${title} | OEM Engineering Services`
    const meta = document.querySelector('meta[name="description"]')
    if (meta)
      meta.content =
        title === 'Home'
          ? 'Vehicle accident inspection, damage assessment and technical reporting services to support insurance motor claims.'
          : `${title} — OEM Engineering Services provides vehicle inspection and technical reporting support.`
  }, [path])
  let page
  switch (path) {
    case '/':
      page = <Home />
      break
    case '/about':
      page = <About />
      break
    case '/services':
      page = <Services />
      break
    case '/process':
      page = <Process />
      break
    case '/contact':
      page = <Contact />
      break
    case '/privacy':
      page = <Privacy />
      break
    default:
      page = <NotFound />
  }
  return (
    <>
      <Header />
      <main key={path}>{page}</main>
      <Footer />
    </>
  )
}
export default App
