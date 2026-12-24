import type { CaseStudy } from './types'

/** Longer stories behind the projects, in the order `case` lists them. Facts come from the résumé and tests/fixtures/notes.txt. */
export const caseStudies: readonly CaseStudy[] = [
  {
    id: 'url-shortener',
    sections: [
      { title: 'Problem', text: 'Turn long links into short ones, while making sure each user can only see and change their own.' },
      { title: 'How a request travels', flow: ['Client', 'Express routes', 'JWT check', 'Controller', 'Parameterized SQL', 'PostgreSQL'] },
      {
        title: 'Decisions',
        items: [
          { lead: 'Ownership is checked in the query.', text: 'Every lookup uses “WHERE id = $1 AND user_id = $2”, so knowing another link’s ID is not enough to open it.' },
          { lead: 'Raw SQL instead of an ORM.', text: 'For a small MVP, pg kept queries, constraints and pooling visible. A larger app might justify an ORM.' },
          { lead: 'PostgreSQL.', text: 'One user owns many URLs, and a foreign key enforces that.' },
          { lead: 'Short codes never change.', text: 'Editing the destination keeps the shared link the same.' },
        ],
      },
      { title: 'Tested', text: 'The full flow by hand in Thunder Client, including missing or invalid tokens and access to another user’s URL.' },
      { title: 'Not built yet', text: 'URL validation, rate limiting, automated tests and caching.' },
    ],
  },
  {
    id: 'blinkit-sales-analysis',
    sections: [
      { title: 'Question', text: 'Which outlets, locations and products bring in the most sales?' },
      { title: 'Pipeline', flow: ['Raw data', 'Cleaning', 'PostgreSQL', 'SQL analysis', 'Python EDA', 'Matplotlib charts'] },
      {
        title: 'Decisions',
        items: [
          { lead: '1,463 missing weights', text: 'were filled with the median of each item type, because weights vary between product categories.' },
          { lead: 'Five spellings of fat content', text: 'became two: Low Fat and Regular.' },
        ],
      },
      {
        title: 'Findings',
        items: [
          { lead: 'Supermarket Type1', text: 'made 787.55K, or 65.54% of total sales.' },
          { lead: 'Tier 3 locations', text: 'made 472.13K, the most of any tier.' },
          { lead: 'Fruits and Vegetables', text: 'led the categories with 178.12K, just ahead of Snack Foods with 175.43K.' },
          { lead: 'Overall,', text: '8,523 records add up to about 1.20M in sales, 140.99 per record on average.' },
        ],
      },
      { title: 'Limits', text: 'A static dataset with no transaction dates, profit or customer details. The findings describe the data; they do not prove causes.' },
    ],
  },
]

export const caseStudyById: ReadonlyMap<string, CaseStudy> = new Map(caseStudies.map((c) => [c.id, c]))
