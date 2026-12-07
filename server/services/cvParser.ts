import mammoth from 'mammoth';
import { UserProfile } from '../../shared/types.js';

const EDUCATION_PATTERNS: { regex: RegExp; canonical: string }[] = [
  { regex: /\biit[\s-]*bombay\b|\biitb\b/i, canonical: 'IIT Bombay' },
  { regex: /\biit[\s-]*delhi\b|\biitd\b/i, canonical: 'IIT Delhi' },
  { regex: /\biit[\s-]*madras\b|\biitm\b/i, canonical: 'IIT Madras' },
  { regex: /\biit[\s-]*kharagpur\b|\biitkgp\b/i, canonical: 'IIT Kharagpur' },
  { regex: /\biit[\s-]*kanpur\b|\biitk\b/i, canonical: 'IIT Kanpur' },
  { regex: /\biit[\s-]*roorkee\b|\biitr\b/i, canonical: 'IIT Roorkee' },
  { regex: /\biit[\s-]*guwahati\b|\biitg\b/i, canonical: 'IIT Guwahati' },
  { regex: /\biit[\s-]*(bhu|varanasi)\b/i, canonical: 'IIT (BHU) Varanasi' },
  { regex: /\biit[\s-]*hyderabad\b|\biith\b/i, canonical: 'IIT Hyderabad' },
  { regex: /\bbits[\s-]*pilani\b|\bbits[\s-]*(goa|hyderabad)\b/i, canonical: 'BITS Pilani' },
  { regex: /\biiit[\s-]*hyderabad\b|\biiith\b/i, canonical: 'IIIT Hyderabad' },
  { regex: /\biiit[\s-]*bangalore\b|\biiitb\b/i, canonical: 'IIIT Bangalore' },
  { regex: /\bnit[\s-]*(trichy|tiruchirappalli|surathkal|warangal|rourkela|calicut|allahabad)\b/i, canonical: 'NIT' },
  { regex: /\biim[\s-]*bangalore\b|\biimb\b/i, canonical: 'IIM Bangalore' },
  { regex: /\biim[\s-]*ahmedabad\b|\biima\b/i, canonical: 'IIM Ahmedabad' },
  { regex: /\biim[\s-]*calcutta\b|\biimc\b/i, canonical: 'IIM Calcutta' },
  { regex: /\banna university\b|\bceg\b|\bcollege of engineering,?\s*guindy\b/i, canonical: 'Anna University' },
  { regex: /\bpes university\b|\bpesit\b/i, canonical: 'PES University' },
  { regex: /\bdtu\b|\bdelhi technological university\b/i, canonical: 'DTU' },
  { regex: /\bnsut\b|\bnsit\b/i, canonical: 'NSUT' },
  { regex: /\bvit\b|\bvellore institute of technology\b/i, canonical: 'VIT' },
  { regex: /\bsrm\b/i, canonical: 'SRM' },
  { regex: /\bstanford\b/i, canonical: 'Stanford University' },
  { regex: /\buc berkeley\b|\bberkeley\b/i, canonical: 'UC Berkeley' },
  { regex: /\bcarnegie mellon\b|\bcmu\b/i, canonical: 'Carnegie Mellon University' },
  { regex: /\beth zurich\b/i, canonical: 'ETH Zurich' },
  { regex: /\bmumbai university\b/i, canonical: 'Mumbai University' },
  { regex: /\bpune university\b|\bsavitribai phule pune\b/i, canonical: 'Pune University' },
];

const KNOWN_COMPANIES: string[] = [
  'Google',
  'Microsoft',
  'Microsoft Research',
  'Amazon',
  'Meta',
  'Flipkart',
  'Swiggy',
  'Zomato',
  'Razorpay',
  'Freshworks',
  'Postman',
  'BrowserStack',
  'Zerodha',
  'Groww',
  'Zepto',
  'Cred',
  'Meesho',
  'PhonePe',
  'Paytm',
  'Ola',
  'Gojek',
  'Rubrik',
  'Nutanix',
  'Adobe',
  'InMobi',
  'IBM Research',
  'Intel',
  'Nvidia',
  'McKinsey',
  'Goldman Sachs',
  'Morgan Stanley',
  'Deutsche Bank',
  'BlackRock',
  'Zoho',
  'Tally',
  'Ather Energy',
  'Sarvam AI',
  'Hasura',
  'Sprinklr',
  'Atlassian',
  'Uber',
  'Stripe',
  'Salesforce',
  'Oracle',
  'TCS',
  'Infosys',
  'Wipro',
];

