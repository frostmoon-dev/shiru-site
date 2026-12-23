/**
 * Every word on the site lives here. Edit this file; no component needs touching.
 *
 * Anything marked `TODO` is placeholder copy written in Teha's voice so the layout reads
 * properly. Replace it before launch. Search the repo for "TODO:" to find all of them.
 */

/** The personal site. */
export const site = {
  name: 'Teha',
  /** Used for the mailto fallback, the contact icons and the footer. */
  email: 'shirubawing@gmail.com',
  locale: 'en',
  title: 'Teha · ERP by day, words by night',
  description:
    'Teha: an ERP developer by day who wanders into peculiar projects by night. A site that sinks as you read it.',
  ogImage: '/og.png',
  ogImageAlt: 'The name Teha lying under black water, among white roses that are bleeding.',
} as const;

/**
 * The work page (and the recruiter-only site). Nothing here points at the personal side:
 * the professional name, the CV's email address, LinkedIn.
 */
export const work = {
  name: 'Nurfatihah Muhammad',
  email: 'fatihahmuhd467@gmail.com',
  linkedin: 'https://www.linkedin.com/in/fatihahmuhd/',
  title: 'Nurfatihah Muhammad · Dynamics 365 F&O Developer',
  description:
    'Nurfatihah Muhammad: Microsoft Dynamics 365 Finance & Operations developer in Malaysia. X++, SSRS reports and extensions. Résumé, employment history and contact.',
  ogImage: '/og-work.png',
  ogImageAlt: 'The name Nurfatihah standing on still, pale water, with its reflection below.',
  lead: 'Microsoft Dynamics 365 Finance & Operations developer. X++, SSRS reports and extensions; requirements in, working solutions out.',
  linkedinLabel: 'LinkedIn',
  emailLabel: 'Email',
  /** On the personal site: the way into the work page. */
  cta: 'See my work',
} as const;

export type Chapter = { id: string; nav: string; title: string };

/** The personal page goes down: the surface, the waterline, the deep, the riverbed. */
export const homeChapters = {
  waterline: { id: 'waterline', nav: 'About', title: 'Above and below' },
  deep: { id: 'deep', nav: 'Belongings', title: 'What the water kept' },
  letter: { id: 'letter', nav: 'Write', title: 'Leave it with the river' },
} satisfies Record<string, Chapter>;

/** The work page never leaves the surface. */
export const workChapters = {
  record: { id: 'record', nav: 'Résumé', title: 'On the record' },
  stack: { id: 'stack', nav: 'Tools', title: 'How deep it goes' },
  history: { id: 'history', nav: 'Experience', title: 'The long way here' },
  contact: { id: 'contact', nav: 'Contact', title: 'Leave a message' },
} satisfies Record<string, Chapter>;

export const ui = {
  skip: 'Skip to the content',
  navLabel: 'Chapters',
  menu: 'Menu',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  backHome: 'Back to Teha',
  newTab: '(opens in a new tab)',
};

export const hero = {
  name: 'Teha',
  lines: 'A dreamer. An overthinker. A creator.',
  tagline: 'I make a living out of things that make sense. The rest keeps me awake.',
  /** Under the name. */
  sinking: 'Some things don’t leave. They sink.',
  listen: 'Listen underwater',
  listening: 'Back to silence',
};

/** The beach above the water (/shore/). */
export const shore = {
  name: 'The shore',
  title: 'Some things come back with the tide.',
  lead: 'Write in the sand. The sea will read it, and then it will be gone.',
  back: 'Go back under',
  /** The ways up to it: from the opening, from the bottom, and in the menu. */
  rise: 'Rise to the shore',
  up: 'Or all the way up, to the shore',
  nav: 'Shore',
  /** Writing without a pointer. */
  write: { label: 'A word for the sand', hint: 'A word', button: 'Write it', done: (word: string) => `“${word}” is in the sand.` },
};

