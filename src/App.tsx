import { hostArmLeft, hostArmRight, hostBody } from './hostRig'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'

/* ------------------------------------------------------------------ */
/*  Event constants — single source of truth so every section agrees   */
/* ------------------------------------------------------------------ */
const EVENT = {
  name: 'ELVORA – Haldi & Ethnic Day',
  dates: 'December 19',
  datesShort: '19 DEC',
  time: '9:00 AM – 4:00 PM',
  price: 1499,
  priceLabel: '₹1,499 / Person',
}
const MAPS_URL = 'https://www.google.com/maps/place/wild+woods+resort+anaikatti/data=!4m2!3m1!1s0x3ba88f06660a450f:0x2252b9c2f243fa36?sa=X&ved=1t:242&ictx=111'
const CONTACT = {
  instagram: 'https://www.instagram.com/elvora_eventss/?hl=en',
  instagramHandle: '@elvora_eventss',
  phone: '+91 90035 75414',          // used for tap-to-call (no spaces)
  phoneLabel: '+91 90035 75414',   // what visitors see
  whatsapp: '91 90035 75414',        // country code + number, no + or spaces
  email: 'elevateevrymoments@gmail.com',
}
const RESORT_VIDEO = '/video/wild-woods-resort.mp4'
const RESORT_POSTER = '/assets/resort/wild-woods-poster.jpg'
const MAPS_EMBED = 'https://www.google.com/maps?q=Wild+Woods+Resort+Anaikatti&output=embed'
const formatINR = (n: number) => '₹' + n.toLocaleString('en-IN')

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */
type IconName =
  | 'arrow' | 'calendar' | 'camera' | 'check' | 'clock' | 'close' | 'dress' | 'leaf' | 'map'
  | 'menu' | 'replay' | 'music' | 'sparkle' | 'ticket' | 'users' | 'water' | 'volume' | 'volumeOff' | 'info'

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
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/*  Photo — real image, or a clearly-labelled placeholder if the file   */
/*  has not been added yet (so nothing ever shows a broken-image icon)  */
/* ------------------------------------------------------------------ */
function Photo({ src, alt, label, className, style }: { src: string; alt: string; label: string; className?: string; style?: CSSProperties }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (failed) {
    return (
      <div className={`photo-placeholder ${className ?? ''}`} role="img" aria-label={`Image placeholder: ${label}`}>
        <Icon name="camera" size={30} />
        <b>{label}</b>
        <small>Add image file:<br />public{src}</small>
      </div>
    )
  }
  return <img className={className} src={src} alt={alt} style={style} loading="lazy" onError={() => setFailed(true)} />
}

/* ------------------------------------------------------------------ */
/*  Content                                                            */
/* ------------------------------------------------------------------ */
const navItems: { label: string; phase?: PhaseId }[] = [
  { label: 'Story', phase: 'story' }, { label: 'Experience' }, { label: 'Resort', phase: 'resort' },
  { label: 'Dress Code', phase: 'dress' }, { label: 'Venue', phase: 'location' }, { label: 'Gallery' },
]

