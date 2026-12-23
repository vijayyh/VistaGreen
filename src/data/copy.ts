/**
 * All site text. PLACEHOLDER copy — written as realistic drafts for
 * VistaGreen to review and replace. Contact details are dummies.
 */
export const brand = {
  name: 'VistaGreen',
  tagline: 'Real estate & construction',
  logo: '/logo.svg',
}

export const nav = {
  links: [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'services', label: 'Services' },
    { id: 'homes', label: 'Homes' },
    { id: 'projects', label: 'Projects' },
    { id: 'partners', label: 'Partners' },
    { id: 'contact', label: 'Contact' },
  ],
  cta: 'Enquire',
  menu: 'Menu',
  nightMode: 'Night view',
  toNight: 'See it at night',
  toDay: 'Back to golden hour',
  close: 'Close',
}

export const intro = {
  acts: [
    {
      index: '01',
      eyebrow: 'Foundation',
      title: 'Every tower starts with the ground beneath it.',
      body: 'Scroll to watch Vista One go up, floor by floor.',
    },
    {
      index: '02',
      eyebrow: 'Structure',
      title: 'Steel, concrete and block, in the right order.',
      body: 'Rebar first, then columns and slabs, then walls. Every floor is checked before the next one rises.',
    },
    {
      index: '03',
      eyebrow: 'Finish',
      title: 'Towers, homes and places built to last.',
      body: 'VistaGreen plans, builds and delivers real estate, from first sketch to handover.',
    },
  ],
  scrollHint: 'Scroll',
  explore: 'Explore our projects',
  exploreMobile: 'See our projects',
  enquire: 'Enquire',
}

export const explore = {
  overview: 'Overview',
  prev: 'Previous',
  next: 'Next',
  exit: 'Back to page',
  hint: 'Click anywhere to go there · drag to look around · scroll to zoom',
  keys: '← → to step · Esc to go back',
  lobbyHint: 'Drag to look around · click the floor to walk · Esc to leave',
}

export const panel = {
  close: 'Close',
  status: 'Status',
  location: 'Location',
  gallery: 'Gallery',
  galleryPending: 'Computer-generated preview. Photographs will follow.',
  enquire: 'Enquire about this project',
  stepInside: 'Step inside the lobby',
  lobby: {
    eyebrow: 'Vista One · Inside',
    title: 'The lobby',
    summary:
      'A calm stone hall with reception, lounges and lifts to every floor. Placeholder interior; the final design will follow the architect’s drawings.',
    hint: 'Drag to look around. Click the floor to walk.',
  },
  partnersEyebrow: 'Network',
  partnersTitle: 'Partners & associates',
  partnersSummary: 'The companies and people we build with. Names will be added soon.',
}

export const about = {
  eyebrow: 'About',
  title: 'A builder that stays with a project from the first line to the last key.',
  body: [
    'VistaGreen is a real estate and construction company. We develop and build towers, homes and commercial spaces, and we manage each project ourselves, from land and design through construction to handover.',
    'This text is a placeholder. VistaGreen’s own story, history and figures will replace it.',
  ],
  principles: [
    { title: 'Plan', body: 'Careful site study, design and approvals before ground is broken.' },
    { title: 'Build', body: 'In-house project management, trusted contractors and clear timelines.' },
    { title: 'Deliver', body: 'Quality checks at every stage and support long after handover.' },
  ],
}

export const projectsSection = {
  eyebrow: 'Projects',
  title: 'What we build',
  open: 'See it in 3D',
  openPhone: 'View project',
  note: 'Pictures are computer-generated previews.',
}

/** The homes of Vista One on the page. */
export const homesSection = {
  title: 'Walk through your home before it is built.',
  body: 'Pick a room to look at it, then step inside in 3D. Every level of Vista One has four corner homes, each with its own view.',
  step: 'Step inside in 3D',
  /** Phones show pictures instead of the 3D walk. */
  stepPhone: 'See this home',
  bodyPhone: 'Pick a room to look at it. Every level of Vista One has four corner homes, each with its own view. On a computer you can walk through them in 3D.',
  choose: 'Choose your floor',
  enquire: 'Ask about these homes',
  levels: 'Levels',
  free: 'Homes available',
  /** The home opened by “Step inside”. */
  showLevel: 30,
  showHome: 'B' as const,
}

export const share = {
  copy: 'Copy link',
  done: 'Link copied',
  failed: 'Copy the address bar',
}

export const partnersSection = {
  eyebrow: 'Partners',
  title: 'Partners & associates',
  body: 'The group companies, consultants and associates behind our work.',
}