export const about = {
  /** Lead under the title. */
  lead: 'I build and fix systems to keep everything in balance. Some things, however, refuse to be fixed. Perhaps that is the difference between the sentient and the lifeless.',
  /** Stands above the waterline. */
  day: {
    title: 'By day',
    body: 'By day, I’m an ERP developer. I spend my time shaping business logic, extending existing systems, and bringing new functionality into existence. I have a particular fondness for starting with a requirement, following its logic, and turning an idea into something tangible. There’s a certain pleasure in creating order where there was once only possibility.',
  },
  /** What the water shows instead of its reflection. */
  night: {
    title: 'By night',
    body: 'By night, I tend to wander a little further into my own imagination. I have a habit of collecting interests, entertaining peculiar ideas, and turning passing thoughts into projects. Some become websites, some become experiments, and others remain little fragments of something I haven’t quite figured out yet. I enjoy the process of bringing an idea into existence, even if I occasionally leave a trail of unfinished things behind me.',
  },
  facts: [
    { term: 'Hours', detail: 'Late nights, quiet rooms' },
    { term: 'Lives in', detail: 'Malaysia' },
    { term: 'Curiosities', detail: 'An unreasonable number' },
    { term: 'By day', detail: 'ERP developer', href: '/work/' },
  ] as { term: string; detail: string; href?: string }[],
};

/**
 * The résumé. Roles and dates follow LinkedIn (newer than the PDF); the PDF is
 * public/media/Nurfatihah-Muhammad-CV.pdf.
 */
export const record = {
  lead: 'A Microsoft Dynamics 365 Finance & Operations and Business Central technical developer with over four years of experience. X++, SSRS reports and extensions; requirements in, working solutions out.',
  facts: [
    { term: 'Now', detail: 'D365 F&O Associate Developer, LOGISTEED Solutions Asia-Pacific Sdn. Bhd. (Feb 2026 – present)' },
    { term: 'Before', detail: 'COMM-iT Group: Software Developer (Feb 2023 – Apr 2026), Junior Consultant (Feb 2022 – Feb 2023)' },
    { term: 'Certified', detail: 'Microsoft Certified: Dynamics 365 Finance and Operations Apps Developer Associate (June 2023)' },
    { term: 'Studied', detail: 'Bachelor of Electronic Engineering (Computer) with Honours, Universiti Malaysia Sabah (2016 – 2020)' },
    { term: 'Based in', detail: 'Selangor, Malaysia' },
  ],
  skillsLabel: 'Skills',
  skills: [
    'X++',
    'SSRS reports',
    'Forms & data entities',
    'Extensions',
    'Business Central',
    'AL',
    'SQL Server',
    'E-invoicing',
    'Security roles',
    'Solution design',
    'Debugging & code review',
  ],
  pdf: {
    href: '/media/Nurfatihah-Muhammad-CV.pdf',
    filename: 'Nurfatihah-Muhammad-CV.pdf',
    size: 'PDF, 1 page, 2.7 MB',
  },
  download: 'Download the résumé',
  view: 'Or read it in the browser',
  previewAlt: 'The first page of the résumé: Nurfatihah Muhammad, professional summary, skills, experience and education.',
};

export type Curiosity = {
  id: string;
  title: string;
  /** A drowned cut-out in src/assets/water (made from Teha's own by scripts/art/drown.py). */
  image: string;
  body: string;
  items?: string[];
  links?: { label: string; href: string }[];
  /** Carries the button for Teha's own track. */
  playsMusic?: boolean;
};

