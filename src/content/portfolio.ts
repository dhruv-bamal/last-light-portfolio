import type { ContentLink, Entity, Relation } from './types'

const github: ContentLink = { label: 'github.com/dhruv-bamal', href: 'https://github.com/dhruv-bamal' }
const linkedin: ContentLink = { label: 'linkedin.com/in/dhruv-bamal', href: 'https://linkedin.com/in/dhruv-bamal' }
const leetcode: ContentLink = { label: 'leetcode.com/_dhruvbamal', href: 'https://leetcode.com/_dhruvbamal/' }

export const profile = {
  name: 'Dhruv Bamal',
  headline: 'Computer Science and Engineering | Software Development | Data Analytics',
  tagline: 'CS student, class of 2027, targeting Forward Deployed and Applied AI roles',
  location: 'Ghaziabad, Uttar Pradesh, India',
  /** A goal, not a claim of experience. Keep this wording. */
  target: 'Targeting roles in Forward Deployed Engineering and Applied AI Engineering.',
  email: { label: 'bamaldhruv1105@gmail.com', href: 'mailto:bamaldhruv1105@gmail.com' } as ContentLink,
  links: [github, linkedin, leetcode],
}

const skillGroups: Record<string, [id: string, label: string][]> = {
  'Programming Languages': [
    ['python', 'Python'], ['sql', 'SQL'], ['typescript', 'TypeScript'], ['javascript', 'JavaScript'],
    ['cpp', 'C++'], ['java', 'Java'], ['c', 'C'],
  ],
  'Python and Analytics': [
    ['pandas', 'Pandas'], ['numpy', 'NumPy'], ['data-cleaning', 'data cleaning'],
    ['exploratory-data-analysis', 'exploratory data analysis'],
    ['missing-value-imputation', 'missing-value imputation'], ['sql-aggregation', 'SQL aggregation'],
    ['matplotlib', 'Matplotlib (basic)'], ['tableau', 'Tableau (basic)'],
  ],
  'Backend Engineering': [
    ['nodejs', 'Node.js'], ['expressjs', 'Express.js'], ['rest-apis', 'REST APIs'],
    ['jwt', 'JWT authentication and authorization'], ['bcrypt', 'bcrypt'], ['api-testing', 'API testing'],
  ],
  'Databases and Data Services': [
    ['postgresql', 'PostgreSQL'], ['mysql', 'MySQL'], ['supabase', 'Supabase'],
    ['relational-schema-design', 'relational schema design'], ['joins', 'joins'],
    ['parameterized-queries', 'parameterized queries'],
  ],
  'Frontend Development': [
    ['html', 'HTML'], ['css', 'CSS'], ['react', 'React (basic)'], ['nextjs', 'Next.js (basic)'],
  ],
  'Tools and Deployment': [
    ['git', 'Git'], ['github-tool', 'GitHub'], ['thunder-client', 'Thunder Client'],
    ['docker', 'Docker (fundamentals)'], ['vercel', 'Vercel'], ['render', 'Render'],
  ],
  'Additional Exposure': [
    ['nlp', 'Natural Language Processing'], ['prompt-engineering', 'prompt engineering'],
    ['generative-ai', 'Generative AI fundamentals'], ['rag', 'Retrieval-Augmented Generation concepts'],
    ['ai-agents', 'AI agents'], ['android-tv', 'Android TV'],
  ],
  'Working Practices': [
    ['rapid-prototyping', 'rapid prototyping'], ['problem-solving', 'problem solving'], ['teamwork', 'teamwork'],
    ['presenting', 'live presentation'], ['documentation', 'technical documentation'], ['device-testing', 'real-device testing'],
  ],
}

/** Shorter graph labels where the résumé wording is long; the panel always shows the full wording. */
const shortLabels: Record<string, string> = { jwt: 'JWT', rag: 'RAG concepts', nlp: 'NLP' }

/** On the résumé, but kept off the graph. */
const offGraph = new Set(['java', 'c'])

const skills: Entity[] = Object.entries(skillGroups).flatMap(([group, items]) =>
  items.map(([id, title]): Entity => ({
    id, kind: 'skill', label: shortLabels[id] ?? title, title, group, bullets: [], links: [], ...(offGraph.has(id) && { offGraph: true }),
  })),
)

