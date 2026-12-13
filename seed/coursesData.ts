import { DEFAULT_COURSE_VIDEO_ID, DEFAULT_COURSE_VIDEO_URL } from '../server/utils/youtube.ts';

export interface SeedTopic {
  topicId: string;
  title: string;
  duration: string;
  summary: string;
  studyNotes: Array<{ title: string; content: string }>;
  keyConcepts: Array<{ title: string; content: string }>;
  practicalExample: { label: string; content: string };
}

export interface SeedModule {
  moduleId: string;
  title: string;
  description: string;
  topics: SeedTopic[];
}

export interface SeedQuizQuestion {
  questionId: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface SeedCourseInput {
  id: string;
  title: string;
  description: string;
  category: 'Technical' | 'Non-Technical';
  track: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  priceInr: number;
  instructorName: string;
  instructorRole: string;
  videoUrl: string;
  videoId: string;
  modules: SeedModule[];
  quiz: SeedQuizQuestion[];
}

export const LEARNSPHERE_SEED_COURSES: SeedCourseInput[] = [
  {
    id: 'mern-stack-development',
    title: 'MERN Stack Development',
    description:
      'Build scalable full-stack web applications using MongoDB, Express.js, React, and Node.js with REST APIs, JWT security, and cloud deployment.',
    category: 'Technical',
    track: 'Coding Classes',
    level: 'Intermediate',
    duration: '16 Weeks',
    priceInr: 18500,
    instructorName: 'MADHU',
    instructorRole: 'Lead Full-Stack Architect',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'mern-m1',
        title: 'REST Architecture & Express APIs',
        description: 'Designing structured backend services, middleware pipelines, and Mongoose ODM schemas.',
        topics: [
          {
            topicId: 'mern-m1-t1',
            title: 'Express Middleware & Routing Patterns',
            duration: '45 mins',
            summary: 'Understand how Express middleware chains process requests, validate inputs, and isolate error handling.',
            studyNotes: [
              { title: 'Middleware Execution Order', content: 'Middleware functions execute sequentially in registration order unless a response is sent or next(err) is invoked.' },
              { title: 'Router Modularity', content: 'Split domain endpoints into dedicated Router modules to keep server bootstrap files clean and maintainable.' },
            ],
            keyConcepts: [
              { title: 'Request Lifecycle', content: 'req -> middleware -> controller -> response' },
              { title: 'Central Error Handler', content: '4-argument (err, req, res, next) signature catches forwarded errors consistently.' },
            ],
            practicalExample: {
              label: 'Auth Guard Middleware',
              content: 'app.use("/api/admin", verifyJwt, requireAdminRole, adminRouter);',
            },
          },
          {
            topicId: 'mern-m1-t2',
            title: 'MongoDB Schema Design & Indexing',
            duration: '50 mins',
            summary: 'Model embedded vs referenced documents and add compound indexes for fast analytics queries.',
            studyNotes: [
              { title: 'Embedding vs Referencing', content: 'Embed tightly coupled subdocuments like course modules; reference high-cardinality entities like enrollments.' },
              { title: 'Lean Queries', content: 'Use .lean() on read-only endpoints to skip Mongoose hydration overhead.' },
            ],
            keyConcepts: [
              { title: 'Compound Indexes', content: 'Order equality fields before sort/range fields (ESR rule).' },
              { title: 'Sparse Unique Index', content: 'Permits optional unique slugs without colliding on undefined values.' },
            ],
            practicalExample: {
              label: 'Sparse Index Definition',
              content: 'courseSchema.index({ slug: 1 }, { unique: true, sparse: true });',
            },
          },
        ],
      },
      {
        moduleId: 'mern-m2',
        title: 'React State, Auth & Full-Stack Integration',
        description: 'Connect React single-page dashboards to secure Express APIs with JWT token lifecycles.',
        topics: [
          {
            topicId: 'mern-m2-t1',
            title: 'JWT Authentication & Protected Routes',
            duration: '55 mins',
            summary: 'Hash passwords with bcryptjs, sign short-lived JWT tokens, and guard client routes cleanly.',
            studyNotes: [
              { title: 'Password Salting', content: 'Never store plaintext passwords; hash with bcryptjs using cost factor 10–12.' },
              { title: 'Strict Role Claims', content: 'Embed explicit role claims in JWT payloads and enforce role checks per route group.' },
            ],
            keyConcepts: [
              { title: 'Stateless Verification', content: 'Verify signature and expiration before trusting claims.' },
              { title: 'Least Privilege', content: 'Keep admin, staff, and student tokens isolated.' },
            ],
            practicalExample: {
              label: 'Role Verification Check',
              content: 'if (decoded.role !== "admin") return res.status(403).json({ success: false });',
            },
          },
          {
            topicId: 'mern-m2-t2',
            title: 'React Fetch Wrappers & Error Boundaries',
            duration: '40 mins',
            summary: 'Centralize API error parsing, Authorization headers, and loading states across views.',
            studyNotes: [
              { title: 'Single API Helper', content: 'Wrap fetch() to parse consistent JSON error envelopes across all components.' },
            ],
            keyConcepts: [
              { title: 'Optimistic vs Pessimistic UI', content: 'Re-fetch authoritative server state after financial or enrollment mutations.' },
            ],
            practicalExample: {
              label: 'Typed Request Helper',
              content: 'const res = await apiRequest<{ success: boolean; data: Course[] }>("/api/courses");',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'mern-q1', question: 'What does calling next(err) inside an Express middleware do?', options: ['Restarts the Node process', 'Skips regular routes and invokes the error-handling middleware', 'Closes the MongoDB connection', 'Automatically sends HTTP 200'], correctIndex: 1, explanation: 'Passing an error argument to next() routes execution directly to Express 4-argument error handlers.' },
      { questionId: 'mern-q2', question: 'Why use .lean() on a Mongoose read query?', options: ['To enforce schema validators', 'To return plain JS objects without Mongoose document overhead', 'To encrypt fields at rest', 'To drop unused indexes'], correctIndex: 1, explanation: '.lean() skips Mongoose hydration and returns lightweight plain JavaScript objects.' },
      { questionId: 'mern-q3', question: 'Which index option allows multiple documents without a slug field while still enforcing uniqueness when set?', options: ['hashed: true', 'sparse: true', 'ttl: 3600', 'text: true'], correctIndex: 1, explanation: 'A sparse unique index ignores documents where the indexed field is missing/undefined.' },
      { questionId: 'mern-q4', question: 'Which library is best suited for hashing passwords before storing them in MongoDB?', options: ['jsonwebtoken', 'bcryptjs', 'cors', 'lucide-react'], correctIndex: 1, explanation: 'bcryptjs computes salted adaptive password hashes, whereas JWT is for signed tokens.' },
      { questionId: 'mern-q5', question: 'In the MERN stack, which component compiles JSX and manages browser DOM updates?', options: ['Express', 'MongoDB', 'React', 'Mongoose'], correctIndex: 2, explanation: 'React manages UI components and virtual DOM reconciliation on the client.' },
      { questionId: 'mern-q6', question: 'Where should sensitive secrets like JWT_SECRET and MONGODB_URI live?', options: ['Hardcoded inside src/App.tsx', 'In server-side environment variables', 'Inside localStorage', 'In public GET responses'], correctIndex: 1, explanation: 'Secrets must stay exclusively on the server via environment variables.' },
      { questionId: 'mern-q7', question: 'Which HTTP status code indicates an authenticated user lacks permission for a specific resource?', options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'], correctIndex: 2, explanation: '403 Forbidden denotes insufficient permissions even when credentials are present.' },
      { questionId: 'mern-q8', question: 'How many arguments does an Express error-handling middleware accept?', options: ['2', '3', '4', '5'], correctIndex: 2, explanation: 'Express identifies error handlers strictly by the 4-parameter signature (err, req, res, next).' },
      { questionId: 'mern-q9', question: 'What is the benefit of Mongoose select: false on passwordHash?', options: ['Password cannot be hashed', 'passwordHash is excluded from normal queries unless explicitly requested', 'Indexes cannot query the user', 'It disables CORS'], correctIndex: 1, explanation: 'select: false prevents accidental leakage of password hashes in API responses.' },
      { questionId: 'mern-q10', question: 'Which HTTP method is semantically intended for partial resource updates?', options: ['GET', 'PATCH', 'HEAD', 'OPTIONS'], correctIndex: 1, explanation: 'PATCH applies partial modifications to an existing resource.' },
    ],
  },
  {
    id: 'python-programming',
    title: 'Python Programming',
    description:
      'Master Python syntax, data structures, object-oriented programming, file handling, automation, and backend API foundations.',
    category: 'Technical',
    track: 'Coding Classes',
    level: 'Beginner',
    duration: '10 Weeks',
    priceInr: 12000,
    instructorName: 'PARVATHI',
    instructorRole: 'Senior Python & Data Instructor',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'py-m1',
        title: 'Python Core & Built-in Data Structures',
        description: 'Variables, control flow, lists, tuples, dictionaries, and comprehensions.',
        topics: [
          {
            topicId: 'py-m1-t1',
            title: 'Lists, Tuples, Sets & Dictionaries',
            duration: '40 mins',
            summary: 'Choose the right Python collection type based on mutability, uniqueness, and lookup speed.',
            studyNotes: [
              { title: 'Hashable Keys', content: 'Dictionary keys and set elements must be immutable/hashable types such as str, int, or tuple.' },
              { title: 'O(1) Average Lookup', content: 'Dictionaries and sets rely on hash tables for constant-time membership tests.' },
            ],
            keyConcepts: [
              { title: 'List vs Tuple', content: 'Lists are mutable sequences; tuples are immutable fixed collections.' },
              { title: 'Comprehensions', content: '[x * 2 for x in nums if x > 0] expresses transformations concisely.' },
            ],
            practicalExample: {
              label: 'Frequency Counter Dict',
              content: 'counts = {}\nfor word in words:\n    counts[word] = counts.get(word, 0) + 1',
            },
          },
          {
            topicId: 'py-m1-t2',
            title: 'Functions, Scope & Exception Handling',
            duration: '45 mins',
            summary: 'Write reusable functions with default arguments, *args/**kwargs, and defensive try/except blocks.',
            studyNotes: [
              { title: 'Avoid Mutable Defaults', content: 'Never use [] or {} as default function parameters; initialize inside the body using None.' },
            ],
            keyConcepts: [
              { title: 'Context Managers', content: 'with open(...) automatically closes file handles even on exceptions.' },
            ],
            practicalExample: {
              label: 'Safe File Reader',
              content: 'with open("notes.txt", "r", encoding="utf-8") as f:\n    data = f.read()',
            },
          },
        ],
      },
      {
        moduleId: 'py-m2',
        title: 'Object-Oriented Python & Virtual Environments',
        description: 'Classes, inheritance, dataclasses, pip dependency isolation, and unit testing.',
        topics: [
          {
            topicId: 'py-m2-t1',
            title: 'Classes, __init__, and Composition',
            duration: '50 mins',
            summary: 'Structure real-world domain entities using classes, methods, and clean encapsulation.',
            studyNotes: [
              { title: 'self Reference', content: 'Instance methods receive the bound instance as their first argument named self.' },
            ],
            keyConcepts: [
              { title: 'Dunder Methods', content: '__repr__ provides developer-friendly debugging representations.' },
            ],
            practicalExample: {
              label: 'Student Class',
              content: 'class Student:\n    def __init__(self, name: str):\n        self.name = name',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'py-q1', question: 'Which Python data structure is immutable after creation?', options: ['list', 'dict', 'tuple', 'set'], correctIndex: 2, explanation: 'Tuples are immutable sequences, whereas lists, dicts, and sets can be modified.' },
      { questionId: 'py-q2', question: 'What is the average time complexity of checking key in a Python dictionary?', options: ['O(n)', 'O(log n)', 'O(1)', 'O(n^2)'], correctIndex: 2, explanation: 'Python dicts use hash tables providing O(1) average-case lookup.' },
      { questionId: 'py-q3', question: 'Why should you avoid def add_item(items=[]): in Python?', options: ['SyntaxError at compile time', 'The default list is shared across every call to the function', 'Lists cannot be passed to functions', 'It creates a tuple instead'], correctIndex: 1, explanation: 'Default mutable objects are evaluated once at function definition time.' },
      { questionId: 'py-q4', question: 'What does the with statement guarantee when opening a file?', options: ['Faster disk writes', 'Automatic resource cleanup when exiting the block', 'Automatic JSON parsing', 'Encryption of file contents'], correctIndex: 1, explanation: 'Context managers ensure __exit__ runs to close the file even if errors occur.' },
      { questionId: 'py-q5', question: 'Which keyword handles raised exceptions without crashing the program?', options: ['catch', 'except', 'rescue', 'handle'], correctIndex: 1, explanation: 'Python uses try / except / finally blocks for exception handling.' },
      { questionId: 'py-q6', question: 'What does len({1, 2, 2, 3}) evaluate to?', options: ['4', '3', '2', 'TypeError'], correctIndex: 1, explanation: 'Sets deduplicate elements automatically, leaving {1, 2, 3}.' },
      { questionId: 'py-q7', question: 'What is the purpose of venv in Python projects?', options: ['Compile Python to C', 'Isolate project dependencies per workspace', 'Connect to MongoDB automatically', 'Minify CSS files'], correctIndex: 1, explanation: 'Virtual environments isolate package versions cleanly per project.' },
      { questionId: 'py-q8', question: 'Which operator performs integer floor division in Python 3?', options: ['/', '//', '%', '**'], correctIndex: 1, explanation: '// computes floor division while / always returns float.' },
      { questionId: 'py-q9', question: 'What does dict.get("missing", 0) return if "missing" is not in dict?', options: ['Raises KeyError', 'None', '0', 'False'], correctIndex: 2, explanation: 'dict.get(key, default) safely returns the supplied fallback value.' },
      { questionId: 'py-q10', question: 'In OOP, what is the conventional first parameter of an instance method?', options: ['this', 'self', 'cls', 'instance'], correctIndex: 1, explanation: 'Instance methods accept self as their first parameter.' },
    ],
  },
  {
    id: 'digital-marketing',
    title: 'Digital Marketing',
    description:
      'Learn SEO, search & social paid campaigns, conversion copywriting, funnel analytics, and ROI measurement for modern brands.',
    category: 'Non-Technical',
    track: 'Technology Training',
    level: 'Beginner',
    duration: '8 Weeks',
    priceInr: 9500,
    instructorName: 'RAM',
    instructorRole: 'Performance Growth Strategist',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'dm-m1',
        title: 'Search Engine Optimization (SEO) & Content Funnels',
        description: 'Keyword intent mapping, on-page structure, technical crawlability, and content authority.',
        topics: [
          {
            topicId: 'dm-m1-t1',
            title: 'Search Intent & Keyword Research',
            duration: '35 mins',
            summary: 'Classify informational, navigational, and transactional queries to prioritize high-converting pages.',
            studyNotes: [
              { title: 'Long-Tail Advantage', content: 'Specific multi-word queries face lower competition and higher buyer conversion.' },
            ],
            keyConcepts: [
              { title: 'Top-of-Funnel vs Bottom-of-Funnel', content: 'Match educational guides to awareness and comparison pages to buyers.' },
            ],
            practicalExample: {
              label: 'Intent Mapping',
              content: '"best react bootcamp fees chennai" -> High commercial intent landing page.',
            },
          },
          {
            topicId: 'dm-m1-t2',
            title: 'On-Page SEO & Core Web Vitals',
            duration: '40 mins',
            summary: 'Optimize semantic headings, title tags, meta descriptions, and page load responsiveness.',
            studyNotes: [
              { title: 'Single H1 Rule', content: 'Keep one clear H1 aligned with primary query intent and descriptive H2 subtopics.' },
            ],
            keyConcepts: [
              { title: 'CTR Optimization', content: 'Compelling meta descriptions lift organic click-through rate even from position 3.' },
            ],
            practicalExample: {
              label: 'Meta Tag Blueprint',
              content: '<title>Learn Python Online | 10-Week Live Bootcamp</title>',
            },
          },
        ],
      },
      {
        moduleId: 'dm-m2',
        title: 'Paid Ads, Attribution & Conversion Metrics',
        description: 'Measure CPC, CPA, ROAS, and run structured A/B experiments.',
        topics: [
          {
            topicId: 'dm-m2-t1',
            title: 'CAC, LTV & ROAS Benchmarks',
            duration: '45 mins',
            summary: 'Evaluate campaign profitability using customer acquisition cost and lifetime value ratios.',
            studyNotes: [
              { title: 'ROAS Formula', content: 'ROAS = Revenue attributed to ads / Ad spend.' },
            ],
            keyConcepts: [
              { title: 'UTM Tagging', content: 'Consistent utm_source, utm_medium, and utm_campaign tags ensure clean attribution.' },
            ],
            practicalExample: {
              label: 'Campaign ROI Check',
              content: 'Ad spend ₹10,000 generating ₹45,000 sales yields 4.5x ROAS.',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'dm-q1', question: 'Which keyword type typically delivers higher conversion intent with lower competition?', options: ['Single broad terms', 'Long-tail specific keywords', 'Stop words', 'Random brand names'], correctIndex: 1, explanation: 'Long-tail keywords capture specific user needs closer to decision.' },
      { questionId: 'dm-q2', question: 'What does ROAS stand for in performance marketing?', options: ['Rate of Audience Sharing', 'Return on Ad Spend', 'Reach Over Average Sessions', 'Ranking on All Searches'], correctIndex: 1, explanation: 'ROAS measures gross revenue earned per rupee/dollar spent on ads.' },
      { questionId: 'dm-q3', question: 'Which query parameter set tracks campaign traffic sources reliably in analytics?', options: ['CSS classes', 'UTM parameters', 'robots.txt', 'DNS MX records'], correctIndex: 1, explanation: 'UTM tags (source, medium, campaign) attribute incoming sessions accurately.' },
      { questionId: 'dm-q4', question: 'What does a high bounce rate on a paid landing page most commonly suggest?', options: ['Too many backlinks', 'Mismatch between ad promise and landing page experience', 'Server HTTP 200 status', 'High email open rate'], correctIndex: 1, explanation: 'When the page fails to fulfill the ad promise or loads slowly, visitors leave immediately.' },
      { questionId: 'dm-q5', question: 'Which metric calculates total cost to acquire one paying customer?', options: ['CTR', 'CAC', 'CPM', 'DAU'], correctIndex: 1, explanation: 'Customer Acquisition Cost (CAC) divides total acquisition spend by new customers won.' },
      { questionId: 'dm-q6', question: 'What is the primary purpose of A/B testing ad creatives?', options: ['Remove SSL certificates', 'Compare two variants objectively to boost conversion rate', 'Delete historical analytics', 'Increase server latency'], correctIndex: 1, explanation: 'Controlled A/B tests isolate which headline, CTA, or creative performs better.' },
      { questionId: 'dm-q7', question: 'In SEO, what does a canonical link tag prevent?', options: ['Slow images', 'Duplicate content indexing issues across URL variations', 'SSL expiry', 'JavaScript syntax errors'], correctIndex: 1, explanation: 'rel="canonical" tells search engines the authoritative URL to index.' },
      { questionId: 'dm-q8', question: 'Which search intent matches "how to write a resume"?', options: ['Transactional', 'Informational', 'Navigational', 'Local emergency'], correctIndex: 1, explanation: 'How-to queries reflect informational research intent.' },
      { questionId: 'dm-q9', question: 'If 2,000 people see an ad and 100 click it, what is the CTR?', options: ['0.5%', '2%', '5%', '20%'], correctIndex: 2, explanation: '100 / 2,000 = 0.05 = 5% Click-Through Rate.' },
      { questionId: 'dm-q10', question: 'Which ratio indicates healthy sustainable growth for SaaS or education funnels?', options: ['LTV much greater than CAC (e.g., 3:1+)', 'CAC greater than LTV', 'Zero organic traffic', '100% bounce rate'], correctIndex: 0, explanation: 'Customer Lifetime Value should comfortably exceed acquisition cost.' },
    ],
  },
  {
    id: 'business-analyst',
    title: 'Business Analyst',
    description:
      'Bridge business stakeholders and engineering teams through requirements elicitation, BRDs, SQL analysis, KPI modeling, and dashboards.',
    category: 'Non-Technical',
    track: 'Technology Training',
    level: 'Intermediate',
    duration: '12 Weeks',
    priceInr: 14500,
    instructorName: 'ZARA',
    instructorRole: 'Principal Business Systems Analyst',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'ba-m1',
        title: 'Requirements Elicitation & Stakeholder Modeling',
        description: 'Capture clear functional and non-functional requirements using BRDs, user stories, and BPMN.',
        topics: [
          {
            topicId: 'ba-m1-t1',
            title: 'BRD vs SRS vs Agile User Stories',
            duration: '45 mins',
            summary: 'Distinguish business objectives from system behavior and write testable acceptance criteria.',
            studyNotes: [
              { title: 'Given / When / Then', content: 'Express acceptance criteria unambiguously so QA and engineering share one definition of done.' },
            ],
            keyConcepts: [
              { title: 'MoSCoW Prioritization', content: 'Must-have, Should-have, Could-have, Won’t-have balances scope and timelines.' },
            ],
            practicalExample: {
              label: 'User Story Sample',
              content: 'As an Admin, I want to approve staff signups so only verified faculty can answer doubts.',
            },
          },
          {
            topicId: 'ba-m1-t2',
            title: 'SQL Data Exploration & KPI Metrics',
            duration: '50 mins',
            summary: 'Query relational tables with JOINs, GROUP BY, and cohort aggregations to validate business hypotheses.',
            studyNotes: [
              { title: 'Actionable KPIs', content: 'Avoid vanity metrics; measure retention, completion rate, and time-to-value.' },
            ],
            keyConcepts: [
              { title: 'LEFT JOIN vs INNER JOIN', content: 'Use LEFT JOIN when preserving unmatched parent records in reporting.' },
            ],
            practicalExample: {
              label: 'Course Completion Query',
              content: 'SELECT course_id, AVG(progress) FROM enrollments GROUP BY course_id;',
            },
          },
        ],
      },
      {
        moduleId: 'ba-m2',
        title: 'Process Improvement & UAT Sign-off',
        description: 'Map As-Is vs To-Be workflows and lead User Acceptance Testing.',
        topics: [
          {
            topicId: 'ba-m2-t1',
            title: 'Root Cause Analysis & UAT Planning',
            duration: '40 mins',
            summary: 'Use 5-Whys and Fishbone diagrams before writing UAT test scripts with business owners.',
            studyNotes: [
              { title: 'Traceability Matrix', content: 'Link every requirement ID directly to UAT test cases so zero scope slips through.' },
            ],
            keyConcepts: [
              { title: 'As-Is vs To-Be', content: 'Document current bottlenecks before proposing automation.' },
            ],
            practicalExample: {
              label: 'RACI Matrix',
              content: 'Clarify Responsible, Accountable, Consulted, and Informed owners for launch sign-off.',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'ba-q1', question: 'What does the "M" in MoSCoW prioritization stand for?', options: ['Manageable', 'Must-have', 'Minimal', 'Monthly'], correctIndex: 1, explanation: 'MoSCoW stands for Must-have, Should-have, Could-have, and Won’t-have.' },
      { questionId: 'ba-q2', question: 'Which diagram maps current vs future business process states?', options: ['As-Is / To-Be Process Flow', 'Network Topology', 'Pie Chart', 'DNS Zone File'], correctIndex: 0, explanation: 'As-Is and To-Be process diagrams visualize bottlenecks and target workflows.' },
      { questionId: 'ba-q3', question: 'Who holds final decision accountability in a RACI matrix?', options: ['Responsible', 'Accountable', 'Consulted', 'Informed'], correctIndex: 1, explanation: 'Exactly one role is Accountable as final sign-off owner.' },
      { questionId: 'ba-q4', question: 'What is the main purpose of a Requirements Traceability Matrix (RTM)?', options: ['Encrypt user passwords', 'Track each requirement through design and UAT verification', 'Configure CSS breakpoints', 'Host static assets'], correctIndex: 1, explanation: 'An RTM ensures every requirement has verified test coverage.' },
      { questionId: 'ba-q5', question: 'Which SQL clause filters aggregated groups after GROUP BY?', options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'], correctIndex: 1, explanation: 'HAVING filters grouped aggregate results, whereas WHERE filters individual rows.' },
      { questionId: 'ba-q6', question: 'What format expresses clear Agile acceptance criteria?', options: ['Given / When / Then', 'HTML / CSS / JS', 'GET / POST / PUT', 'TCP / UDP / IP'], correctIndex: 0, explanation: 'Behavior-driven Given-When-Then steps make edge cases unambiguous.' },
      { questionId: 'ba-q7', question: 'What does UAT stand for?', options: ['Unified API Token', 'User Acceptance Testing', 'Universal Audit Trail', 'Upload Asset Transfer'], correctIndex: 1, explanation: 'User Acceptance Testing confirms real business users approve the workflow.' },
      { questionId: 'ba-q8', question: 'Which technique repeatedly asks "Why?" to uncover underlying system causes?', options: ['5-Whys Root Cause Analysis', 'Burndown Sprint', 'Pair Programming', 'Load Balancing'], correctIndex: 0, explanation: '5-Whys drills past surface symptoms to identify root operational causes.' },
      { questionId: 'ba-q9', question: 'Which join returns all records from the left table even if no match exists in the right table?', options: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'], correctIndex: 1, explanation: 'LEFT JOIN preserves all rows from the left table.' },
      { questionId: 'ba-q10', question: 'A Requirement stating "Dashboard must load within 2 seconds" is classified as:', options: ['Functional requirement', 'Non-functional requirement', 'Marketing slogan', 'Database seed'], correctIndex: 1, explanation: 'Performance, security, and availability constraints are non-functional requirements.' },
    ],
  },
  {
    id: 'react-typescript-mastery',
    title: 'React & TypeScript Mastery',
    description:
      'Architect type-safe, accessible React applications using custom hooks, strict TypeScript generics, routing, and performance tuning.',
    category: 'Technical',
    track: 'Coding Classes',
    level: 'Intermediate',
    duration: '12 Weeks',
    priceInr: 15000,
    instructorName: 'MADHU',
    instructorRole: 'Frontend Staff Engineer',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'rt-m1',
        title: 'Strict TypeScript for React Components',
        description: 'Eliminate runtime surprises with discriminated unions, generic tables, and typed event handlers.',
        topics: [
          {
            topicId: 'rt-m1-t1',
            title: 'Discriminated Unions & Generic Components',
            duration: '45 mins',
            summary: 'Model async state and reusable UI primitives cleanly with TypeScript.',
            studyNotes: [
              { title: 'Exhaustive Checks', content: 'Discriminated unions prevent impossible loading+error states from coexisting.' },
            ],
            keyConcepts: [
              { title: 'Generic DataTable<T>', content: 'Infer column accessors safely without sacrificing reusability.' },
            ],
            practicalExample: {
              label: 'Async State Union',
              content: 'type State<T> = { status: "loading" } | { status: "ready"; data: T };',
            },
          },
          {
            topicId: 'rt-m1-t2',
            title: 'Custom Hooks & Effect Hygiene',
            duration: '45 mins',
            summary: 'Avoid stale closures, infinite re-renders, and race conditions in useEffect.',
            studyNotes: [
              { title: 'AbortController Cleanup', content: 'Cancel superseded fetch calls when filter dependencies change quickly.' },
            ],
            keyConcepts: [
              { title: 'Derived State', content: 'Compute derived counts during render instead of syncing duplicate state.' },
            ],
            practicalExample: {
              label: 'useCallback Stabilization',
              content: 'const load = useCallback(async () => { ... }, [page, search]);',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'rt-q1', question: 'Why should derived values usually be computed during render instead of stored in useState + useEffect?', options: ['useState is deprecated', 'It avoids redundant renders and out-of-sync state bugs', 'React forbids arrays in state', 'Effects run before JSX'], correctIndex: 1, explanation: 'Computing during render keeps derived values always synchronized with source state.' },
      { questionId: 'rt-q2', question: 'What is the best key prop when rendering dynamic lists in React?', options: ['Math.random()', 'Array index when items reorder', 'A stable unique domain ID like item._id', 'Undefined'], correctIndex: 2, explanation: 'Stable unique IDs preserve component identity across insertions and reordering.' },
      { questionId: 'rt-q3', question: 'Which TypeScript utility type makes every property of T optional?', options: ['Required<T>', 'Partial<T>', 'Readonly<T>', 'Pick<T, K>'], correctIndex: 1, explanation: 'Partial<T> marks all properties of T as optional.' },
      { questionId: 'rt-q4', question: 'What does an empty dependency array [] in useEffect mean?', options: ['Runs after every render', 'Runs once after initial mount (and cleans up on unmount)', 'Never executes', 'Runs only on server'], correctIndex: 1, explanation: 'Empty dependencies bind the effect to mount/unmount lifecycle.' },
      { questionId: 'rt-q5', question: 'Which hook caches an expensive synchronous calculation between renders?', options: ['useRef', 'useMemo', 'useId', 'useReducer'], correctIndex: 1, explanation: 'useMemo memoizes computed values until dependencies change.' },
      { questionId: 'rt-q6', question: 'What happens if you mutate a React state array directly via items.push(x)?', options: ['React throws a fatal error', 'React may skip re-rendering because object reference did not change', 'LocalStorage auto-saves', 'JSX compiles faster'], correctIndex: 1, explanation: 'React relies on shallow reference equality to detect state updates.' },
      { questionId: 'rt-q7', question: 'Which hook stores a mutable reference without triggering re-renders when updated?', options: ['useState', 'useRef', 'useContext', 'useTransition'], correctIndex: 1, explanation: 'useRef holds .current across renders without scheduling a re-render.' },
      { questionId: 'rt-q8', question: 'What is a discriminated union in TypeScript?', options: ['Two CSS frameworks combined', 'A union of object types sharing a literal tag property like status or type', 'A SQL join statement', 'An untyped any array'], correctIndex: 1, explanation: 'A shared literal property allows TypeScript narrowing in switch/if branches.' },
      { questionId: 'rt-q9', question: 'How should cleanup of intervals or subscriptions be handled inside useEffect?', options: ['Return a cleanup function from useEffect', 'Use window.alert', 'Call process.exit()', 'Set state inside render'], correctIndex: 0, explanation: 'Returning a cleanup function lets React tear down resources before re-running or unmounting.' },
      { questionId: 'rt-q10', question: 'Which type represents JSX children passed into a React component in React 19 + TS?', options: ['React.ReactNode', 'HTMLDivElement', 'JSONObject', 'Promise<void>'], correctIndex: 0, explanation: 'React.ReactNode accepts elements, strings, numbers, fragments, and null.' },
    ],
  },
  {
    id: 'nodejs-express-backend',
    title: 'Node.js & Express Backend Engineering',
    description:
      'Design resilient REST APIs with Node.js, Express, MongoDB transactions, rate limiting, role-based access control, and security hardening.',
    category: 'Technical',
    track: 'Technology Training',
    level: 'Intermediate',
    duration: '10 Weeks',
    priceInr: 13500,
    instructorName: 'MADHU',
    instructorRole: 'Backend Systems Architect',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'ne-m1',
        title: 'Event Loop, Streams & API Security',
        description: 'Write non-blocking Node services protected against injection, brute force, and CORS misconfigurations.',
        topics: [
          {
            topicId: 'ne-m1-t1',
            title: 'Non-Blocking I/O & Rate Limiting',
            duration: '45 mins',
            summary: 'Keep the event loop responsive and protect login routes against brute-force abuse.',
            studyNotes: [
              { title: 'Async Operations', content: 'Offload heavy hashing or I/O via async promises rather than blocking the event loop.' },
            ],
            keyConcepts: [
              { title: 'Sliding Window Limits', content: 'Throttle repeated authentication attempts per IP and return HTTP 429.' },
            ],
            practicalExample: {
              label: 'Rate Limit Guard',
              content: 'app.use("/api/auth/login", authRateLimiter, loginHandler);',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'ne-q1', question: 'Which HTTP status code is returned when a client exceeds rate limits?', options: ['401', '403', '429', '502'], correctIndex: 2, explanation: '429 Too Many Requests signals rate-limit enforcement.' },
      { questionId: 'ne-q2', question: 'Why strip keys starting with "$" from req.body in MongoDB backends?', options: ['To compress JSON', 'To mitigate NoSQL operator injection attacks', 'To speed up CSS', 'To enable WebSockets'], correctIndex: 1, explanation: 'Operators like $gt or $ne injected in untrusted JSON can bypass query logic.' },
      { questionId: 'ne-q3', question: 'What does app.set("trust proxy", 1) configure in Express?', options: ['Disables HTTPS', 'Allows Express to read client IP from X-Forwarded-For behind a reverse proxy', 'Enables SQL caching', 'Increases JSON limit to 1GB'], correctIndex: 1, explanation: 'Reverse proxies forward the originating client IP via X-Forwarded-For.' },
      { questionId: 'ne-q4', question: 'Which JWT algorithm verifies HMAC SHA-256 signatures using a shared secret?', options: ['HS256', 'MD5', 'BASE64', 'ROT13'], correctIndex: 0, explanation: 'HS256 signs and verifies JWTs using HMAC with SHA-256.' },
      { questionId: 'ne-q5', question: 'Why should Node.js avoid CPU-heavy synchronous loops inside request handlers?', options: ['Node uses a single main JS thread for the event loop', 'Express rejects loops', 'JSON cannot serialize numbers', 'MongoDB locks all reads'], correctIndex: 0, explanation: 'Blocking the event loop stalls concurrent requests across all users.' },
      { questionId: 'ne-q6', question: 'What does CORS control in web browsers?', options: ['Database schema validation', 'Which cross-origin web apps may read responses from an API', 'Password minimum length', 'Server RAM allocation'], correctIndex: 1, explanation: 'CORS headers tell browsers which external origins are allowed to access resources.' },
      { questionId: 'ne-q7', question: 'Which status code should be returned when creating a new resource succeeds?', options: ['200', '201', '204', '302'], correctIndex: 1, explanation: '201 Created specifically indicates resource creation succeeded.' },
      { questionId: 'ne-q8', question: 'Why use Helmet or security headers on Express APIs?', options: ['Hide React icons', 'Set defensive HTTP headers against XSS and clickjacking', 'Connect Mongoose faster', 'Format dates'], correctIndex: 1, explanation: 'Security headers harden responses against common browser attack vectors.' },
      { questionId: 'ne-q9', question: 'When verifying a JWT token, what happens if the token signature was tampered with?', options: ['jwt.verify returns null', 'jwt.verify throws a JsonWebTokenError', 'It auto-resigns the payload', 'Status 200 is sent'], correctIndex: 1, explanation: 'jwt.verify throws an error on invalid signatures or expired tokens.' },
      { questionId: 'ne-q10', question: 'Which Mongoose connection readyState integer equals "connected"?', options: ['0', '1', '2', '3'], correctIndex: 1, explanation: 'readyState 1 means connected (0 disconnected, 2 connecting, 3 disconnecting).' },
    ],
  },
  {
    id: 'data-analytics-sql-bi',
    title: 'Data Analytics with SQL & BI',
    description:
      'Turn raw operational records into executive dashboards using PostgreSQL/SQL window functions, data cleaning, and KPI storytelling.',
    category: 'Technical',
    track: 'Technology Training',
    level: 'Beginner',
    duration: '10 Weeks',
    priceInr: 13000,
    instructorName: 'PARVATHI',
    instructorRole: 'Analytics Lead & Data Educator',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'da-m1',
        title: 'Analytical SQL & Window Functions',
        description: 'Write ranking, running total, and cohort queries cleanly.',
        topics: [
          {
            topicId: 'da-m1-t1',
            title: 'Aggregations, CTEs & Window Functions',
            duration: '50 mins',
            summary: 'Use Common Table Expressions and OVER (PARTITION BY ...) without collapsing row detail.',
            studyNotes: [
              { title: 'CTEs for Readability', content: 'Break multi-step transformations into named WITH blocks before final aggregation.' },
            ],
            keyConcepts: [
              { title: 'ROW_NUMBER() vs RANK()', content: 'RANK skips numbers after ties; DENSE_RANK keeps consecutive ranks.' },
            ],
            practicalExample: {
              label: 'Top Courses by Revenue',
              content: 'SELECT course_id, SUM(amount), RANK() OVER (ORDER BY SUM(amount) DESC) FROM payments GROUP BY course_id;',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'da-q1', question: 'What does a Common Table Expression (WITH ...) provide in SQL?', options: ['A permanent physical table', 'A temporary named result set scoped to one query', 'Automatic database backup', 'A Python script runner'], correctIndex: 1, explanation: 'CTEs organize complex multi-stage SQL queries clearly.' },
      { questionId: 'da-q2', question: 'Which clause defines partitions for a SQL window function?', options: ['GROUP BY', 'OVER (PARTITION BY ...)', 'WHERE', 'LIMIT'], correctIndex: 1, explanation: 'Window functions compute across row frames specified in OVER (...).' },
      { questionId: 'da-q3', question: 'What does COUNT(*) count compared to COUNT(column_name)?', options: ['Identical always', 'COUNT(*) counts all rows including NULLs; COUNT(col) skips NULLs', 'COUNT(col) is slower and invalid', 'COUNT(*) skips duplicates'], correctIndex: 1, explanation: 'COUNT(col) ignores NULL values in that column.' },
      { questionId: 'da-q4', question: 'Which chart best shows trend changes over 12 consecutive months?', options: ['Pie chart', 'Line chart', 'Radar chart', 'Gauge'], correctIndex: 1, explanation: 'Line charts cleanly communicate continuous time-series trends.' },
      { questionId: 'da-q5', question: 'What does COALESCE(discount, 0) return when discount is NULL?', options: ['NULL', '0', 'False', 'Error'], correctIndex: 1, explanation: 'COALESCE returns the first non-NULL expression.' },
      { questionId: 'da-q6', question: 'Why normalize date timezones before aggregating daily attendance?', options: ['To avoid shifting midnight logins into wrong calendar dates', 'To reduce CSS size', 'To change font size', 'Because SQL forbids timestamps'], correctIndex: 0, explanation: 'Consistent UTC/local timezone boundaries prevent off-by-one day errors.' },
      { questionId: 'da-q7', question: 'Which SQL function assigns consecutive ranks without gaps when ties occur?', options: ['ROW_NUMBER()', 'RANK()', 'DENSE_RANK()', 'NTILE()'], correctIndex: 2, explanation: 'DENSE_RANK() preserves continuous rank numbers (1, 2, 2, 3).' },
      { questionId: 'da-q8', question: 'What is data granularity?', options: ['Color palette of a dashboard', 'The level of detail represented by each row in a dataset', 'Server CPU frequency', 'Password salt rounds'], correctIndex: 1, explanation: 'Granularity describes what a single row represents (e.g., one transaction vs monthly summary).' },
      { questionId: 'da-q9', question: 'Which aggregate returns the middle value less distorted by extreme outliers than mean?', options: ['SUM', 'Median (PERCENTILE_CONT 0.5)', 'MAX', 'COUNT'], correctIndex: 1, explanation: 'Median resists skew from extreme outliers.' },
      { questionId: 'da-q10', question: 'What happens when a JOIN key is not unique in both tables?', options: ['Query returns zero rows', 'Row multiplication (fan-out) can inflate sums', 'Database shuts down', 'SQL converts text to numbers'], correctIndex: 1, explanation: 'Many-to-many joins duplicate rows and distort SUM aggregations unless pre-aggregated.' },
    ],
  },
  {
    id: 'spoken-english-communication',
    title: 'Spoken English & Workplace Communication',
    description:
      'Build fluent spoken English, pronunciation clarity, interview confidence, email etiquette, and executive presentation skills.',
    category: 'Non-Technical',
    track: 'Spoken English',
    level: 'Beginner',
    duration: '8 Weeks',
    priceInr: 7500,
    instructorName: 'RAM',
    instructorRole: 'Senior Communication Coach',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'se-m1',
        title: 'Fluency Foundations & Structured Speaking',
        description: 'Overcome hesitation, structure answers using PREP/STAR, and polish pronunciation.',
        topics: [
          {
            topicId: 'se-m1-t1',
            title: 'The PREP & STAR Frameworks for Clear Answers',
            duration: '35 mins',
            summary: 'Answer interview and meeting questions concisely without rambling.',
            studyNotes: [
              { title: 'PREP Structure', content: 'Point -> Reason -> Example -> Point keeps answers crisp under 60 seconds.' },
            ],
            keyConcepts: [
              { title: 'Active Listening', content: 'Paraphrase stakeholder asks before proposing solutions.' },
            ],
            practicalExample: {
              label: 'Daily Standup Update',
              content: '"Yesterday I completed API tests, today I am building the quiz UI, and I have no blockers."',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'se-q1', question: 'What does the "P" at the start of the PREP speaking framework stand for?', options: ['Pause', 'Point (your main takeaway)', 'Problem', 'Paragraph'], correctIndex: 1, explanation: 'Lead directly with your clear Point before giving reasons and examples.' },
      { questionId: 'se-q2', question: 'Which framework is ideal for answering behavioral interview questions?', options: ['STAR (Situation, Task, Action, Result)', 'CRUD', 'HTTP', 'FIFO'], correctIndex: 0, explanation: 'STAR structures real project stories around measurable Results.' },
      { questionId: 'se-q3', question: 'Which email opening is most appropriate for a formal client update?', options: ['Yo team,', 'Dear Priya,', 'Hey buddy!!', 'What’s up'], correctIndex: 1, explanation: '"Dear [Name]," maintains polite professional tone.' },
      { questionId: 'se-q4', question: 'Why reduce filler words like "um" and "actually" during presentations?', options: ['Increases speaking speed to 300 wpm', 'Improves clarity, pauses, and speaker credibility', 'Shortens slide decks', 'Replaces eye contact'], correctIndex: 1, explanation: 'Intentional brief pauses sound more confident than verbal fillers.' },
      { questionId: 'se-q5', question: 'What is active listening?', options: ['Interrupting with solutions immediately', 'Focusing fully, asking clarifying questions, and summarizing key points', 'Checking emails during calls', 'Speaking louder'], correctIndex: 1, explanation: 'Active listening confirms shared understanding before responding.' },
      { questionId: 'se-q6', question: 'Choose the grammatically correct sentence:', options: ['She don’t attend offline class.', 'She doesn’t attend offline class.', 'She didn’t attended class.', 'She attending class yesterday.'], correctIndex: 1, explanation: 'Third-person singular present uses "doesn’t + base verb".' },
      { questionId: 'se-q7', question: 'What belongs in the subject line of a professional email?', options: ['Blank subject', 'A concise, specific action or topic summary', 'The entire 4-paragraph message', 'All capital letters with emojis'], correctIndex: 1, explanation: 'Clear subjects help recipients prioritize and search threads.' },
      { questionId: 'se-q8', question: 'In the STAR method, which section carries the strongest proof of impact?', options: ['Result (quantified outcome)', 'Greeting', 'Slide color', 'Font name'], correctIndex: 0, explanation: 'Quantifying outcomes demonstrates tangible contribution.' },
      { questionId: 'se-q9', question: 'Which phrase politely asks for clarification in a meeting?', options: ['You are wrong.', 'Could you please clarify the deadline for Phase 2?', 'Whatever.', 'Repeat everything fast.'], correctIndex: 1, explanation: 'Specific, respectful phrasing keeps collaboration constructive.' },
      { questionId: 'se-q10', question: 'What should every effective meeting wrap up with?', options: ['No summary', 'Clear action items, owners, and due dates', 'New unrelated slides', 'Music playback'], correctIndex: 1, explanation: 'Documented owners and deadlines ensure follow-through.' },
    ],
  },
  {
    id: 'ui-ux-design-foundations',
    title: 'UI/UX Design Foundations',
    description:
      'Design intuitive digital products covering user research, wireframing, visual hierarchy, typography, accessible contrast, and Figma prototyping.',
    category: 'Non-Technical',
    track: 'Foundation Skills',
    level: 'Beginner',
    duration: '8 Weeks',
    priceInr: 11000,
    instructorName: 'ZARA',
    instructorRole: 'Product Design Mentor',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'ux-m1',
        title: 'Visual Hierarchy & Accessible Systems',
        description: 'Apply spacing scales, typographic contrast, and WCAG color ratios.',
        topics: [
          {
            topicId: 'ux-m1-t1',
            title: 'Layout Grids, Spacing & Contrast Ratios',
            duration: '40 mins',
            summary: 'Use consistent 4px/8px spacing rhythms and readable AA contrast ratios across light and dark modes.',
            studyNotes: [
              { title: 'WCAG AA Target', content: 'Maintain at least 4.5:1 contrast for normal body text and 3:1 for large headings.' },
            ],
            keyConcepts: [
              { title: 'Whitespace as Structure', content: 'Intentional breathing room groups related elements without heavy borders.' },
            ],
            practicalExample: {
              label: 'Card Hierarchy',
              content: 'Primary KPI figure (24px bold) > Label (12px muted) > Supporting delta.',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'ux-q1', question: 'What is the minimum WCAG 2.1 AA contrast ratio for normal-sized body text?', options: ['1.5:1', '3.0:1', '4.5:1', '10.0:1'], correctIndex: 2, explanation: 'WCAG AA requires 4.5:1 for regular text readability.' },
      { questionId: 'ux-q2', question: 'What is the primary purpose of low-fidelity wireframes?', options: ['Finalizing photography colors', 'Exploring layout, flow, and hierarchy quickly before visual polish', 'Writing MongoDB queries', 'Generating PDFs'], correctIndex: 1, explanation: 'Wireframes validate structure and user flows cheaply before detailed styling.' },
      { questionId: 'ux-q3', question: 'Which spacing unit system helps keep margins and padding aligned consistently?', options: ['Random prime numbers', 'A 4px / 8px spatial scale', 'Always 1px', 'Inches only'], correctIndex: 1, explanation: 'Multiples of 4px/8px create predictable rhythm across components.' },
      { questionId: 'ux-q4', question: 'What does UX stand for?', options: ['User Extension', 'User Experience', 'Universal XML', 'Unified Execution'], correctIndex: 1, explanation: 'UX encompasses the entire usability, clarity, and satisfaction of user interactions.' },
      { questionId: 'ux-q5', question: 'Why test prototypes with real target users early?', options: ['To validate mental models and catch usability friction before engineering build', 'To slow down launch intentionally', 'To replace all typography', 'To skip accessibility'], correctIndex: 0, explanation: 'Early usability feedback prevents expensive rework later.' },
      { questionId: 'ux-q6', question: 'Which practice improves form usability and accessibility?', options: ['Using placeholders instead of visible labels', 'Pairing clear persistent labels with concise inline validation messages', 'Hiding submit buttons', 'Removing focus rings'], correctIndex: 1, explanation: 'Persistent labels remain visible during typing and help screen readers.' },
      { questionId: 'ux-q7', question: 'What is visual hierarchy?', options: ['Sorting files alphabetically', 'Guiding the eye first to the most important information via size, weight, and contrast', 'Hiding buttons below fold', 'Using 10 fonts per screen'], correctIndex: 1, explanation: 'Clear hierarchy lets users scan pages effortlessly.' },
      { questionId: 'ux-q8', question: 'Why preserve keyboard focus indicators (:focus-visible)?', options: ['Only for decorative color', 'Keyboard-only and assistive-tech users rely on visible focus states to navigate', 'Required by CSS Grid', 'Improves PNG compression'], correctIndex: 1, explanation: 'Removing focus outlines breaks keyboard accessibility.' },
      { questionId: 'ux-q9', question: 'What is Hick’s Law in interface design?', options: ['More buttons always increase speed', 'Decision time grows as the number of choices increases', 'Dark mode uses zero electricity', 'Scrollbars must be hidden'], correctIndex: 1, explanation: 'Reducing unnecessary options speeds up user decisions.' },
      { questionId: 'ux-q10', question: 'Which state should every async action button communicate clearly?', options: ['Only success', 'Idle, loading/disabled, and error/confirmation feedback', 'Invisible state', 'Page reload only'], correctIndex: 1, explanation: 'Clear feedback prevents accidental double-submissions and confusion.' },
    ],
  },
  {
    id: 'cloud-devops-fundamentals',
    title: 'Cloud & DevOps Fundamentals',
    description:
      'Learn Linux essentials, Git workflows, Docker containers, CI/CD automation pipelines, environment secrets, and cloud deployment.',
    category: 'Technical',
    track: 'Technology Training',
    level: 'Intermediate',
    duration: '10 Weeks',
    priceInr: 16000,
    instructorName: 'MADHU',
    instructorRole: 'Cloud Platform Engineer',
    videoUrl: DEFAULT_COURSE_VIDEO_URL,
    videoId: DEFAULT_COURSE_VIDEO_ID,
    modules: [
      {
        moduleId: 'cd-m1',
        title: 'Containers, CI/CD & Secret Hygiene',
        description: 'Package reproducible builds with Docker and automate testing pipelines.',
        topics: [
          {
            topicId: 'cd-m1-t1',
            title: 'Dockerfiles, Multi-Stage Builds & Env Config',
            duration: '45 mins',
            summary: 'Keep container images lean, non-root, and decoupled from runtime secrets.',
            studyNotes: [
              { title: 'Build vs Runtime Secrets', content: 'Inject secrets at runtime via environment variables rather than baking them into Docker image layers.' },
            ],
            keyConcepts: [
              { title: 'Immutable Artifacts', content: 'Promote the exact tested build image across staging and production.' },
            ],
            practicalExample: {
              label: 'Health Check Probe',
              content: 'GET /api/health -> returns { dbConnected: true } for container readiness.',
            },
          },
        ],
      },
    ],
    quiz: [
      { questionId: 'cd-q1', question: 'Why should .env files never be committed to Git repositories?', options: ['Git rejects filenames starting with a dot', 'They contain sensitive credentials and API keys that risk exposure', 'They break CSS styles', 'Docker ignores .env automatically'], correctIndex: 1, explanation: 'Committing secrets leaks credentials into version history.' },
      { questionId: 'cd-q2', question: 'What is the main advantage of multi-stage Docker builds?', options: ['Larger image sizes', 'Smaller production images excluding build tools and dev dependencies', 'Skipping npm build', 'Replacing Linux'], correctIndex: 1, explanation: 'Multi-stage builds copy only compiled artifacts into the final runtime image.' },
      { questionId: 'cd-q3', question: 'What does CI stand for in DevOps?', options: ['Container Injection', 'Continuous Integration', 'Central Index', 'Cloud Interface'], correctIndex: 1, explanation: 'Continuous Integration automates builds and tests on every code change.' },
      { questionId: 'cd-q4', question: 'Which endpoint helps load balancers verify an app is ready to serve traffic?', options: ['/favicon.ico', '/api/health', '/robots.txt', '/404'], correctIndex: 1, explanation: 'Health checks report process and dependency readiness.' },
      { questionId: 'cd-q5', question: 'What does a reverse proxy like Nginx or Cloud Run ingress typically handle?', options: ['Editing React JSX', 'TLS termination, routing, and forwarding headers', 'Writing SQL joins', 'Compiling TypeScript'], correctIndex: 1, explanation: 'Reverse proxies terminate HTTPS and route incoming traffic cleanly.' },
      { questionId: 'cd-q6', question: 'Which Git command integrates remote commits cleanly without rewriting shared public history?', options: ['git push --force', 'git merge / pull', 'rm -rf .git', 'git reset --hard origin'], correctIndex: 1, explanation: 'Avoid force-pushing shared branches; merge or rebase carefully.' },
      { questionId: 'cd-q7', question: 'Why pin dependency versions with package-lock.json?', options: ['Make installs deterministic across developer laptops and CI servers', 'Allow random major updates hourly', 'Delete node_modules', 'Disable TypeScript'], correctIndex: 0, explanation: 'Lockfiles guarantee identical dependency trees across builds.' },
      { questionId: 'cd-q8', question: 'What is the principle of least privilege in cloud IAM?', options: ['Grant admin to every service', 'Grant only the minimal permissions needed for each role', 'Share one root password', 'Turn off firewalls'], correctIndex: 1, explanation: 'Minimal scoped permissions contain blast radius if a credential leaks.' },
      { questionId: 'cd-q9', question: 'Which command builds the TypeScript + Vite bundle for production?', options: ['npm run build', 'npm run lint', 'npx tsc --version', 'git status'], correctIndex: 0, explanation: 'npm run build compiles and bundles production assets.' },
      { questionId: 'cd-q10', question: 'What is horizontal scaling?', options: ['Adding more RAM to one server', 'Running multiple identical app instances behind a load balancer', 'Widening browser CSS', 'Using larger fonts'], correctIndex: 1, explanation: 'Horizontal scaling adds replicas to distribute concurrent load.' },
    ],
  },
];