/** Hobbies, as things that sank. Everything here is from Teha. */
export const curiosities = {
  lead: 'These are the nine things I keep when nobody is paying me to. Come close and they remember the light.',
  play: 'Play the tea party',
  pause: 'Stop the music',
  cards: [
    {
      id: 'cats',
      image: 'cat',
      title: 'Cats',
      body: 'Cats, always. The best colleagues: quiet, warm, and they never ask for a status update.',
    },
    {
      id: 'coffee',
      image: 'coffee',
      title: 'Iced coffee',
      body: 'The official fuel. Always iced, at any hour, in any weather.',
    },
    {
      id: 'worlds',
      image: 'mirror',
      title: 'Worlds I play in',
      body: 'Where my evenings go, and where half my characters come from.',
      items: ['Fate/Grand Order', 'Genshin Impact', 'Honkai: Star Rail', 'Wuthering Waves'],
    },
    {
      id: 'characters',
      image: 'book',
      title: 'Characters & AUs',
      body: 'Taking someone I love and asking who they’d be somewhere else. Half my side projects exist so they have somewhere to talk.',
    },
    {
      id: 'cosplay',
      image: 'hat',
      title: 'Cosplay',
      body: 'I buy my cosplays rather than sew them. The craft I care about is choosing who to be for a day.',
    },
    {
      id: 'translation',
      image: 'heart',
      title: 'Between two tongues',
      body: 'I translate between English and Malay. Some words have no twin on the other side; you learn to walk around them politely.',
    },
    {
      id: 'building',
      image: 'building',
      title: 'Things I build for fun',
      body: 'Chat apps where my characters can answer back, a messenger for two, a tracker that judges my spending, and over a hundred VS Code colour themes.',
      links: [{ label: 'All of it on GitHub', href: 'https://github.com/frostmoon-dev' }],
    },
    {
      id: 'music',
      image: 'cassette',
      title: 'Dark lullabies',
      body: 'Music boxes, ticking clocks and things that sound slightly wrong. The tea party playing on this site is my own, made with Suno.',
      playsMusic: true,
    },
    {
      id: 'aesthetic',
      image: 'rose',
      title: 'The aesthetic',
      body: 'American Horror Story, Alice in Wonderland and a little Violet Harmon. Lately, Agnes Obel. You may have noticed.',
    },
  ] satisfies Curiosity[],
};

/**
 * The work page's tech stack, from the deepest water to the shallowest. From Teha's earlier portfolio
 * (frostmoon-dev/my-portfolio, content/skills.ts): no bars, no percentages, just what's at each depth.
 */
export const techStack = {
  lead: 'From the deepest water up. The two deepest layers pay the bills; the rest is how I build everything else.',
  layers: [
    { name: 'Enterprise applications', note: 'Where the day job lives.', items: ['Dynamics 365 Finance & Operations', 'Business Central (AL)', 'SSRS', 'Data entities', 'Workflow'] },
    { name: 'Core development', note: 'The languages I think in.', items: ['X++', 'TypeScript', 'JavaScript', 'SQL Server'] },
    { name: 'Frontend', note: 'Web apps, built properly.', items: ['Next.js', 'React', 'Tailwind CSS', 'PWA', 'Supabase', 'Prisma', 'PostgreSQL'] },
    { name: 'Motion & interface', note: 'Motion, colour and places like this one.', items: ['GSAP', 'Framer Motion', 'Three.js / React Three Fiber', 'UI / UX'] },
    { name: 'Tools & workflow', note: 'What keeps the work honest.', items: ['Git & GitHub', 'Vitest', 'Playwright', 'Figma', 'Canva'] },
  ],
};

export type Job = {
  id: string;
  role: string;
  org: string;
  /** e.g. "Full-time", "Apprenticeship". */
  kind: string;
  place: string;
  /** "YYYY-MM". The end is left out while the job is current. */
  start: string;
  end?: string;
  summary: string;
  points: string[];
  /** Client projects inside the role. */
  projects?: { name: string; when: string; what: string }[];
  /** Something that happened during the role (e.g. a certification). */
  milestone?: { when: string; what: string };
  skills: string[];
};

/**
 * Employment history, oldest first. Roles, dates and places follow LinkedIn;
 * the details follow LinkedIn and the CV. Durations are worked out from the dates at build time.
 */