const SKILL_DICTIONARY: string[] = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Rust',
  'Java',
  'C++',
  'SQL',
  'Haskell',
  'React',
  'Next.js',
  'Node.js',
  'Vue.js',
  'React Native',
  'Tailwind CSS',
  'Spring Boot',
  'Spring MVC',
  'Spring Data JPA',
  'Hibernate',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'ClickHouse',
  'Redis',
  'Kafka',
  'Apache Kafka',
  'Microservices',
  'GraphQL',
  'REST APIs',
  'Docker',
  'Docker Compose',
  'Kubernetes',
  'AWS',
  'GCP',
  'Git',
  'GitHub Actions',
  'CI/CD',
  'JUnit',
  'Linux',
  'PyTorch',
  'TensorFlow',
  'LLMs',
  'AI Agents',
  'RAG',
  'Machine Learning',
  'Computer Vision',
  'Speech AI',
  'MLOps',
  'Distributed Systems',
  'OpenTelemetry',
  'Observability',
  'SRE',
  'Security',
  'Embedded Systems',
  'IoT',
  'ROS',
  'Product Management',
  'Product Design',
  'UX Craft',
  'Growth',
  'Open Source',
  'Payments',
  'Fintech',
  'APIs',
];

const INTEREST_KEYWORDS: { keywords: string[]; label: string }[] = [
  { keywords: ['llm', 'foundation model', 'generative ai', 'genai', 'speech ai', 'voice ai', 'rag'], label: 'AI & Foundation Models' },
  { keywords: ['agent', 'tool use', 'mcp', 'devtools', 'developer tool', 'sdk', 'cli', 'api', 'observability', 'graphql'], label: 'DevTools & Infra' },
  { keywords: ['open source', 'oss', 'github', 'foss'], label: 'Open Source' },
  { keywords: ['fintech', 'upi', 'payments', 'wealth', 'trading', 'credit', 'india stack'], label: 'Fintech' },
  { keywords: ['saas', 'b2b', 'enterprise', 'workflow', 'crm', 'compliance', 'soc2'], label: 'B2B SaaS' },
  { keywords: ['quick-commerce', 'consumer', 'ecommerce', 'marketplace', 'd2c'], label: 'Consumer & Quick-Commerce' },
  { keywords: ['satellite', 'space', 'aerospace', 'rocket', 'geospatial', 'robotics', 'deeptech'], label: 'DeepTech & Space' },
  { keywords: ['ev', 'electric vehicle', 'battery', 'climate', 'energy', 'charging'], label: 'EV & Climate' },
  { keywords: ['health', 'wearable', 'biomarker', 'medical', 'fitness'], label: 'HealthTech' },
];

const INDIAN_CITIES = ['Bengaluru', 'Bangalore', 'Mumbai', 'Delhi', 'Gurgaon', 'Gurugram', 'Noida', 'Hyderabad', 'Chennai', 'Pune'];