const activities = [
  { icon: 'leaf' as IconName, number: '01', title: 'Haldi Bloom', text: 'A playful turmeric ritual framed by petals, laughter and sun-washed traditions.' },
  { icon: 'music' as IconName, number: '02', title: 'Dhol & Dance', text: 'Folk rhythms meet contemporary beats on a dance floor that never stands still.' },
  { icon: 'camera' as IconName, number: '03', title: 'Portrait Atelier', text: 'Cinematic frames, flower walls and editorial portraits in your finest ethnic look.' },
  { icon: 'users' as IconName, number: '04', title: 'Culture Circle', text: 'Meet, mingle and celebrate the many beautiful traditions that bring us together.' },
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
/*  Voiced event host — the character talks (audio) and gestures.      */
/*  There is no text conversation UI of any kind.                      */
/* ------------------------------------------------------------------ */
type PhaseId = 'story' | 'resort' | 'activities' | 'registration' | 'location' | 'dress' | 'info'

interface Phase {
  id: PhaseId
  label: string
  blurb: string
  icon: IconName
  target: string
  props: IconName[]
  /** What the host says. Pre-recorded file (if you add one): public/audio/<id>.mp3 — otherwise the browser voice reads this. */
  script: string
}

const phases: Phase[] = [
  { id: 'story', label: 'Story · The Vibe', blurb: 'The atmosphere of the day', icon: 'sparkle', target: '#story', props: ['sparkle', 'leaf'],
    script: 'Vanakkam! Welcome to ELVORA! Get ready for a day filled with Haldi, happiness and unforgettable memories!' },
  { id: 'resort', label: 'Resort', blurb: 'Wild Woods, Anaikatti', icon: 'leaf', target: '#resort', props: ['leaf', 'sparkle'],
    script: 'Welcome to Wild Woods Resort, Anaikatti! Surrounded by greenery, it is the perfect place for our Haldi celebration!' },
  { id: 'activities', label: 'Activities', blurb: 'Haldi, water guns, music & dance', icon: 'music', target: '#activities', props: ['water', 'music', 'sparkle'],
    script: 'Ready for some fun? Enjoy water gun games, music, dance and exciting resort activities!' },
  { id: 'registration', label: 'Registration', blurb: 'Tickets & pricing', icon: 'ticket', target: '#tickets', props: ['ticket', 'sparkle'],
    script: 'Your celebration starts here! Grab your ticket for rupees one thousand four hundred and ninety-nine per person!' },
  { id: 'location', label: 'Location', blurb: 'Venue & directions', icon: 'map', target: '#venue', props: ['map', 'sparkle'],
    script: 'Get ready to celebrate with us! Check out our venue details and directions.' },
  { id: 'dress', label: 'Dress Code', blurb: 'What to wear', icon: 'dress', target: '#dress-code', props: ['sparkle', 'dress'],
    script: 'Bring your traditional style! Men, wear your kurta and veshti. Women, get ready in your beautiful lehanga!' },
  { id: 'info', label: 'Event Info', blurb: 'Dates, timing & price', icon: 'calendar', target: '#top', props: ['calendar', 'clock'],
    script: 'See you on December 19, from 9 AM to 4 PM!' },
]

function pointTo(selector: string) {
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el.classList.remove('spotlight')
  void el.offsetWidth
  el.classList.add('spotlight')
  window.setTimeout(() => el.classList.remove('spotlight'), 2600)
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  const indian = voices.filter((v) => /^en[-_]IN/i.test(v.lang))
  return (
    indian.find((v) => /prabhat|ravi|rishi|hemant|\bmale\b/i.test(v.name) && !/female/i.test(v.name)) ??
    indian[0] ??
    voices.find((v) => /^en/i.test(v.lang))
  )
}

/**
 * Plays the narration for a phase. One voice at a time: starting a new line always stops the previous one.
 * 1) Tries public/audio/<phase>.mp3   2) falls back to the browser's speech synthesis (prefers an en-IN voice).
 * `speaking` is true only while a voice is actually playing (or, if muted/unsupported, for the estimated duration).
 */
function useNarrator() {
  const [speaking, setSpeaking] = useState(false)
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  const token = useRef(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const missing = useRef<Set<string>>(new Set())

  const stop = useCallback(() => {
    token.current += 1
    audioRef.current?.pause()
    audioRef.current = null
    window.clearTimeout(timer.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [])

  const speak = useCallback((id: PhaseId) => {
    stop()
    const tok = token.current
    const phase = phases.find((p) => p.id === id)
    if (!phase) return
    const estimate = Math.max(3500, phase.script.length * 68)
    const animateOnly = () => {
      setSpeaking(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => { if (tok === token.current) setSpeaking(false) }, estimate)
    }
    if (mutedRef.current) { animateOnly(); return }

    const synth = () => {
      if (tok !== token.current) return
      if (!('speechSynthesis' in window)) { animateOnly(); return }
      const u = new SpeechSynthesisUtterance(phase.script)
      const v = pickVoice()
      if (v) { u.voice = v; u.lang = v.lang } else u.lang = 'en-IN'
      u.rate = 1.03
      u.pitch = 1.05
      u.onstart = () => { if (tok === token.current) { window.clearTimeout(timer.current); setSpeaking(true) } }
      u.onend = () => { if (tok === token.current) setSpeaking(false) }
      u.onerror = () => { if (tok === token.current) setSpeaking(false) }
      window.speechSynthesis.speak(u)
      // If the browser never starts speaking (no voices / blocked), still perform the gesture, then go idle.
      timer.current = window.setTimeout(() => { if (tok === token.current && !window.speechSynthesis.speaking) animateOnly() }, 1500)
    }

    if (missing.current.has(id)) { synth(); return }
    const audio = new Audio(`/audio/${id}.mp3`)
    audioRef.current = audio
    let settled = false
    const fail = () => {
      if (settled || tok !== token.current) return
      settled = true
      missing.current.add(id)
      audioRef.current = null
      synth()
    }
    audio.addEventListener('error', fail)
    audio.addEventListener('playing', () => { if (tok === token.current) { settled = true; setSpeaking(true) } })
    audio.addEventListener('ended', () => { if (tok === token.current) setSpeaking(false) })
    audio.play().catch(fail)
  }, [stop])

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current
    if (mutedRef.current) stop()
    setMuted(mutedRef.current)
  }, [stop])

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices()
      window.speechSynthesis.onvoiceschanged = () => undefined
    }
    return () => stop()
  }, [stop])

  return { speaking, muted, speak, toggleMute }
}