export const history = {
  lead: 'Each line lasts as long as the thing itself did. Pick one to read about it; the jobs are written out in full below.',
  jobsTitle: 'The jobs, in full',
  open: 'Details',
  present: 'present',
  now: 'Now',
  projectsLabel: 'Client projects',
  skillsLabel: 'Tools',
  jobs: [
    {
      id: 'aats',
      role: 'Maintenance Engineer',
      org: 'Advanced Air Traffic Systems (M) Sdn. Bhd.',
      kind: 'Apprenticeship',
      place: 'Kota Kinabalu, Sabah · On-site',
      start: '2019-10',
      end: '2019-10',
      summary: 'A Network Attached Storage (NAS) system, built from the ground up.',
      points: [
        'Built a Network Attached Storage (NAS) system from the ground up.',
        'Practical experience in hardware assembly, network configuration, and bringing individual components together into one working system.',
      ],
      skills: ['Hardware assembly', 'Networking'],
    },
    {
      id: 'commit-consultant',
      role: 'Junior Consultant',
      org: 'COMM-iT Group',
      kind: 'Full-time',
      place: 'Petaling Jaya, Selangor · On-site',
      start: '2022-02',
      end: '2023-02',
      summary: 'Led the redesign of the company website, with X++ alongside.',
      points: [
        'Led the redesign of the company website using WordPress, reshaping its visual identity through more cohesive branding, thoughtful presentation and a refreshed digital experience.',
      ],
      skills: ['X++', 'WordPress'],
    },
    {
      id: 'commit-developer',
      role: 'Software Developer',
      org: 'COMM-iT Group',
      kind: 'Full-time',
      place: 'Petaling Jaya, Selangor · On-site',
      start: '2023-02',
      end: '2026-04',
      summary: 'Custom X++ for Dynamics 365 Finance & Operations implementations, and AL for Business Central.',
      points: [
        'Developed custom X++ solutions to extend Dynamics 365 Finance & Operations.',
        'Designed and customised SSRS reports, forms and data entities.',
        'Configured and maintained security roles.',
        'Worked with analysts to turn requirements into technical solutions.',
      ],
      projects: [
        {
          name: 'Goldbell Group (Singapore)',
          when: '2023 – 2024',
          what: 'Migrated AX 2012 legacy code into D365 F&O, replaced overlayering with extensions, built custom inventory and financial reconciliation modules, and developed operational and financial SSRS reports.',
        },
        {
          name: 'Goldbell Group (Malaysia)',
          when: 'From 2024',
          what: 'Adapted the Singapore implementation for Malaysia: localised compliance features, SSRS reports and e-invoices for local regulations.',
        },
        {
          name: 'JG Containers (M) Sdn. Bhd.',
          when: 'Business Central',
          what: 'Completed Business Central technical development training, then delivered custom reports and enhanced layouts to client-specific requirements.',
        },
      ],
      milestone: { when: 'June 2023', what: 'Microsoft Certified: Dynamics 365 Finance and Operations Apps Developer Associate' },
      skills: ['X++', 'AL', 'SSRS', 'Data entities', 'Security roles', 'SQL Server'],
    },
    {
      id: 'logisteed',
      role: 'D365 F&O Associate Developer',
      org: 'LOGISTEED Solutions Asia-Pacific Sdn. Bhd.',
      kind: 'Full-time',
      place: 'Bandar Baru Bangi, Selangor · Hybrid',
      start: '2026-02',
      summary: 'X++ and SQL Server Reporting Services on Dynamics 365 Finance & Operations.',
      points: ['X++ development and SQL Server Reporting Services (SSRS) on Dynamics 365 Finance & Operations.'],
      skills: ['X++', 'SSRS'],
    },
  ] satisfies Job[],
};

export type Movement = {
  slug: string;
  title: string;
  /** Shown as written, e.g. "2022 – present". */
  when: string;
  /** Machine-readable start (for <time datetime>), when known. */
  date?: string;
  /**
   * Where the line sits on the chart, as [start, end] in "YYYY-MM". No end: still going.
   * `loose` marks a span whose exact dates aren't on the record, so it is drawn dashed.
   */
  span: [string, string?];
  loose?: boolean;
  excerpt: string;
  body: string[];
};

