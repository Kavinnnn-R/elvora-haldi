import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode
} from 'react'

/* ------------------------------------------------------------------ */
/* Event constants                                                     */
/* ------------------------------------------------------------------ */

const EVENT = {
  name: 'ELVORA – Haldi & Ethnic Day',
  dates: 'December 19',
  datesShort: '19 DEC',
  time: '9:00 AM – 4:00 PM',
  price: 1499,
  priceLabel: '₹1,499 / Person',
}

const API = import.meta.env.VITE_API_URL || "https://elvora-haldi-production.up.railway.app";

const MAPS_URL = 'https://www.google.com/maps/place/wild+woods+resort+anaikatti/data=!4m2!3m1!1s0x3ba88f06660a450f:0x2252b9c2f243fa36?sa=X&ved=1t:242&ictx=111'

const CONTACT = {
  instagram: 'https://www.instagram.com/elvora_eventss/?hl=en',
  instagramHandle: '@elvora_eventss',
  phone: '+91 90035 75414',
  phoneLabel: '+91 90035 75414',
  whatsapp: '91 90035 75414',
  email: 'elevateevrymoments@gmail.com',
}

const RESORT_VIDEO = '/video/wild-woods-resort.mp4'
const RESORT_POSTER = '/assets/resort/wild-woods-poster.jpg'
const MAPS_EMBED = 'https://www.google.com/maps?q=Wild+Woods+Resort+Anaikatti&output=embed'

const formatINR = (n: number) => '₹' + n.toLocaleString('en-IN')

type CustomerTicket = {
  attendeeId: string
  fullName: string
  ticketCode: string
  qrDataUrl: string
  registrationCode: string
  eventName: string
}