function Guide({ phaseId, speaking, muted, onToggleMute, onReplay }: { phaseId: PhaseId; speaking: boolean; muted: boolean; onToggleMute: () => void; onReplay: () => void }) {
  const phase = phases.find((p) => p.id === phaseId) ?? phases[0]
  return (
    <aside className={`guide pose-${phase.id} ${speaking ? 'is-speaking' : 'is-idle'}`} aria-label="ELVORA event host">
      <div className="host-props" aria-hidden="true">
        {phase.props.map((n, i) => <span key={`${phase.id}-${n}-${i}`} className={`prop prop-${i + 1}`}><Icon name={n} size={18} /></span>)}
        <span className="spray"><i /><i /><i /><i /></span>
      </div>
      <div className="host">
        <div className="host-body">
          <img className="rig rig-body" src={hostBody} alt="ELVORA host in a yellow kurta, cream dhoti and angavastram" draggable={false} />
          <img className="rig rig-arm-l" src={hostArmLeft} alt="" draggable={false} />
          <img className="rig rig-arm-r" src={hostArmRight} alt="" draggable={false} />
          <i className="cheek cheek-l" /><i className="cheek cheek-r" />
          <i className="mouth" />
        </div>
      </div>
      <div className="guide-controls">
        <button type="button" onClick={onToggleMute} aria-pressed={muted} aria-label={muted ? 'Unmute host voice' : 'Mute host voice'} title={muted ? 'Unmute voice' : 'Mute voice'}>
          <Icon name={muted ? 'volumeOff' : 'volume'} size={16} />
        </button>
        <button type="button" onClick={onReplay} aria-label="Replay host voice" title="Replay voice"><Icon name="replay" size={16} /></button>
      </div>
    </aside>
  )
}
/* Resort walkthrough video: plays muted while visible, pauses when scrolled away; native controls allow sound. */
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
      <video ref={ref} src={RESORT_VIDEO} poster={RESORT_POSTER} muted loop playsInline controls preload="metadata" aria-label="Wild Woods Resort, Anaikatti — resort walkthrough" onError={() => setFailed(true)} />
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
/*  App                                                                */
/* ------------------------------------------------------------------ */
export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoMuted, setVideoMuted] = useState(true)
  const [videoError, setVideoError] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [registered, setRegistered] = useState(false)
  const [name, setName] = useState('')
  const [phase, setPhase] = useState<PhaseId>('story')
  const narrator = useNarrator()
  const spoke = useRef(false)

  useEffect(() => {
    document.body.style.overflow = galleryOpen !== null ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [galleryOpen])

  useEffect(() => {
    if (galleryOpen === null) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setGalleryOpen(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [galleryOpen])

  /** Select a phase: the host speaks + gestures; optionally scrolls to / highlights the matching section. */
  const go = (id: PhaseId, opts: { scroll?: boolean } = {}) => {
    spoke.current = true
    setPhase(id)
    narrator.speak(id)
    if (opts.scroll) pointTo(phases.find((p) => p.id === id)!.target)
  }
  /** Section was clicked/touched — only react when it is a different phase than the current one. */
  const enter = (id: PhaseId) => { if (id !== phase) go(id) }

  // Browsers block audio until the visitor interacts — greet after the very first interaction.
  const { speak } = narrator
  useEffect(() => {
    const first = () => {
      window.removeEventListener('pointerdown', first, true)
      window.removeEventListener('keydown', first, true)
      window.setTimeout(() => { if (!spoke.current) { spoke.current = true; speak('story') } }, 450)
    }
    window.addEventListener('pointerdown', first, true)
    window.addEventListener('keydown', first, true)
    return () => { window.removeEventListener('pointerdown', first, true); window.removeEventListener('keydown', first, true) }
  }, [speak])

  const toggleAudio = () => {
    const next = !videoMuted
    setVideoMuted(next)
    const v = videoRef.current
    if (v) {
      v.muted = next
      if (!next) void v.play().catch(() => undefined)
    }
  }

  const submitRegistration = (e: FormEvent) => {
    e.preventDefault()
    setRegistered(true)
    setPhase('registration')
    window.setTimeout(() => document.querySelector('#digital-pass')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)
  }

  return (
    <div className="site-shell">
      <header className="nav">
        <a className="brand" href="#top" aria-label="Elvora home">
          <span className="brand-mark">E</span>
          <span>ELVORA<small>Celebrate the light</small></span>
        </a>
        <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
          {navItems.map((item) => <a key={item.label} href={`#${item.label.toLowerCase().replace(' ', '-')}`} onClick={() => { setMenuOpen(false); if (item.phase) go(item.phase) }}>{item.label}</a>)}
        </nav>
        <a className="nav-ticket" href="#tickets" onClick={() => go('registration')}><Icon name="ticket" /> Get tickets</a>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation"><Icon name={menuOpen ? 'close' : 'menu'} /></button>
      </header>

      <main id="top">
        {/* ---------------- HERO: video (left) + headline (right) ---------------- */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-sun sun-one" /><div className="hero-sun sun-two" />
          <div className="petal-field" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>

          <div className="hero-video-col">
            <figure className="film-frame">
              <video
                ref={videoRef}
                className="hero-film"
                src="/video/elvora-intro.mp4"
                poster="/assets/haldi-celebration.png"
                autoPlay
                muted={videoMuted}
                loop
                playsInline
                preload="metadata"
                aria-label="ELVORA resort celebration film"
                onError={() => setVideoError(true)}
              />
              {videoError && (
                <div className="film-missing">
                  <Icon name="camera" size={30} />
                  <b>Add your resort film</b>
                  <small>Place an MP4 at<br />public/video/elvora-intro.mp4</small>
                </div>
              )}
              <figcaption>
                <span className="film-tag"><i /> ELVORA · RESORT CELEBRATION</span>
                {!videoError && (
                  <button type="button" className="sound-toggle" onClick={toggleAudio} aria-pressed={!videoMuted} aria-label={videoMuted ? 'Turn sound on' : 'Mute sound'}>
                    <Icon name={videoMuted ? 'volumeOff' : 'volume'} size={17} />
                    <span>{videoMuted ? 'SOUND OFF' : 'SOUND ON'}</span>
                  </button>
                )}
              </figcaption>
            </figure>
          </div>

          <div className="hero-copy">
            <p className="eyebrow"><span /> Haldi &amp; Ethnic Day · {EVENT.dates}</p>
            <h1 id="hero-title">A celebration<br />dipped in <em>sunshine.</em></h1>
            <p className="hero-intro">Step into ELVORA—where tradition glows, friendships bloom and every frame feels like a festival.</p>
            <div className="hero-actions">
              <a href="#tickets" className="button primary" onClick={() => go('registration')}>Reserve your pass <Icon name="arrow" /></a>
              <button className="text-button" onClick={() => document.querySelector('#experience')?.scrollIntoView({ behavior: 'smooth' })}><span className="play">▶</span> Explore the day</button>
            </div>
            <div className="hero-meta">
              <div><Icon name="calendar" /><span><small>SAVE THE DATE</small>DECEMBER 19 </span></div>
              <div><Icon name="clock" /><span><small>THE MOMENT</small>9:00 AM – 4:00 PM</span></div>
              <div><Icon name="ticket" /><span><small>TICKET</small>{EVENT.priceLabel.toUpperCase()}</span></div>
            </div>
          </div>
          <a href="#story" className="scroll-cue"><span>SCROLL TO CELEBRATE</span><i><Icon name="arrow" /></i></a>
        </section>

        <section className="brand-reveal" id="story" onClick={() => enter('story')}>
          <p className="kicker">THE NAME OF THE CELEBRATION</p>
          <div className="reveal-logo"><span>ELVORA</span><i><Icon name="sparkle" size={34} /></i></div>
          <p className="reveal-line">Born from <em>élan</em> and <em>aura</em> — a day for every beautiful version of you.</p>
          <div className="marquee"><div>HALDI <b>✦</b> HERITAGE <b>✦</b> HAPPINESS <b>✦</b> HALDI <b>✦</b> HERITAGE <b>✦</b> HAPPINESS <b>✦</b></div></div>
        </section>

        {/* ---------------- Phases: tap a card, the guide responds ---------------- */}
        <section className="host-section" id="experience">
          <div className="section-heading center">
            <p className="kicker">YOUR GUIDE TO THE GOLDEN DAY</p>
            <h2>Follow the <em>yellow.</em></h2>
            <p className="section-sub">Tap any phase of the day and your ELVORA host will show you around.</p>
          </div>
          <div className="phase-grid">
            {phases.map((p, i) => (
              <button key={p.id} className={phase === p.id ? 'phase-card active' : 'phase-card'} onClick={() => go(p.id, { scroll: true })} aria-pressed={phase === p.id}>
                <span className="phase-num">0{i + 1}</span>
                <span className="phase-icon"><Icon name={p.icon} size={24} /></span>
                <b>{p.label}</b>
                <small>{p.blurb}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="intro-grid" onClick={() => enter('story')}>
          <div className="intro-image"><img src="/assets/haldi-celebration.png" alt="Friends celebrating Haldi under marigold flowers" /><span>THE GOLDEN HOUR<br />LASTS ALL DAY.</span></div>
          <div className="intro-copy">
            <p className="kicker">HALDI &amp; ETHNIC DAY · {EVENT.dates.toUpperCase()}</p>
            <h2>Tradition,<br /><em>reimagined.</em></h2>
            <p className="lead">Not just an event. A bright, beautiful pause from the everyday.</p>
            <p>Come for the colour, stay for the connections. ELVORA brings our campus together through music, rituals, style and the kind of joy that looks good on everyone.</p>
            <div className="mini-stats"><div><b>05</b><span>Signature<br />experiences</span></div><div><b>01</b><span>Complete<br />day</span></div><div><b>∞</b><span>Golden<br />memories</span></div></div>
          </div>
        </section>

        {/* ---------------- Activities (+ Photobooth) ---------------- */}
        <section className="activities" id="activities">
          <div className="section-heading split">
            <div><p className="kicker">THE ELVORA EXPERIENCE</p><h2>Made for your<br /><em>highlight reel.</em></h2></div>
            <p>Every corner holds a new reason to smile. Wander, play, dance—or simply soak in the glow.</p>
          </div>
          <div className="activity-grid">
            {activities.map((item) => <article key={item.title} className="activity-card" onClick={() => enter('activities')}>
              <div className="card-top"><span><Icon name={item.icon} size={26} /></span><small>{item.number}</small></div>
              <h3>{item.title}</h3><p>{item.text}</p><a href="#tickets" aria-label={`Explore ${item.title}`}><Icon name="arrow" /></a>
            </article>)}

            <article className="activity-card photobooth-card" onClick={() => enter('activities')}>
              <div className="photobooth-photo">
                <Photo src="/assets/activities/photobooth.jpg" alt="Guests posing together at the ELVORA photobooth" label="Photobooth" />
              </div>
              <div className="photobooth-body">
                <div className="card-top"><span><Icon name="camera" size={26} /></span><small>05</small></div>
                <h3>Photobooth</h3>
                <p>Step inside, strike a pose and capture memorable pictures with your friends — fun props, golden-hour smiles and keepsakes of your Haldi day.</p>
                <a href="#tickets" aria-label="Explore Photobooth"><Icon name="arrow" /></a>
              </div>
            </article>
          </div>
        </section>

        {/* ---------------- Dress code: separate men / women cards ---------------- */}
        <section className="dress-code" id="dress-code" onClick={() => enter('dress')}>
          <div className="section-heading center">
            <p className="kicker">THE DRESS CODE EDIT</p>
            <h2>Dress like <em>daylight.</em></h2>
            <p className="section-sub">Yellow, cream and a little gold. Choose your look.</p>
          </div>
          <div className="dress-grid">
            <article className="dress-card">
              <div className="dress-photo"><Photo src="/assets/dress/men-dress-code.jpg" alt="Man in a yellow kurta with cream dhoti and angavastram" label="Men's dress code — full-body photo" /></div>
              <div className="dress-info">
                <small className="kicker">FOR HIM</small>
                <h3>Men’s Dress Code</h3>
                <ul>
                  {['Traditional yellow kurta', 'Cream or white dhoti / veshti', 'Optional: angavastram, juttis & a pocket of marigolds'].map((t) => <li key={t}><Icon name="check" />{t}</li>)}
                </ul>
              </div>
            </article>
            <article className="dress-card">
              <div className="dress-photo"><Photo src="/assets/dress/women-dress-code.jpg" alt="Woman in a yellow and cream lehenga with floral styling" label="Women's dress code — full-body photo" /></div>
              <div className="dress-info">
                <small className="kicker">FOR HER</small>
                <h3>Women’s Dress Code</h3>
                <ul>
                  {['Yellow or cream lehenga', 'Elegant ethnic styling with soft drapes', 'Fresh florals, jhumkas & golden accents'].map((t) => <li key={t}><Icon name="check" />{t}</li>)}
                </ul>
              </div>
            </article>
          </div>
          <div className="swatches center-swatches"><span style={{ background: '#F5C928' }} /><span style={{ background: '#FFE89A' }} /><span style={{ background: '#FFF4D6' }} /><span style={{ background: '#FFFDF5' }} /><small>THE PALETTE</small></div>
        </section>

        {/* ---------------- Resort (own phase) ---------------- */}
        <section className="resort" id="resort" onClick={() => enter('resort')}>
          <div className="section-heading split">
            <div><p className="kicker">THE RESORT</p><h2>Wild Woods<br /><em>Resort.</em></h2></div>
            <p>Our Haldi &amp; Ethnic Day takes over Wild Woods Resort in Anaikatti, Coimbatore — an outdoor resort surrounded by greenery, made for a full day of celebration.</p>
          </div>
          <ResortVideo />
          <div className="resort-bar">
            <span><Icon name="map" /><b>Wild Woods Resort</b><small>Anaikatti, Coimbatore, Tamil Nadu</small></span>
            <a className="button outline" href={MAPS_URL} target="_blank" rel="noreferrer">View on Google Maps <Icon name="arrow" /></a>
          </div>
        </section>

        <section className="venue" id="venue" onClick={() => enter('location')}>
          <div className="venue-card">
            <div className="venue-copy">
              <p className="kicker">WHERE WE GATHER</p>
              <h2>Find your<br /><em>way here.</em></h2>
              <p>Directions to Wild Woods Resort, Anaikatti. Tap the map, or open it in Google Maps for turn-by-turn navigation.</p>
              <address>Wild Woods Resort<br />Anaikatti, Coimbatore, Tamil Nadu</address>
              <a className="button outline" href={MAPS_URL} target="_blank" rel="noreferrer">Open in maps <Icon name="arrow" /></a>
            </div>
            <div className="map-art" aria-label="Map showing Wild Woods Resort, Anaikatti">
              <div className="map-road road-one" /><div className="map-road road-two" /><div className="map-road road-three" />
              <div className="map-pin"><span><Icon name="map" /></span><b>WILD WOODS</b><small>ANAIKATTI</small></div>
              <iframe className="map-frame" title="Wild Woods Resort, Anaikatti on Google Maps" src={MAPS_EMBED} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
            </div>
          </div>
          <div className="venue-facts"><div><Icon name="clock" /><span><small>ARRIVE BY</small><b>9:00 AM</b></span></div><div><Icon name="map" /><span><small>PLACE</small><b>Anaikatti, Coimbatore</b></span></div><div><Icon name="calendar" /><span><small>DATES</small><b>December 19 &amp; 20</b></span></div></div>
        </section>

        {/* ---------------- Realistic gallery ---------------- */}
        <section className="gallery-section" id="gallery">
          <div className="section-heading center"><p className="kicker">FRAMES FROM THE FEELING</p><h2>What it <em>looks like.</em></h2><p className="section-sub">Friends, colour, water, music and a resort full of joy.</p></div>
          <div className="gallery-grid">
            {gallery.map((image, index) => <button key={image.src} className={`gallery-item g${index + 1}`} onClick={() => setGalleryOpen(index)} aria-label={`Open photo: ${image.title}`}>
              <Photo src={image.src} alt={image.title} label={image.title} /><span><Icon name="camera" />{image.title}</span>
            </button>)}
          </div>
        </section>

        {/* ---------------- Tickets ---------------- */}
        <section className="tickets" id="tickets" onClick={() => enter('registration')}>
          <div className="ticket-heading"><p className="kicker">RESERVE YOUR PLACE IN THE SUN</p><h2>Your golden day<br /><em>starts here.</em></h2><p>Bring your brightest self. Registration takes less than a minute.</p></div>
          <div className="ticket-builder">
            <div className="ticket-options">
              <div className="ticket-single">
                <span><small>ELVORA · HALDI &amp; ETHNIC DAY</small><b>Complete-day pass</b><em>{EVENT.dates} · {EVENT.time}</em></span>
                <strong>{EVENT.priceLabel}</strong>
              </div>
              <div className="quantity"><span><small>NUMBER OF PASSES</small><b>{quantity === 1 ? 'Individual entry' : `${quantity} guests`}</b></span><div><button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label="Fewer passes">−</button><b>{quantity}</b><button type="button" onClick={() => setQuantity(Math.min(8, quantity + 1))} aria-label="More passes">+</button></div></div>
            </div>
            <form className="register-form" onSubmit={submitRegistration}>
              <label><span>YOUR NAME</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" /></label>
              <label><span>EMAIL ADDRESS</span><input required type="email" placeholder="you@example.com" /></label>
              <label><span>MOBILE NUMBER</span><input required type="tel" placeholder="+91 00000 00000" /></label>
              <label><span>COLLEGE / ORGANISATION</span><input required placeholder="Where are you joining from?" /></label>
              <button className="button register-button" type="submit">Reserve my pass · {formatINR(EVENT.price * quantity)}<Icon name="arrow" /></button>
              <p><Icon name="check" /> No payment will be collected in this prototype.</p>
            </form>
          </div>
        </section>

        <section className={registered ? 'digital-pass revealed' : 'digital-pass'} id="digital-pass">
          <div className="pass-intro">
            <p className="kicker">{registered ? 'YOUR RESERVATION PREVIEW' : 'A LITTLE PREVIEW'}</p>
            <h2>{registered ? <>You’re on the <em>golden list.</em></> : <>This could be<br /><em>yours.</em></>}</h2>
            <p>Your ELVORA digital pass—made for your wallet and your camera roll.</p>
          </div>
          <div className="pass">
            <div className="pass-main">
              <div className="pass-brand"><span className="brand-mark">E</span><b>ELVORA<small>HALDI &amp; ETHNIC DAY</small></b></div>
              <span className="pass-type">COMPLETE-DAY PASS</span>
              <div className="pass-title">DRESSED IN<br /><em>DAYLIGHT.</em></div>
              <div className="pass-data"><div><small>GUEST</small><b>{name || 'YOUR NAME'}</b></div><div><small>DATE</small><b>{EVENT.datesShort}</b></div><div><small>TIME</small><b>9 AM – 4 PM</b></div></div>
            </div>
            <div className="pass-stub">
              <span>ADMIT</span><strong>{quantity}</strong><small>GUEST{quantity > 1 ? 'S' : ''}</small>
              <div className="qr" aria-label="Decorative QR code"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
              <b>ELV•1226</b>
            </div>
          </div>
        </section>

        {/* ---------------- Sangeeth disclaimer ---------------- */}
        <section className="sangeeth" id="sangeeth" aria-labelledby="sangeeth-title">
          <div className="sangeeth-card">
            <div className="sangeeth-copy">
              <p className="kicker"><Icon name="sparkle" size={14} /> A LITTLE NOTE</p>
              <div className="bulbs" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--b': i } as CSSProperties} />)}</div>
              <h2 id="sangeeth-title">Sangeeth is planned that night.</h2>
              <p className="sangeeth-dm"><a href={CONTACT.instagram} target="_blank" rel="noreferrer">If interested, DM us.</a></p>
            </div>
            <div className="sangeeth-photo">
              <Photo src="/assets/sangeeth-night.jpg" alt="Night-time Sangeeth celebration with warm lights, music and dancing" label="Sangeeth night celebration" />
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="footer-brand">ELVORA <span>✦</span></div>
        <p>Come bright. Leave brighter.</p>
        <div>
          <a href={CONTACT.instagram} target="_blank" rel="noreferrer">Instagram {CONTACT.instagramHandle}</a>
          <a href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <a href={`tel:${CONTACT.phone}`}>Call {CONTACT.phoneLabel}</a>
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        </div>
        <small>© 2026 ELVORA · A FRONTEND EVENT PROTOTYPE</small>
      </footer>

      <Guide phaseId={phase} speaking={narrator.speaking} muted={narrator.muted} onToggleMute={narrator.toggleMute} onReplay={() => go(phase)} />

      {galleryOpen !== null && <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setGalleryOpen(null)}>
        <button aria-label="Close gallery"><Icon name="close" size={28} /></button>
        <Photo src={gallery[galleryOpen].src} alt={gallery[galleryOpen].title} label={gallery[galleryOpen].title} />
        <p>{gallery[galleryOpen].title}</p>
      </div>}
    </div>
  )
}