/** The career, in the order it happened. Each becomes /movements/<slug>/. Facts come from the CV and LinkedIn. */
export const movements = {
  back: 'Back to the history',
  previous: 'Previous',
  next: 'Next',
  entries: [
    {
      slug: 'the-engineering-years',
      span: ['2016-01', '2020-12'],
      loose: true,
      title: 'The engineering years',
      when: '2016 – 2020',
      date: '2016',
      excerpt: 'Electronic Engineering at UMS, and a robot that listened for screams.',
      body: [
        'Bachelor of Electronic Engineering (Computer) with Honours, Universiti Malaysia Sabah, 2016 to 2020.',
        'My research project was an IoT-based home surveillance robotic vehicle with cry and scream detection: a small machine that roams the house and listens for the sounds nobody wants to hear.',
      ],
    },
    {
      slug: 'the-apprenticeship',
      span: ['2019-10', '2019-10'],
      title: 'The apprenticeship',
      when: 'October 2019',
      date: '2019-10',
      excerpt: 'Maintenance engineer for a month, and a storage server built from loose parts.',
      body: [
        'Maintenance Engineer (apprenticeship) at Advanced Air Traffic Systems (M) Sdn. Bhd., Kota Kinabalu, October 2019.',
        'I built a Network Attached Storage (NAS) system from the ground up, and learned hardware assembly, network configuration, and what it takes to bring separate components together into one working machine.',
      ],
    },
    {
      slug: 'the-junior-consultant',
      span: ['2022-02', '2023-02'],
      title: 'The junior consultant',
      when: 'Feb 2022 – Feb 2023',
      date: '2022-02',
      excerpt: 'COMM-iT Group: first X++, and a company website rebuilt from the ground up.',
      body: [
        'Junior Consultant at COMM-iT Group, Petaling Jaya, February 2022 to February 2023.',
        'Alongside my first X++ work, I led the redesign of the company website in WordPress, reshaping its visual identity with more cohesive branding, more thoughtful presentation and a refreshed digital experience.',
      ],
    },
    {
      slug: 'the-developer',
      span: ['2023-02', '2026-04'],
      title: 'The developer',
      when: 'Feb 2023 – Apr 2026',
      date: '2023-02',
      excerpt: 'Software Developer at COMM-iT Group. X++ by day, for three years.',
      body: [
        'Software Developer at COMM-iT Group, February 2023 to April 2026.',
        'I developed custom X++ solutions for Dynamics 365 Finance & Operations implementations; designed and customised SSRS reports, forms and data entities; configured and maintained security roles; and worked with analysts to turn requirements into technical solutions. And AL, for Business Central.',
      ],
    },
    {
      slug: 'the-certificate',
      span: ['2023-06', '2023-06'],
      title: 'The certificate',
      when: 'June 2023',
      date: '2023-06',
      excerpt: 'Microsoft Certified: Dynamics 365 Finance and Operations Apps Developer Associate.',
      body: ['Microsoft Certified: Dynamics 365 Finance and Operations Apps Developer Associate, June 2023.'],
    },
    {
      slug: 'the-migration',
      span: ['2023-02', '2024-12'],
      loose: true,
      title: 'The migration',
      when: '2023 – 2024',
      date: '2023',
      excerpt: 'Goldbell Group, Singapore: old AX 2012 code brought into D365, without overlayering.',
      body: [
        'Dynamics 365 Finance & Operations migration and implementation for Goldbell Group (Singapore), 2023 to 2024, at COMM-iT.',
        'I migrated AX 2012 legacy code into D365 F&O and optimised its performance, replaced overlayering with extensions so it stays maintainable, built custom modules for inventory management and financial reconciliation, and developed operational and financial SSRS reports.',
      ],
    },
    {
      slug: 'the-expansion',
      span: ['2024-01', '2026-04'],
      loose: true,
      title: 'The expansion',
      when: 'From 2024',
      date: '2024',
      excerpt: 'Goldbell Group, Malaysia: the Singapore build, taught local rules.',
      body: [
        'Dynamics 365 Finance & Operations regional expansion for Goldbell Group (Malaysia), from 2024, at COMM-iT.',
        'I adapted the Singapore implementation for Malaysia, adding localised compliance features, and customised SSRS reports and e-invoices for local regulations.',
      ],
    },
    {
      slug: 'business-central',
      span: ['2023-02', '2026-04'],
      loose: true,
      title: 'Business Central',
      when: 'At COMM-iT',
      excerpt: 'JG Containers: a new system, new training, custom reports.',
      body: [
        'Dynamics 365 Business Central implementation for JG Containers (M) Sdn. Bhd., at COMM-iT.',
        'I completed Business Central technical development training, delivered custom reports and enhanced report layouts to client-specific requirements, keeping every deliverable aligned with how the business actually works.',
      ],
    },
    {
      slug: 'the-next-door',
      span: ['2026-02'],
      title: 'The next door',
      when: 'Feb 2026 – present',
      date: '2026-02',
      excerpt: 'D365 F&O Associate Developer at LOGISTEED. X++ and SSRS, same craft, new floor.',
      body: [
        'D365 F&O Associate Developer at LOGISTEED Solutions Asia-Pacific Sdn. Bhd., Bandar Baru Bangi, since February 2026 (hybrid).',
        'X++ and SQL Server Reporting Services: the same craft, a new house.',
      ],
    },
  ] satisfies Movement[],
};