export async function extractTextFromUpload(buffer: Buffer, originalName: string, mimeType: string): Promise<string> {
  const lower = originalName.toLowerCase();

  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    const pdfParseModule = await import('pdf-parse/lib/pdf-parse.js');
    const pdfParse = pdfParseModule.default || pdfParseModule;
    const result = await pdfParse(buffer);
    return result.text || '';
  }

  if (lower.endsWith('.docx') || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || '';
  }

  return buffer.toString('utf8');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractFactsFromCvText(rawText: string, existing?: Partial<UserProfile>): Partial<UserProfile> {
  const text = rawText.replace(/\r\n/g, '\n').trim();
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  // Extract email if present
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

  // Heuristic name: first short non-header line without email/url/digits
  let guessedName = existing?.name || '';
  if (!guessedName && lines.length > 0) {
    const sincerelyMatch = text.match(/\b(?:warm regards|regards|sincerely),?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i);
    if (sincerelyMatch) guessedName = sincerelyMatch[1].trim();

    if (!guessedName) {
      const coverLetterNameMatch = lines.slice(0, 5).find((line) =>
        /cover\s*letter[-:\s]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\s*(?:mob|phone|mail|@)?/i.test(line),
      );
      if (coverLetterNameMatch) {
        const match = coverLetterNameMatch.match(/cover\s*letter[-:\s]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i);
        if (match) guessedName = match[1].trim();
      }
    }

    for (const line of lines.slice(0, 5)) {
      if (guessedName) break;
      if (
        line.length >= 3 &&
        line.length <= 45 &&
        !line.includes('@') &&
        !line.toLowerCase().startsWith('cover letter') &&
        !line.toLowerCase().startsWith('dear ') &&
        !line.toLowerCase().includes('resume') &&
        !line.toLowerCase().includes('curriculum') &&
        !/\d{4}/.test(line)
      ) {
        guessedName = line.replace(/[|•].*$/, '').trim();
        break;
      }
    }
  }

  // Extract education institutions
  const educationSet = new Set<string>();
  for (const pat of EDUCATION_PATTERNS) {
    if (pat.regex.test(text)) {
      educationSet.add(pat.canonical);
    }
  }
  // Catch common institution names that are not in the canonical list.
  if (educationSet.size === 0) {
    for (const line of lines) {
      if (/\b(university|institute|college|school of)\b/i.test(line) && line.length < 110) {
        const institution = line
          .replace(/\t.*$/, '')
          .replace(/\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+\d{4}.*$/i, '')
          .replace(/\s{2,}.*$/, '')
          .trim();
        educationSet.add(institution);
        if (educationSet.size >= 2) break;
      }
    }
  }

  // Prefer company mentions under work-history sections so skills/project mentions
  // do not get misclassified as employment.
  const sectionHeader = /^(education|academic background|experience|work experience|professional experience|employment|internships?|projects?|skills|technical skills|tools|certifications?|achievements|summary|profile|objective)\s*:?\s*$/i;
  const experienceHeaders = /^(experience|work experience|professional experience|employment|internships?)\s*:?\s*$/i;
  const experienceLines: string[] = [];
  let inExperience = false;
  let foundExperienceSection = false;
  for (const line of lines) {
    if (experienceHeaders.test(line)) {
      inExperience = true;
      foundExperienceSection = true;
      continue;
    }
    if (sectionHeader.test(line)) {
      inExperience = false;
      continue;
    }
    if (inExperience) experienceLines.push(line);
  }
  const companySearchText = foundExperienceSection ? experienceLines.join('\n') : text;

  const companySet = new Set<string>();
  for (const company of KNOWN_COMPANIES) {
    const regex = new RegExp(`\\b${escapeRegExp(company)}\\b`, 'i');
    if (regex.test(companySearchText)) {
      companySet.add(company);
    }
  }

  // Extract skills
  const skillSet = new Set<string>();
  for (const skill of SKILL_DICTIONARY) {
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegExp(skill)}([^a-zA-Z0-9]|$)`, 'i');
    if (regex.test(text)) {
      skillSet.add(skill);
    }
  }

  // Extract interests
  const interestSet = new Set<string>();
  const lowerText = text.toLowerCase();
  for (const group of INTEREST_KEYWORDS) {
    if (group.keywords.some((kw) => lowerText.includes(kw))) {
      interestSet.add(group.label);
    }
  }

  const targetRoleSet = new Set<string>();
  const rolePatterns: Array<[RegExp, string]> = [
    [/\bsoftware (?:engineer|developer)\b/i, 'Software Engineer'],
    [/\b(?:full[- ]stack|backend|frontend)\s+(?:ai\s+)?engineer\b/i, 'Full-Stack Engineer'],
    [/\bbackend engineer\b/i, 'Backend Engineer'],
    [/\bfull[- ]stack developer\b/i, 'Full-Stack Developer'],
    [/\bproduct engineer\b/i, 'Product Engineer'],
    [/\bdata engineer\b/i, 'Data Engineer'],
    [/\bml engineer\b|\bmachine learning engineer\b/i, 'Machine Learning Engineer'],
    [/\bplatform engineer\b/i, 'Platform Engineer'],
    [/\bdevops engineer\b/i, 'DevOps Engineer'],
    [/\bproduct manager\b/i, 'Product Manager'],
  ];
  for (const [regex, role] of rolePatterns) {
    if (regex.test(text)) targetRoleSet.add(role);
  }

  // Guess city
  let guessedCity = existing?.city || '';
  if (!guessedCity) {
    for (const city of INDIAN_CITIES) {
      if (new RegExp(`\\b${city}\\b`, 'i').test(text)) {
        if (city === 'Bangalore') guessedCity = 'Bengaluru';
        else if (['Delhi', 'Gurgaon', 'Gurugram', 'Noida'].includes(city)) guessedCity = 'Delhi-NCR';
        else guessedCity = city;
        break;
      }
    }
  }

  return {
    name: guessedName || existing?.name || 'Candidate',
    email: existing?.email || emailMatch?.[0] || '',
    city: guessedCity || 'Bengaluru',
    education: Array.from(educationSet),
    pastCompanies: Array.from(companySet),
    skills: Array.from(skillSet),
    interests: Array.from(interestSet),
    targetRoles: targetRoleSet.size > 0 ? Array.from(targetRoleSet) : existing?.targetRoles,
    rawCvText: text,
  };
}