export const entities: Entity[] = [
  {
    id: 'dhruv-bamal', kind: 'identity', label: profile.name, title: profile.name,
    subtitle: profile.headline, bullets: [], links: [profile.email, ...profile.links],
  },
  {
    id: 'url-shortener', kind: 'project', label: 'URL Shortener API', title: 'URL Shortener API',
    subtitle: 'TypeScript | Node.js | Express.js | PostgreSQL | Supabase | JWT | bcrypt',
    bullets: [
      'Engineered a RESTful URL-shortening service with short-code redirects and CRUD endpoints for managing links.',
      'Implemented JWT-based authentication and bcrypt password hashing, with authorization middleware restricting each user to their own URLs.',
      'Architected the PostgreSQL schema with UUID primary keys, foreign-key relationships, unique constraints and timestamps.',
      'Used parameterized SQL queries to mitigate SQL injection risks; exercised API requests and authentication flows using Thunder Client.',
    ],
    links: [{ label: 'GitHub Repository', href: 'https://github.com/dhruv-bamal/url-shortener' }],
  },
  {
    id: 'blinkit-sales-analysis', kind: 'project', label: 'Blinkit Sales Analysis', title: 'Blinkit Grocery Sales Analysis',
    subtitle: 'Python | Pandas | NumPy | SQL | PostgreSQL',
    bullets: [
      'Analyzed 8,523 grocery sales records in Python and PostgreSQL to compare revenue across outlet types, locations and product categories.',
      'Standardized inconsistent item fat-content labels into two categories and imputed 1,463 missing item-weight values using item-type median weights.',
      'Wrote SQL queries for grouped sales analysis and identified that Supermarket Type1 generated 65.54% of total sales.',
      'Found that Tier 3 locations produced the highest overall sales among the location tiers represented in the dataset.',
    ],
    links: [{ label: 'GitHub Repository', href: 'https://github.com/dhruv-bamal/blinkit-data-analysis' }],
  },
  {
    id: 'open-source', kind: 'opensource', label: 'Open Source Contributions', title: 'Open Source Contributions', bullets: [], links: [],
    entries: [
      {
        title: 'CleanYourTV', subtitle: 'Maintainer-approved showcase contribution | Merged GitHub PR #4228', date: 'November 2026',
        bullets: [
          'Contributed an AI-assisted Android TV project to the upstream repository’s official SHOWCASE.md, receiving attribution as dhruv-bamal through merged PR #4228.',
          'Collaborated with the maintainer through GitHub Discussions, aligning the submission with the project’s contribution requirements.',
          'Published source code, build instructions, permission disclosures and real-device screenshots; documented testing on a Xiaomi MIBOX4 running Android TV 9.',
        ],
        links: [{ label: 'Merged PR #4228', href: 'https://github.com/Gathin23/cleanyourtv/pull/4228' }],
      },
    ],
  },
  {
    id: 'deloitte-simulation', kind: 'experience', label: 'Deloitte Job Simulation',
    title: 'Deloitte Australia – Data Analytics Job Simulation',
    subtitle: 'Forage; self-paced virtual experience (not employment)', date: 'October 2026',
    bullets: [
      'Completed simulated data analytics and forensic technology tasks, examining operational data and business questions.',
      'Created a data dashboard to investigate machine telemetry and operational trends.',
      'Used Google Sheets to classify compensation equality scores and identify potential pay disparities.',
    ],
    links: [],
  },
  {
    id: 'hackathons', kind: 'achievement', label: 'Hackathons', title: 'Hackathons', bullets: [], links: [],
    entries: [
      {
        title: '1st Position – Prompt Rachna 2.0, TechStacy 2.0', subtitle: 'Unstop Headquarters, New Delhi',
        bullets: [
          'Won first place as part of a two-member team after progressing through a virtual qualifier to the on-site finals; competed in an event featuring 100+ participants.',
          'Demonstrated rapid prototyping, collaborative problem-solving, presentation and product delivery under a limited hackathon timeframe.',
        ],
        links: [],
      },
    ],
  },
  {
    id: 'srm-university', kind: 'education', label: 'SRM University',
    title: 'SRM Institute of Science and Technology, Delhi-NCR Campus',
    subtitle: 'Bachelor of Technology, Computer Science and Engineering (Core)', date: '2023–2027 (Expected)',
    bullets: [
      'CGPA: 7.35/10',
      'Relevant Coursework: Data Structures and Algorithms, Object-Oriented Programming, Database Management Systems, Operating Systems, Computer Networks, Software Engineering.',
      'Volunteering: Discipline Committee volunteer in multiple college events.',
    ],
    links: [],
  },
  { id: 'github', kind: 'profile', label: 'GitHub Profile', title: 'GitHub Profile', bullets: [], links: [github] },
  { id: 'linkedin', kind: 'profile', label: 'LinkedIn Profile', title: 'LinkedIn Profile', bullets: [], links: [linkedin] },
  {
    id: 'leetcode', kind: 'profile', label: 'LeetCode Profile', title: 'LeetCode Profile',
    bullets: ['Solved 250+ coding problems; achieved a 1661 contest rating.'], links: [leetcode],
  },
  ...skills,
]