async function downloadEPass(ticket: CustomerTicket) {
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 1400
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to create the E-Pass image.')

  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#d9a928'
  ctx.lineWidth = 12
  ctx.strokeRect(28, 28, 944, 1344)
  ctx.fillStyle = '#f5e4a8'
  ctx.fillRect(40, 40, 920, 270)

  ctx.textAlign = 'center'
  ctx.fillStyle = '#5c4210'
  ctx.font = 'bold 42px Georgia'
  ctx.fillText('ELVORA', 500, 115)
  ctx.font = 'bold 31px Arial'
  ctx.fillText('HALDI & ETHNIC DAY', 500, 180)
  ctx.font = '24px Arial'
  ctx.fillText('YOUR OFFICIAL ENTRY PASS', 500, 235)

  ctx.fillStyle = '#302817'
  ctx.font = 'bold 28px Arial'
  ctx.fillText('PARTICIPANT', 500, 390)
  ctx.font = 'bold 48px Arial'
  const name = ticket.fullName || 'Guest'
  ctx.fillText(name.length > 25 ? `${name.slice(0, 23)}…` : name, 500, 455)

  ctx.font = '26px Arial'
  ctx.fillStyle = '#6a5b3e'
  ctx.fillText('DECEMBER 19  ·  9:00 AM – 4:00 PM', 500, 535)
  ctx.fillText('WILD WOODS RESORT · ANAIKATTI', 500, 585)

  const qr = new Image()
  qr.src = ticket.qrDataUrl
  await new Promise<void>((resolve, reject) => {
    qr.onload = () => resolve()
    qr.onerror = () => reject(new Error('Unable to load the ticket QR code.'))
  })

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(300, 650, 400, 400)
  ctx.drawImage(qr, 320, 670, 360, 360)

  ctx.fillStyle = '#302817'
  ctx.font = 'bold 26px Arial'
  ctx.fillText(`TICKET CODE: ${ticket.ticketCode}`, 500, 1125)
  ctx.font = '24px Arial'
  ctx.fillText(`BOOKING ID: ${ticket.registrationCode}`, 500, 1180)
  ctx.font = '20px Arial'
  ctx.fillStyle = '#6a5b3e'
  ctx.fillText('Present this QR code at the event entrance.', 500, 1260)
  ctx.fillText('One pass is valid for one registered participant.', 500, 1300)

  const link = document.createElement('a')
  link.download = `ELVORA-Epass-${ticket.ticketCode}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}

type RazorpayResponse = {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

type RazorpayOptions = {
  key: string
  amount: number
  currency: string
  name: string
  description: string
  order_id: string
  handler: (response: RazorpayResponse) => void
  modal?: {
    ondismiss?: () => void
  }
  theme?: {
    color: string
  }
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void
    }
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }

    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'

    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)

    document.body.appendChild(script)
  })
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

type IconName =
  | 'arrow' | 'calendar' | 'camera' | 'check' | 'clock' | 'close'
  | 'dress' | 'leaf' | 'map' | 'menu' | 'replay' | 'music'
  | 'sparkle' | 'ticket' | 'users' | 'water' | 'volume'
  | 'volumeOff' | 'info'

const paths: Record<IconName, ReactNode> = {
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  camera: <><path d="M14.5 6 13 4H8L6.5 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Z" /><circle cx="10.5" cy="13" r="4" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  dress: <><path d="M9 3h6l-1 5 5 11H5l5-11Z" /><path d="M9 3c0 3 6 3 6 0" /></>,
  leaf: <><path d="M20 4c-8 0-14 4-14 10 0 3 2 5 5 5 6 0 9-7 9-15Z" /><path d="M4 21c3-6 7-10 13-13" /></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" /><path d="M9 3v15M15 6v15" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  replay: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>,
  music: <><path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></>,
  sparkle: <><path d="m12 2 1.4 5.1L18 9l-4.6 1.9L12 16l-1.4-5.1L6 9l4.6-1.9Z" /><path d="m5 14 .8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8Z" /></>,
  ticket: <><path d="M3 7a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-3a2 2 0 0 0 0-4Z" /><path d="M13 5v2M13 10v2M13 15v2" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
  water: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />,
  volume: <><path d="M11 5 6 9H3v6h3l5 4Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>,
  volumeOff: <><path d="M11 5 6 9H3v6h3l5 4Z" /><path d="m16 9 5 6M21 9l-5 6" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
}

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Photo component                                                     */
/* ------------------------------------------------------------------ */

function Photo({
  src,
  alt,
    label,
  className,
  style
}: {
  src: string
  alt: string
  label: string
  className?: string
  style?: CSSProperties
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => setFailed(false), [src])

  if (failed) {
    return (
      <div
        className={`photo-placeholder ${className ?? ''}`}
        role="img"
        aria-label={`Image placeholder: ${label}`}
      >
        <Icon name="camera" size={30} />
        <b>{label}</b>
        <small>Add image file:<br />public{src}</small>
      </div>
    )
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      style={style}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const navItems = [
  { label: 'Story', target: '#story' },
  { label: 'Experience', target: '#experience' },
  { label: 'Resort', target: '#resort' },
  { label: 'Dress Code', target: '#dress-code' },
  { label: 'Venue', target: '#venue' },
  { label: 'Gallery', target: '#gallery' },
  { label: 'Tickets', target: '#tickets' }
]

const activities = [
  {
    icon: 'leaf' as IconName,
    number: '01',
    title: 'Haldi Bloom',
    text: 'A playful turmeric ritual framed by petals, laughter and sun-washed traditions.'
  },
  {
    icon: 'music' as IconName,
    number: '02',
    title: 'Dhol & Dance',
    text: 'Folk rhythms meet contemporary beats on a dance floor that never stands still.'
  },
  {
    icon: 'camera' as IconName,
    number: '03',
    title: 'Portrait Atelier',
    text: 'Cinematic frames, flower walls and editorial portraits in your finest ethnic look.'
  },
  {
    icon: 'users' as IconName,
    number: '04',
    title: 'Culture Circle',
    text: 'Meet, mingle and celebrate the many beautiful traditions that bring us together.'
  },
]

const gallery = [
  { src: '/assets/gallery/water-gun-games.jpg', title: 'Water gun games' },
  { src: '/assets/gallery/haldi-friends.png', title: 'Haldi with friends' },
  { src: '/assets/gallery/resort-party.jpg', title: 'Outdoor resort party' },
  { src: '/assets/gallery/group-dancing.jpg', title: 'Group dancing' },
  { src: '/assets/gallery/dj-music.jpg', title: 'Music & DJ' },
  { src: '/assets/gallery/pool-fun.jpg', title: 'Swimming pool fun' },
  { src: '/assets/gallery/friends-activities.jpg', title: 'Friends enjoying activities' },
  { src: '/assets/gallery/decor-petals.jpg', title: 'Festive decorations & petals' },
]

/* ------------------------------------------------------------------ */
/* Resort video                                                        */
/* ------------------------------------------------------------------ */

function ResortVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v || !('IntersectionObserver' in window)) return

    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void v.play().catch(() => undefined)
      else v.pause()
    }, { threshold: 0.35 })

    io.observe(v)
    return () => io.disconnect()
  }, [])

  return (
    <div className="resort-video">
      <video
        ref={ref}
        src={RESORT_VIDEO}
        poster={RESORT_POSTER}
        muted
        loop
        playsInline
        controls
        preload="metadata"
        aria-label="Wild Woods Resort, Anaikatti — resort walkthrough"
        onError={() => setFailed(true)}
      />
      {failed && (
        <div className="film-missing">
          <b>Add the resort video</b>
          <small>Place an MP4 at<br />public{RESORT_VIDEO}</small>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* App component                                                       */
/* ------------------------------------------------------------------ */

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState<number | null>(null)

  const [attendees, setAttendees] = useState([
    {
      full_name: '',
      phone: '',
      email: '',
      age: ''
    }
  ])

  const [quantity, setQuantity] = useState(1)
  const [registrationLoading, setRegistrationLoading] = useState(false)
  const [registrationError, setRegistrationError] = useState('')
  const [registrationSuccess, setRegistrationSuccess] = useState('')
  const [customerTickets, setCustomerTickets] = useState<CustomerTicket[]>([])

  useEffect(() => {
    document.body.style.overflow = galleryOpen !== null ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [galleryOpen])

  useEffect(() => {
    if (galleryOpen === null) return

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGalleryOpen(null)
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [galleryOpen])


const submitRegistration = async (e: FormEvent) => {
  e.preventDefault()

  setRegistrationError('')
  setRegistrationSuccess('')
  setCustomerTickets([])

  if (attendees.length < 1 || attendees.length > 4) {
    setRegistrationError('Please select between 1 and 4 participants.')
    return
  }

  if (attendees.some(person => !person.full_name.trim())) {
    setRegistrationError('Please enter the name of every participant.')
    return
  }

  setRegistrationLoading(true)

  try {
    // STEP 1: Save registration in Supabase through backend
    const registrationResponse = await fetch(
      `${API_BASE_URL}/api/registrations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ attendees })
      }
    )

    const registrationResult = await registrationResponse.json()

    if (!registrationResponse.ok || !registrationResult.success) {
      throw new Error(
        registrationResult.message || 'Registration failed.'
      )
    }

    const registration = registrationResult.registration
        // STEP 2: Create Razorpay order through backend
    const orderResponse = await fetch(
      `${API_BASE_URL}/api/payments/create-order`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          registrationId: registration.id
        })
      }
    )

    const orderResult = await orderResponse.json()

    if (!orderResponse.ok || !orderResult.success) {
      throw new Error(
        orderResult.message || 'Unable to create payment order.'
      )
    }

    // STEP 3: Load Razorpay Checkout
    const scriptLoaded = await loadRazorpayScript()

    if (!scriptLoaded || !window.Razorpay) {
      throw new Error('Unable to load Razorpay Checkout.')
    }

    // STEP 4: Open Razorpay Checkout
