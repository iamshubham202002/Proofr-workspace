export type StartupStage = 'Seed' | 'Series A' | 'Series B' | 'Series C+' | 'Growth' | 'Bootstrapped';

export type StartupSector =
  | 'AI & Foundation Models'
  | 'DevTools & Infra'
  | 'Fintech'
  | 'B2B SaaS'
  | 'Consumer & Quick-Commerce'
  | 'DeepTech & Space'
  | 'EV & Climate'
  | 'HealthTech';

export interface EducationEntry {
  institution: string;
  normalizedInstitution: string;
  degree?: string;
  field?: string;
}

export interface FounderRecord {
  id: string;
  startupId: string;
  name: string;
  role: string;
  city: string;
  education: EducationEntry[];
  pastCompanies: string[];
  skills: string[];
  interests: string[];
  bio: string;
  whyApproachable: string;
  emailDomain: string;
  likelyPattern: 'first@domain' | 'first.last@domain' | 'f.last@domain' | 'firstlast@domain';
  publicSourceNote: string;
}

export interface StartupRecord {
  id: string;
  name: string;
  domain: string;
  website: string;
  careersUrl: string;
  city: string;
  stage: StartupStage;
  sector: StartupSector;
  tagline: string;
  description: string;
  whyWorkHere: string;
  techStack: string[];
  hiringRoles: string[];
  teamSizeRange: string;
  foundedYear: number;
  notableBackers: string[];
  sourceAttribution: string;
}

export interface UserProfile {
  name: string;
  email: string;
  currentRole: string;
  city: string;
  education: string[];
  pastCompanies: string[];
  skills: string[];
  interests: string[];
  targetRoles: string[];
  preferredCities: string[];
  preferredStages: StartupStage[];
  whyStartups: string;
  rawCvText: string;
  cvFileName?: string;
  updatedAt: string;
}

export interface MatchSignal {
  category: 'alma_mater' | 'past_company' | 'skills' | 'domain_interest' | 'role_city_fit';
  label: string;
  detail: string;
  points: number;
}

export interface RankedMatch {
  founder: FounderRecord;
  startup: StartupRecord;
  score: number;
  rank: number;
  headlineReason: string;
  signals: MatchSignal[];
  sharedFacts: {
    education: string[];
    companies: string[];
    skills: string[];
    interests: string[];
  };
  emailPatternGuess: string;
}

export type EmailTone = 'warm_common_ground' | 'builder_pitch' | 'concise_direct';

export interface GroundedFactPill {
  source: 'user_education' | 'user_company' | 'user_skill' | 'user_interest' | 'founder_bio' | 'startup_focus';
  text: string;
}

export interface GeneratedEmail {
  founderId: string;
  startupId: string;
  tone: EmailTone;
  subject: string;
  body: string;
  wordCount: number;
  usedModel: string;
  groundedFacts: GroundedFactPill[];
}

export type OutreachStatus =
  | 'Drafted'
  | 'Scheduled'
  | 'Sending'
  | 'Sent'
  | 'Demo Sent'
  | 'Failed'
  | 'Bounced'
  | 'Test Sent'
  | 'Replied'
  | 'Coffee Chat'
  | 'Follow-up Due'
  | 'Archived';

export interface OutreachRecord {
  id: string;
  founderId: string;
  founderName: string;
  founderRole: string;
  startupId: string;
  startupName: string;
  startupCity: string;
  subject: string;
  body: string;
  tone: EmailTone;
  status: OutreachStatus;
  recipientMode: 'ethereal_test' | 'custom_smtp_self' | 'sandbox_outbox' | 'smtp_live' | 'demo';
  testRecipientEmail: string;
  previewUrl?: string;
  notes: string;
  matchScore: number;
  sharedHook: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  scheduledAt?: string;
  recipientEmail?: string;
  messageId?: string;
  failureReason?: string;
  calendarEventId?: string;
  calendarEventUrl?: string;
  batchId?: string;
  batchHash?: string;
}

export interface EmailCandidateResult {
  candidate: string;
  pattern: string;
  likelihood: 'High' | 'Medium' | 'Low';
  rationale: string;
}

export interface EmailVerificationReport {
  domain: string;
  founderName: string;
  syntaxValid: boolean;
  mxFound: boolean;
  mxRecords: { exchange: string; priority: number }[];
  mailProvider: string;
  spfPresent: boolean;
  candidates: EmailCandidateResult[];
  recommendedCandidate: string;
  safetyNote: string;
  estimatedCostPer1000: {
    diyDnsSmtp: string;
    hybridEnrichment: string;
    commercialApi: string;
  };
}