export const contact = {
  eyebrow: 'Contact',
  title: 'Talk to us about a home, an office or a partnership.',
  phoneLabel: 'Call',
  phone: '+00 000 000 0000',
  phoneHref: 'tel:+000000000000',
  whatsappLabel: 'WhatsApp',
  whatsappHref: 'https://wa.me/000000000000',
  emailLabel: 'Email',
  email: 'hello@vistagreen.example',
  addressLabel: 'Office',
  address: 'Address to be confirmed',
  mapPending: 'Map — location to be confirmed',
  form: {
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    interest: 'Interested in',
    interestGeneral: 'General enquiry',
    message: 'Message',
    submit: 'Send enquiry',
    required: 'Please add your name and either an email or phone number.',
    pending:
      'Thank you. The enquiry form is not connected yet, so nothing was sent. Please call or message us on WhatsApp for now.',
  },
}

export const footer = {
  blurb: 'Real estate and construction: homes, workplaces and public buildings, planned and built by one team.',
  explore: 'Explore',
  reach: 'Contact',
  backToTop: 'Back to top',
  note: 'Preview site. Projects, partners and contact details are placeholders.',
  rights: 'All rights reserved.',
}

export const loader = {
  label: 'Loading',
}

/** Floor picker, floor view and room view of Vista One. */
export const homes = {
  open: 'Choose a floor and walk inside',
  eyebrow: 'Vista One · Homes',
  title: 'Choose a floor',
  body: 'Point at the tower or pick a level. Each floor has four corner homes around the lifts.',
  list: 'Levels',
  back: 'Back to the building',
  backToFloors: 'All floors',
  backToFloor: 'Floor view',
  exit: 'Back to page',
  home: 'Home',
  level: 'Level',
  free: 'available',
  none: 'Fully taken',
  status: 'Status',
  size: 'Size',
  baths: 'Bathrooms',
  rooms: 'Rooms',
  walk: 'Walk inside',
  enquire: 'Enquire about this home',
  cardHint: 'Click to open this floor',
  floorHint: 'Click a room to step inside · drag to turn · scroll to zoom',
  roomHint: 'Drag to look around · click the floor to walk · Esc for the floor view',
  note: 'Preview layout. Sizes and availability are placeholders.',
  up: 'One level up',
  down: 'One level down',
  gallery: 'Inside the homes',
}

/** Strip under the 3D intro: the flagship project, one click away. */
export const featured = {
  eyebrow: 'Now building',
  projectId: 'vista-one',
  line: 'Mixed-use tower · City centre',
  cta: 'Discover Vista One',
  explore: 'Walk around it in 3D',
}

/** PLACEHOLDER figures — replace with VistaGreen's real numbers. */
export const stats = {
  note: 'Placeholder figures, to be confirmed.',
  items: [
    { value: 25, suffix: '+', label: 'Years building' },
    { value: 40, suffix: '+', label: 'Projects delivered' },
    { value: 3, suffix: 'M', label: 'Sq ft developed' },
    { value: 2500, suffix: '+', label: 'Families housed' },
  ],
}

export const services = {
  eyebrow: 'Capabilities & delivery',
  title: 'Two disciplines, one team.',
  body: 'We develop our own homes and workplaces, and we build for public and private clients, with engineering kept in-house.',
  lines: [
    {
      id: 'development' as const,
      title: 'Real estate & development',
      body: 'Residential and commercial projects we plan, fund, build and sell, from land to handover.',
      cta: 'Development projects',
    },
    {
      id: 'construction' as const,
      title: 'Construction & infrastructure',
      body: 'Civil construction for clients, delivered safely, precisely and on time.',
      cta: 'Construction projects',
    },
  ],
  view: 'View',
}

export const projectFilters = {
  all: 'All',
  label: 'Filter projects',
}

/** PLACEHOLDER testimonials — sample wording until real residents and clients are quoted. */
export const testimonials = {
  eyebrow: 'In their words',
  title: 'What people say about living and working in our buildings.',
  sample: 'Sample text',
  prev: 'Previous testimonial',
  next: 'Next testimonial',
  items: [
    {
      quote: 'The team kept us informed at every stage, and the handover happened on the date they promised.',
      name: 'Resident name pending',
      role: 'Homeowner, Green Court',
    },
    {
      quote: 'Quality you can see in the details: the finishes, the light, the way the common spaces are looked after.',
      name: 'Resident name pending',
      role: 'Homeowner, Green Court',
    },
    {
      quote: 'A contractor that solves problems before they reach us. We would build with them again.',
      name: 'Client name pending',
      role: 'Client, Vista Exchange',
    },
  ],
}

export const closingCta = {
  eyebrow: 'Start a conversation',
  title: 'Looking for a new home, an office, or a builder for your next project?',
  cta: 'Get in touch',
  call: 'Call us',
}

/** Floating contact button. */
export const quickContact = {
  open: 'Contact options',
  title: 'Get in touch',
  subtitle: 'How can we help?',
  whatsapp: 'WhatsApp',
  call: 'Call',
  enquire: 'Send an enquiry',
  close: 'Close',
}