const checkout = new window.Razorpay({
  key: orderResult.keyId,
  amount: orderResult.order.amount,
  currency: orderResult.order.currency,
  name: 'ELVORA',
  description: 'Haldi & Ethnic Day',
  order_id: orderResult.order.id,
  prefill: {
  name: attendees[0]?.full_name || '',
  contact: attendees[0]?.phone || '',
  email: attendees[0]?.email || ''
},

  theme: {
    color: '#e8b923'
  },

  // STEP 5: Verify payment on backend
  handler: async (paymentResponse) => {
    setRegistrationLoading(true)
    setRegistrationError('')
    setRegistrationSuccess('Verifying your payment...')

    try {
      const verifyResponse = await fetch(
        `${API_BASE_URL}/api/payments/verify`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(paymentResponse)
        }
      )

      const verifyResult = await verifyResponse.json()

      if (!verifyResponse.ok || !verifyResult.success) {
        throw new Error(
          verifyResult.message || 'Payment verification failed.'
        )
      }

      if (!Array.isArray(verifyResult.tickets) || verifyResult.tickets.length === 0) {
        throw new Error(
          'Payment is verified, but E-Pass generation is pending. Please contact ELVORA with booking ID ' + registration.code
        )
      }

      const readyTickets: CustomerTicket[] = verifyResult.tickets.map((ticket: Omit<CustomerTicket, 'registrationCode' | 'eventName'>) => ({
        ...ticket,
        registrationCode: registration.code,
        eventName: EVENT.name
      }))

      setCustomerTickets(readyTickets)
      setRegistrationSuccess(
        `Payment successful! Your booking ID is ${registration.code}. Your individual E-Passes are ready below.`
      )
      setRegistrationError('')
      console.log('Verified payment:', verifyResult.payment)

    } catch (error) {
      setRegistrationError(
        error instanceof Error
          ? error.message
          : 'Payment verification failed.'
      )

      setRegistrationSuccess('')
    } finally {
      setRegistrationLoading(false)
    }
  },

  modal: {
    ondismiss: () => {
      setRegistrationError(
        'Payment was not completed. Your registration is saved as pending.'
      )
      setRegistrationLoading(false)
    }
  }
})

