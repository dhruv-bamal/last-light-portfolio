/**
 * One or two sentences per node, shown first in the side panel and the terminal.
 * Where a skill was used in something shown here, the text says how; otherwise it only says what the thing is.
 */
export const descriptions: Readonly<Record<string, string>> = {
  // Suns and the university
  'url-shortener': 'A REST API that turns long links into short ones and lets each user manage only their own.',
  'blinkit-sales-analysis': 'An end-to-end analysis of 8,523 grocery sales records, from cleaning raw data to answering business questions in SQL and Python.',
  hackathons: 'Building something new under a tight deadline, with a team, and presenting it live.',
  'open-source': 'Work I have shared with the open-source community, starting with a personal Android TV experiment that added Spotify controls and local weather for my Xiaomi MIBOX4.',
  'srm-university': 'My B.Tech in Computer Science and Engineering, with core subjects including OOPS, DBMS, OS and CN.',

  // Programming languages
  python: 'A general-purpose language, widely used for data. I used it to clean and explore the Blinkit sales dataset.',
  sql: 'The language of relational databases. It stores and protects links in the URL Shortener and answers the business questions in the Blinkit analysis.',
  typescript: 'JavaScript with types that catch mistakes before the code runs. The whole URL Shortener API is written in it.',
  javascript: 'The language of the web, in the browser and on the server through Node.js.',
  cpp: 'A fast, compiled language with direct control over memory, common in systems work and problem solving.',
  java: 'An object-oriented language that runs on the Java Virtual Machine.',
  c: 'A small, low-level language close to how the computer itself works.',

  // Python and analytics
  pandas: 'Python’s library for working with tables. I used it to clean, group and summarise the Blinkit sales data.',
  numpy: 'Fast numerical arrays for Python. It supported the exploratory analysis of the Blinkit data.',
  'data-cleaning': 'Making raw data consistent enough to trust. In the Blinkit data, five spellings of fat content became two.',
  'exploratory-data-analysis': 'Looking at distributions, correlations and groups before drawing conclusions, as I did with the Blinkit sales data.',
  'missing-value-imputation': 'Filling gaps with sensible estimates. I filled 1,463 missing item weights with the median of each item type.',
  'sql-aggregation': 'Summing, counting and averaging by group. It showed which outlets, locations and products sell the most.',
  matplotlib: 'Python’s charting library. I used it at a basic level to chart Blinkit sales by outlet, location and product.',
  tableau: 'A tool for interactive dashboards. I used it at a basic level in the Deloitte virtual job simulation.',

  // Backend
  nodejs: 'Runs JavaScript outside the browser. It is the runtime behind the URL Shortener API.',
  expressjs: 'A minimal web framework for Node.js. It handles the routes and middleware of the URL Shortener API.',
  'rest-apis': 'A common way to expose data over HTTP using resources and standard methods. The URL Shortener follows it for creating, reading, updating and deleting links.',
  jwt: 'Signed tokens that prove who is making a request. In the URL Shortener, middleware checks the token before any private route runs.',
  bcrypt: 'A deliberately slow way to hash passwords. The URL Shortener stores only the hash, never the password.',
  'api-testing': 'Checking that every endpoint behaves, including when it should refuse. I tested invalid tokens and access to another user’s links.',

  // Databases
  postgresql: 'An open-source relational database. It stores users and links in the URL Shortener and the cleaned sales records in the Blinkit analysis.',
  mysql: 'A widely used open-source relational database.',
  supabase: 'A platform that hosts PostgreSQL. The URL Shortener’s database runs on it.',
  'relational-schema-design': 'Deciding how tables relate and which rules the database enforces. In the URL Shortener, one user owns many links through a foreign key.',
  joins: 'Combining rows from related tables in a single SQL query.',
  'parameterized-queries': 'Sending values separately from the SQL text, so input is never run as code. Every query in the URL Shortener works this way.',

  // Frontend
  html: 'The structure and meaning of a web page.',
  css: 'The layout, colour and motion of a web page.',
  react: 'A library for building interfaces from components. I know it at a basic level.',
  nextjs: 'A React framework with routing and server rendering. I know it at a basic level.',

  // Tools
  git: 'Tracks every change to a codebase. I used it to publish and submit my CleanYourTV contribution.',
  'github-tool': 'Where code is hosted, discussed and reviewed. My CleanYourTV contribution went through a discussion and a merged pull request here.',
  'thunder-client': 'An API client inside VS Code. I used it to test the full URL Shortener flow by hand.',
  docker: 'Packages an app with everything it needs to run. I know the fundamentals.',
  vercel: 'A platform for deploying websites and frontend apps.',
  render: 'A platform for hosting web services and databases.',

  // AI and other exposure
  nlp: 'Teaching computers to work with human language.',
  'prompt-engineering': 'Writing instructions that get reliable results from AI models. It was central to the hackathon I won.',
  'generative-ai': 'Models that create text, images or code. I know the fundamentals, and put them to use in the hackathon.',
  rag: 'Letting a language model look up relevant documents before it answers. I know the concepts.',
  'ai-agents': 'AI tools that carry out multi-step tasks. My Android TV prototype was built with AI-assisted development.',
  'android-tv': 'Android for televisions. I customised the Home and idle-clock screens of a Xiaomi MIBOX4.',

  // Working practices
  'rapid-prototyping': 'Getting from an idea to something that works, quickly. The hackathon left only a short time to do it.',
  'problem-solving': 'Breaking a problem down together and iterating towards an answer, under the hackathon’s deadline.',
  teamwork: 'Splitting work and staying aligned. We won the hackathon as a team of two.',
  presenting: 'Explaining an idea clearly under pressure. We presented live to the judges in the hackathon final.',
  documentation: 'Writing down how something works so others can use it. My contribution included build instructions and permission disclosures.',
  'device-testing': 'Trying software on the hardware it is meant for. I tested on a real Xiaomi MIBOX4 and shared the screenshots.',
}