const uses = (source: string, pairs: [target: string, evidence: string][], type = 'uses'): Relation[] =>
  pairs.map(([target, evidence]) => ({ source, target, type, evidence }))

const urlStack = 'TypeScript | Node.js | Express.js | PostgreSQL | Supabase | JWT | bcrypt'
const blinkitStack = 'Python | Pandas | NumPy | SQL | PostgreSQL'

export const relations: Relation[] = [
  { source: 'dhruv-bamal', target: 'url-shortener', type: 'built', evidence: 'Technical Projects' },
  { source: 'dhruv-bamal', target: 'blinkit-sales-analysis', type: 'built', evidence: 'Technical Projects' },
  { source: 'dhruv-bamal', target: 'open-source', type: 'contributed to', evidence: 'Open-Source Contributions' },
  { source: 'dhruv-bamal', target: 'deloitte-simulation', type: 'completed', evidence: 'self-paced virtual experience (not employment)' },
  { source: 'dhruv-bamal', target: 'hackathons', type: 'won', evidence: 'Won first place as part of a two-member team' },
  { source: 'dhruv-bamal', target: 'srm-university', type: 'studies at', evidence: 'Bachelor of Technology, Computer Science and Engineering (Core)' },
  { source: 'dhruv-bamal', target: 'github', type: 'profile', evidence: 'GitHub | LinkedIn | LeetCode' },
  { source: 'dhruv-bamal', target: 'linkedin', type: 'profile', evidence: 'GitHub | LinkedIn | LeetCode' },
  { source: 'dhruv-bamal', target: 'leetcode', type: 'profile', evidence: 'GitHub | LinkedIn | LeetCode' },
  ...uses('url-shortener', [
    ['typescript', urlStack], ['nodejs', urlStack], ['expressjs', urlStack], ['postgresql', urlStack],
    ['supabase', urlStack], ['jwt', urlStack], ['bcrypt', urlStack],
    ['rest-apis', 'Engineered a RESTful URL-shortening service'],
    ['relational-schema-design', 'Architected the PostgreSQL schema'],
    ['parameterized-queries', 'Used parameterized SQL queries'],
    ['sql', 'Used parameterized SQL queries'],
    ['thunder-client', 'using Thunder Client'],
    ['api-testing', 'exercised API requests and authentication flows using Thunder Client'],
  ]),
  ...uses('blinkit-sales-analysis', [
    ['python', blinkitStack], ['pandas', blinkitStack], ['numpy', blinkitStack], ['sql', blinkitStack], ['postgresql', blinkitStack],
    ['data-cleaning', 'Standardized inconsistent item fat-content labels'],
    ['missing-value-imputation', 'imputed 1,463 missing item-weight values'],
    ['sql-aggregation', 'Wrote SQL queries for grouped sales analysis'],
    ['exploratory-data-analysis', 'Exploratory data analysis with Python'],
    ['matplotlib', 'Matplotlib was used to create the visualizations'],
  ]),
  ...uses('hackathons', [
    ['prompt-engineering', 'Hackathon: prompt engineering and generative AI'], ['generative-ai', 'Hackathon: prompt engineering and generative AI'],
    ['rapid-prototyping', 'Demonstrated rapid prototyping'], ['problem-solving', 'collaborative problem-solving'],
    ['teamwork', 'as part of a two-member team'], ['presenting', 'presentation and product delivery'],
  ], 'used'),
  ...uses('open-source', [
    ['ai-agents', 'Open source: AI-assisted development'], ['git', 'Open source: AI-assisted development, Git and GitHub'],
    ['android-tv', 'AI-assisted Android TV project'],
    ['documentation', 'Published source code, build instructions, permission disclosures'], ['device-testing', 'documented testing on a Xiaomi MIBOX4'],
  ], 'used'),
  ...uses('deloitte-simulation', [['tableau', 'created a data dashboard using Tableau']]),
  { source: 'open-source', target: 'github-tool', type: 'contributed through', evidence: 'Merged GitHub PR #4228' },
]

/** An entity's own links, then those of its entries. */
export const linksOf = (e: Entity): ContentLink[] => [...e.links, ...(e.entries ?? []).flatMap((x) => x.links)]