// STEP 6: Handle Razorpay payment failures
checkout.on('payment.failed', (response: any) => {
  console.error('Razorpay payment failed:', response.error)

  setRegistrationError(
    `Payment Failed: ${
      response.error?.description ||
      'Your payment could not be completed.'
    } Please try again.`
  )

  setRegistrationSuccess('')
  setCustomerTickets([])
  setRegistrationLoading(false)
})

setRegistrationSuccess(
  `Registration saved! Booking ID: ${registration.code}. Complete your payment below.`
)

setRegistrationLoading(false)
checkout.open()

} catch (error) {
  setRegistrationError(
    error instanceof Error
      ? error.message
      : 'Something went wrong. Please try again.'
  )

  setRegistrationSuccess('')
  setRegistrationLoading(false)
}
}


return (
  <div className="site-shell">
    <header className="nav">
      <a className="brand" href="#top" aria-label="Elvora home">
        <span className="brand-mark">E</span>
        <span>ELVORA<small>Celebrate the light</small></span>
      </a>

      <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
        {navItems.map((item) => (
          <a
            key={item.label}
            href={item.target}
            onClick={() => setMenuOpen(false)}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <a className="nav-ticket" href="#tickets">
        <Icon name="ticket" />
        Get tickets
      </a>

      <button
        className="menu-button"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle navigation"
      >
        <Icon name={menuOpen ? 'close' : 'menu'} />
      </button>
    </header>

    <main id="top">

        {/* ---------------- HERO ---------------- */}

        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-sun sun-one" />
          <div className="hero-sun sun-two" />

          <div className="petal-field" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>

          <div className="hero-video-col">
            <figure className="film-frame">
              <img
                className="hero-film"
                src="/assets/gallery/haldi-friends-hero.jpg"
                alt="Friends enjoying the ELVORA Haldi celebration"
              />
            </figure>
          </div>

          <div className="hero-copy">
            <p className="eyebrow">
              <span /> Haldi &amp; Ethnic Day · {EVENT.dates}
            </p>

            <h1 id="hero-title">
              A celebration<br />dipped in <em>sunshine.</em>
            </h1>

            <p className="hero-intro">
              Step into ELVORA—where tradition glows, friendships bloom and every frame feels like a festival.
            </p>

            <div className="hero-actions">
              <a href="#tickets" className="button primary">
                Reserve your pass <Icon name="arrow" />
              </a>

              <a href="#experience" className="text-button">
                <span className="play">▶</span> Explore the day
              </a>
            </div>

            <div className="hero-meta">
              <div>
                <Icon name="calendar" />
                <span><small>SAVE THE DATE</small>DECEMBER 19</span>
              </div>
              <div>
                <Icon name="clock" />
                <span><small>THE MOMENT</small>9:00 AM – 4:00 PM</span>
                              </div>
              <div>
                <Icon name="ticket" />
                <span><small>TICKET</small>{EVENT.priceLabel.toUpperCase()}</span>
              </div>
            </div>
          </div>

          <a href="#story" className="scroll-cue">
            <span>SCROLL TO CELEBRATE</span>
            <i><Icon name="arrow" /></i>
          </a>
        </section>

        {/* ---------------- BRAND STORY ---------------- */}

        <section className="brand-reveal" id="story">
          <p className="kicker">THE NAME OF THE CELEBRATION</p>

          <div className="reveal-logo">
            <span>ELVORA</span>
            <i><Icon name="sparkle" size={34} /></i>
          </div>

          <p className="reveal-line">
            Born from <em>élan</em> and <em>aura</em> — a day for every beautiful version of you.
          </p>

          <div className="marquee">
            <div>
              HALDI <b>✦</b> HERITAGE <b>✦</b> HAPPINESS <b>✦</b>
              HALDI <b>✦</b> HERITAGE <b>✦</b> HAPPINESS <b>✦</b>
            </div>
          </div>
        </section>

        {/* ---------------- EXPERIENCE ---------------- */}

        <section className="intro-grid" id="experience">
          <div className="intro-image">
            <img
              src="/assets/haldi-celebration.png"
              alt="Friends celebrating Haldi under marigold flowers"
            />
            <span>THE GOLDEN HOUR<br />LASTS ALL DAY.</span>
          </div>

          <div className="intro-copy">
            <p className="kicker">
              HALDI &amp; ETHNIC DAY · {EVENT.dates.toUpperCase()}
            </p>

            <h2>Tradition,<br /><em>reimagined.</em></h2>

            <p className="lead">
              Not just an event. A bright, beautiful pause from the everyday.
            </p>

            <p>
              Come for the colour, stay for the connections. ELVORA brings our campus together through music, rituals, style and the kind of joy that looks good on everyone.
            </p>

            <div className="mini-stats">
              <div><b>05</b><span>Signature<br />experiences</span></div>
              <div><b>01</b><span>Complete<br />day</span></div>
              <div><b>∞</b><span>Golden<br />memories</span></div>
            </div>
          </div>
        </section>

        {/* ---------------- ACTIVITIES ---------------- */}

        <section className="activities" id="activities">
          <div className="section-heading split">
            <div>
              <p className="kicker">THE ELVORA EXPERIENCE</p>
              <h2>Made for your<br /><em>highlight reel.</em></h2>
            </div>
            <p>
              Every corner holds a new reason to smile. Wander, play, dance—or simply soak in the glow.
            </p>
          </div>

          <div className="activity-grid">
            {activities.map((item) => (
              <article key={item.title} className="activity-card">
                <div className="card-top">
                  <span><Icon name={item.icon} size={26} /></span>
                  <small>{item.number}</small>
                </div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <a href="#tickets" aria-label={`Explore ${item.title}`}>
                  <Icon name="arrow" />
                </a>
              </article>
            ))}

            <article className="activity-card photobooth-card">
              <div className="photobooth-photo">
                <Photo
                  src="/assets/activities/photobooth.jpg"
                  alt="Guests posing together at the ELVORA photobooth"
                  label="Photobooth"
                />
              </div>

              <div className="photobooth-body">
                <div className="card-top">
                  <span><Icon name="camera" size={26} /></span>
                  <small>05</small>
                </div>

                <h3>Photobooth</h3>

                <p>
                  Step inside, strike a pose and capture memorable pictures with your friends — fun props, golden-hour smiles and keepsakes of your Haldi day.
                </p>

                <a href="#tickets" aria-label="Explore Photobooth">
                  <Icon name="arrow" />
                </a>
              </div>
            </article>
          </div>
        </section>

        {/* ---------------- DRESS CODE ---------------- */}

        <section className="dress-code" id="dress-code">
          <div className="section-heading center">
            <p className="kicker">THE DRESS CODE EDIT</p>
            <h2>Dress like <em>daylight.</em></h2>
            <p className="section-sub">
              Yellow, cream and a little gold. Choose your look.
            </p>
          </div>

          <div className="dress-grid">
            <article className="dress-card">
              <div className="dress-photo">
                <Photo
                  src="/assets/dress/men-dress-code.jpg"
                  alt="Man in a yellow kurta with cream dhoti and angavastram"
                  label="Men's dress code — full-body photo"
                />
              </div>

              <div className="dress-info">
                <small className="kicker">FOR HIM</small>
                <h3>Men’s Dress Code</h3>
                <ul>
                  {[
                    'Traditional yellow kurta',
                    'Cream or white dhoti / veshti',
                    'Optional: angavastram, juttis & a pocket of marigolds'
                  ].map((t) => (
                    <li key={t}><Icon name="check" />{t}</li>
                  ))}
                </ul>
              </div>
            </article>

            <article className="dress-card">
              <div className="dress-photo">
                <Photo
                  src="/assets/dress/women-dress-code.jpg"
                  alt="Woman in a yellow and cream lehenga with floral styling"
                  label="Women's dress code — full-body photo"
                />
              </div>

              <div className="dress-info">
                <small className="kicker">FOR HER</small>
                <h3>Women’s Dress Code</h3>
                <ul>
                  {[
                    'Yellow or cream lehenga',
                    'Elegant ethnic styling with soft drapes',
                    'Fresh florals, jhumkas & golden accents'
                  ].map((t) => (
                    <li key={t}><Icon name="check" />{t}</li>
                  ))}
                </ul>
              </div>
            </article>
          </div>

          <div className="swatches center-swatches">
            <span style={{ background: '#F5C928' }} />
            <span style={{ background: '#FFE89A' }} />
            <span style={{ background: '#FFF4D6' }} />
            <span style={{ background: '#FFFDF5' }} />
            <small>THE PALETTE</small>
          </div>
        </section>

        {/* ---------------- RESORT ---------------- */}

        <section className="resort" id="resort">
          <div className="section-heading split">
            <div>
              <p className="kicker">THE RESORT</p>
              <h2>Wild Woods<br /><em>Resort.</em></h2>
            </div>

            <p>
              Our Haldi &amp; Ethnic Day takes over Wild Woods Resort in Anaikatti, Coimbatore — an outdoor resort surrounded by greenery, made for a full day of celebration.
            </p>
          </div>

          <ResortVideo />

          <div className="resort-bar">
            <span>
              <Icon name="map" />
              <b>Wild Woods Resort</b>
              <small>Anaikatti, Coimbatore, Tamil Nadu</small>
            </span>
                        <a className="button outline" href={MAPS_URL} target="_blank" rel="noreferrer">
              View on Google Maps <Icon name="arrow" />
            </a>
          </div>
        </section>

        {/* ---------------- VENUE ---------------- */}

        <section className="venue" id="venue">
          <div className="venue-card">
            <div className="venue-copy">
              <p className="kicker">WHERE WE GATHER</p>
              <h2>Find your<br /><em>way here.</em></h2>
              <p>
                Directions to Wild Woods Resort, Anaikatti. Tap the map, or open it in Google Maps for turn-by-turn navigation.
              </p>

              <address>
                Wild Woods Resort<br />
                Anaikatti, Coimbatore, Tamil Nadu
              </address>

              <a className="button outline" href={MAPS_URL} target="_blank" rel="noreferrer">
                Open in maps <Icon name="arrow" />
              </a>
            </div>

            <div className="map-art" aria-label="Map showing Wild Woods Resort, Anaikatti">
              <div className="map-road road-one" />
              <div className="map-road road-two" />
              <div className="map-road road-three" />

              <div className="map-pin">
                <span><Icon name="map" /></span>
                <b>WILD WOODS</b>
                <small>ANAIKATTI</small>
              </div>

              <iframe
                className="map-frame"
                title="Wild Woods Resort, Anaikatti on Google Maps"
                src={MAPS_EMBED}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>

          <div className="venue-facts">
            <div>
              <Icon name="clock" />
              <span><small>ARRIVE BY</small><b>9:00 AM</b></span>
            </div>
            <div>
              <Icon name="map" />
              <span><small>PLACE</small><b>Anaikatti, Coimbatore</b></span>
            </div>
            <div>
              <Icon name="calendar" />
              <span><small>DATES</small><b>December 19 &amp; 20</b></span>
            </div>
          </div>
        </section>

        {/* ---------------- GALLERY ---------------- */}

        <section className="gallery-section" id="gallery">
          <div className="section-heading center">
            <p className="kicker">FRAMES FROM THE FEELING</p>
            <h2>What it <em>looks like.</em></h2>
            <p className="section-sub">
              Friends, colour, water, music and a resort full of joy.
            </p>
          </div>

          <div className="gallery-grid">
            {gallery.map((image, index) => (
              <button
                key={image.src}
                className={`gallery-item g${index + 1}`}
                onClick={() => setGalleryOpen(index)}
                aria-label={`Open photo: ${image.title}`}
              >
                <Photo
                  src={image.src}
                  alt={image.title}
                  label={image.title}
                />
                <span><Icon name="camera" />{image.title}</span>
              </button>
            ))}
          </div>
        </section>
                {/* ---------------- TICKETS & REGISTRATION ---------------- */}

        <section className="tickets" id="tickets">
          <div className="ticket-heading">
            <p className="kicker">RESERVE YOUR PLACE IN THE SUN</p>
            <h2>Your golden day<br /><em>starts here.</em></h2>
            <p>Bring your brightest self. Registration takes less than a minute.</p>
          </div>

          <div className="ticket-builder">
            <div className="ticket-options">
              <div className="ticket-single">
                <span>
                  <small>ELVORA · HALDI &amp; ETHNIC DAY</small>
                  <b>Complete-day pass</b>
                  <em>{EVENT.dates} · {EVENT.time}</em>
                </span>
                <strong>{EVENT.priceLabel}</strong>
              </div>

              <div className="quantity">
                <span>
                  <small>NUMBER OF PASSES</small>
                  <b>{quantity === 1 ? 'Individual entry' : `${quantity} guests`}</b>
                </span>
                                <div>
                  <button
                    type="button"
                    onClick={() => {
                      if (quantity > 1) {
                        setQuantity(quantity - 1)
                        setAttendees(prev => prev.slice(0, -1))
                      }
                    }}
                    disabled={quantity <= 1 || registrationLoading}
                    aria-label="Fewer passes"
                  >
                    −
                  </button>

                  <b>{quantity}</b>

                  <button
                    type="button"
                    onClick={() => {
                      if (quantity < 4) {
                        setQuantity(quantity + 1)
                        setAttendees(prev => [
                          ...prev,
                          {
                            full_name: '',
                            phone: '',
                            email: '',
                            age: ''
                          }
                        ])
                      }
                    }}
                    disabled={quantity >= 4 || registrationLoading}
                    aria-label="More passes"
                  >
                    +
                  </button>
                </div>
              </div>

              <form className="register-form" onSubmit={submitRegistration}>
                {attendees.map((person, index) => (
                  <div className="attendee-form" key={index}>
                    <h3>PARTICIPANT {index + 1}</h3>

                    <label>
                      <span>FULL NAME *</span>
                      <input
                        required
                        type="text"
                        value={person.full_name}
                        placeholder="Enter full name"
                        onChange={e => {
                          const value = e.target.value
                          setAttendees(prev =>
                            prev.map((item, i) =>
                              i === index ? { ...item, full_name: value } : item
                            )
                          )
                        }}
                      />
                    </label>

                    <label>
                      <span>MOBILE NUMBER</span>
                      <input
                        type="tel"
                        value={person.phone}
                        placeholder="+91 00000 00000"
                        onChange={e => {
                          const value = e.target.value
                          setAttendees(prev =>
                            prev.map((item, i) =>
                              i === index ? { ...item, phone: value } : item
                            )
                          )
                        }}
                      />
                    </label>

                    <label>
                      <span>EMAIL ADDRESS</span>
                      <input
                        type="email"
                        value={person.email}
                        placeholder="you@example.com"
                        onChange={e => {
                          const value = e.target.value
                          setAttendees(prev =>
                            prev.map((item, i) =>
                              i === index ? { ...item, email: value } : item
                            )
                          )
                        }}
                      />
                    </label>

                    <label>
                      <span>AGE</span>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={person.age}
                        placeholder="Enter age"
                        onChange={e => {
                          const value = e.target.value
                          setAttendees(prev =>
                            prev.map((item, i) =>
                              i === index ? { ...item, age: value } : item
                            )
                          )
                        }}
                      />
                    </label>
                  </div>
                ))}

                {registrationError && (
                  <p role="alert" style={{ color: '#b42318' }}>
                    {registrationError}
                  </p>
                )}

                {registrationSuccess && (
                  <p role="status" style={{ color: '#18794e' }}>
                    <Icon name="check" />
                    {registrationSuccess}
                  </p>
                )}
                                {customerTickets.length > 0 && (
                  <div className="customer-epasses" aria-live="polite">
                    <h3>YOUR INDIVIDUAL E-PASSES</h3>
                    <p>Payment confirmed. Download and save each participant's pass.</p>
                    {customerTickets.map((ticket, index) => (
                      <div className="customer-epass" key={ticket.ticketCode}>
                        <div>
                          <strong>{ticket.fullName}</strong>
                          <small>Participant {index + 1} · {ticket.ticketCode}</small>
                        </div>
                        <button
                          type="button"
                          className="button register-button"
                          onClick={() => {
                            void downloadEPass(ticket).catch(error => {
                              setRegistrationError(error instanceof Error ? error.message : 'Unable to download E-Pass.')
                            })
                          }}
                        >
                          <Icon name="ticket" /> Download E-Pass
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  className="button register-button"
                  type="submit"
                  disabled={registrationLoading}
                >
                  {registrationLoading
                    ? 'Saving registration...'
                    : `Reserve ${quantity} pass${quantity > 1 ? 'es' : ''} · ${formatINR(EVENT.price * quantity)}`}
                  {!registrationLoading && <Icon name="arrow" />}
                </button>

                <p>
                  <Icon name="info" />
                  Complete your payment securely through Razorpay Checkout.
                </p>
              </form>
            </div>
          </div>
        </section>

        {/* ---------------- SANGEETH NOTE ---------------- */}

        <section className="sangeeth" id="sangeeth" aria-labelledby="sangeeth-title">
          <div className="sangeeth-card">
            <div className="sangeeth-copy">
              <p className="kicker">
                <Icon name="sparkle" size={14} /> A LITTLE NOTE
              </p>

              <div className="bulbs" aria-hidden="true">
                {Array.from({ length: 9 }, (_, i) => (
                  <i key={i} style={{ '--b': i } as CSSProperties} />
                ))}
              </div>

              <h2 id="sangeeth-title">Sangeeth is planned that night.</h2>

              <p className="sangeeth-dm">
                <a href={CONTACT.instagram} target="_blank" rel="noreferrer">
                  If interested, DM us.
                </a>
              </p>
            </div>

            <div className="sangeeth-photo">
              <Photo
                src="/assets/sangeeth-night.jpg"
                alt="Night-time Sangeeth celebration with warm lights, music and dancing"
                label="Sangeeth night celebration"
              />
            </div>
          </div>
        </section>

      </main>

      {/* ---------------- FOOTER ---------------- */}

      <footer>
        <div className="footer-brand">ELVORA <span>✦</span></div>
        <p>Come bright. Leave brighter.</p>

        <div>
          <a href={CONTACT.instagram} target="_blank" rel="noreferrer">
            Instagram {CONTACT.instagramHandle}
          </a>

          <a href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noreferrer">
            WhatsApp
          </a>

          <a href={`tel:${CONTACT.phone}`}>
            Call {CONTACT.phoneLabel}
          </a>

          <a href={`mailto:${CONTACT.email}`}>
            {CONTACT.email}
          </a>
        </div>

        <small>© 2026 ELVORA · Celebrate every moment</small>
      </footer>

      {/* ---------------- GALLERY LIGHTBOX ---------------- */}

      {galleryOpen !== null && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => setGalleryOpen(null)}
        >
          <button aria-label="Close gallery">
            <Icon name="close" size={28} />
          </button>

          <Photo
            src={gallery[galleryOpen].src}
            alt={gallery[galleryOpen].title}
            label={gallery[galleryOpen].title}
          />

          <p>{gallery[galleryOpen].title}</p>
        </div>
      )}

    </div>
  )
}