export type ContactLink = { label: string; icon: 'mail' | 'linkedin' | 'github' | 'instagram'; href: string; detail: string };

export const letter = {
  intro: 'Write to me. The ink will run and the paper won’t last, but the words will reach me.',
  fields: {
    name: { label: 'Your name', error: 'I need something to call you.' },
    email: { label: 'Your email', error: 'That address won’t reach you. Check it?' },
    message: { label: 'Your letter', error: 'The page is blank. Write something, even a line.' },
    honeypot: 'Leave this empty',
  },
  submit: 'Send the letter',
  /** Shown under the button when the form falls back to the visitor's mail app. */
  submitMailtoNote: 'Opens your mail app with the letter ready.',
  sending: 'Sending…',
  success: 'It arrived. I’ll write back.',
  successMailto: 'Your mail app should be open with the letter ready. Press send there and it will reach me.',
  error: (email: string) => `The letter didn’t go through. Try again, or email me directly at ${email}.`,
  linksTitle: 'Or find me here',
  /** The personal contact list. */
  links: [
    { label: 'Email', icon: 'mail', href: 'mailto:shirubawing@gmail.com', detail: 'shirubawing@gmail.com' },
    { label: 'GitHub', icon: 'github', href: 'https://github.com/frostmoon-dev', detail: 'Code, experiments, unfinished things' },
    { label: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/fatihahmuhd/', detail: 'The professional record' },
    { label: 'Instagram', icon: 'instagram', href: 'https://www.instagram.com/teha.muhd/', detail: '@teha.muhd' },
  ] as ContactLink[],
};

/** The work page's contact chapter: the same form, professional addresses only. */
export const workContact = {
  intro: 'For roles, projects or questions about the résumé. Replies come from the address on it.',
  links: [
    { label: 'Email', icon: 'mail', href: `mailto:${work.email}`, detail: work.email },
    { label: 'LinkedIn', icon: 'linkedin', href: work.linkedin, detail: 'in/fatihahmuhd' },
  ] as ContactLink[],
};

export const footer = {
  line: 'It’s quiet down here',
  privacy: 'No cookies, no trackers, no analytics. Nothing leaves your device unless you send me a letter.',
  copyright: (year: number, name: string) => `© ${year} ${name}. Text and artwork all rights reserved.`,
  /** Personal page only. */
  after: 'Built after the feeling of “Philharmonics” by Agnes Obel. The water you hear is made in your browser; none of her music is used here.',
  fonts: 'Set in IM Fell Double Pica, digitally reproduced by Igino Marini, and Schibsted Grotesk by Bakken & Bæck and Henrik Kongsvoll (both SIL OFL).',
  top: 'Swim back up',
  topWork: 'Back to the top',
};

export const notFound = {
  title: 'Nothing down here',
  body: 'There is no page at this address. It may have moved, or the link may be missing a letter.',
  back: 'Go back to the surface',
};
