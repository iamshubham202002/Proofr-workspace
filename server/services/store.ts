import fs from 'node:fs/promises';
import path from 'node:path';
import { OutreachRecord, OutreachStatus, UserProfile } from '../../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'outreach-state.json');

export interface PersistedState {
  profile: UserProfile;
  outreach: OutreachRecord[];
}

export const SAMPLE_PROFILES: Record<string, UserProfile> = {
  iit_ai_builder: {
    name: 'Aarav Kulkarni',
    email: 'aarav.test@example.com',
    currentRole: 'Full-Stack & AI Engineer',
    city: 'Bengaluru',
    education: ['IIT Bombay'],
    pastCompanies: ['Microsoft'],
    skills: ['TypeScript', 'React', 'Node.js', 'Python', 'LLMs', 'AI Agents', 'Open Source'],
    interests: ['AI & Foundation Models', 'DevTools & Infra', 'Open Source'],
    targetRoles: ['Founding Full-Stack Engineer', 'Full-Stack AI Engineer', 'Product Engineer'],
    preferredCities: ['Bengaluru', 'Mumbai'],
    preferredStages: ['Seed', 'Series A', 'Series B'],
    whyStartups: 'shipping zero-to-one developer & consumer AI products at high velocity',
    rawCvText: `Aarav Kulkarni
Bengaluru | Full-Stack & AI Engineer

EDUCATION
IIT Bombay — B.Tech in Computer Science & Engineering (2021 - 2025)

EXPERIENCE
Microsoft India — Software Engineering Intern (Summer 2024)
Built TypeScript & React developer diagnostics tooling and Python LLM evaluation pipelines.

PROJECTS & OPEN SOURCE
- Open-source TypeScript agent workflow runner & MCP tool bridge (Docker, Node.js)
- Built low-latency RAG & speech assistant experiments in Python and PyTorch`,
    cvFileName: 'aarav-kulkarni-sample-cv.txt',
    updatedAt: new Date().toISOString(),
  },
  bits_fintech_product: {
    name: 'Diya Nair',
    email: 'diya.test@example.com',
    currentRole: 'Product Engineer (Fintech & SaaS)',
    city: 'Bengaluru',
    education: ['BITS Pilani'],
    pastCompanies: ['Flipkart', 'Freshworks'],
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Product Management', 'APIs', 'Fintech'],
    interests: ['Fintech', 'B2B SaaS', 'DevTools & Infra'],
    targetRoles: ['Product Engineer', 'Full-Stack Product Engineer', 'Product Manager'],
    preferredCities: ['Bengaluru', 'Chennai', 'Mumbai'],
    preferredStages: ['Series A', 'Series B', 'Series C+'],
    whyStartups: 'turning complex API & financial workflows into crisp, intuitive user experiences',
    rawCvText: `Diya Nair
Bengaluru | Product Engineer

EDUCATION
BITS Pilani — B.E. Computer Science

EXPERIENCE
Flipkart — Product Engineer (Payments & Checkout UX, React, TypeScript, Node.js)
Freshworks — Software Engineer Intern (B2B SaaS onboarding workflows, PostgreSQL, REST APIs)`,
    cvFileName: 'diya-nair-sample-cv.txt',
    updatedAt: new Date().toISOString(),
  },
  iitm_systems_deeptech: {
    name: 'Rohan Subramanian',
    email: 'rohan.test@example.com',
    currentRole: 'Systems & Infrastructure Engineer',
    city: 'Chennai',
    education: ['IIT Madras'],
    pastCompanies: ['Amazon', 'Ather Energy'],
    skills: ['Go', 'Rust', 'C++', 'Kubernetes', 'ClickHouse', 'Embedded Systems', 'Open Source'],
    interests: ['DevTools & Infra', 'EV & Climate', 'DeepTech & Space'],
    targetRoles: ['Backend Systems Engineer', 'Platform Engineer', 'Embedded Software Engineer'],
    preferredCities: ['Bengaluru', 'Chennai', 'Pune'],
    preferredStages: ['Seed', 'Series A', 'Series B'],
    whyStartups: 'solving hard reliability, telemetry, and physical-meets-software systems problems',
    rawCvText: `Rohan Subramanian
Chennai | Systems & Infrastructure Engineer

EDUCATION
IIT Madras — Dual Degree (B.Tech & M.Tech)

EXPERIENCE
Amazon — Software Development Engineer (Distributed Systems, Go, Kubernetes)
Ather Energy — Embedded & Telemetry Intern (C++, IoT data pipelines)`,
    cvFileName: 'rohan-subramanian-sample-cv.txt',
    updatedAt: new Date().toISOString(),
  },
};

const DEFAULT_STATE: PersistedState = {
  profile: SAMPLE_PROFILES.iit_ai_builder,
  outreach: [],
};

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function readState(): Promise<PersistedState> {
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PersistedState;
    if (!parsed.profile) return structuredClone(DEFAULT_STATE);
    return {
      profile: parsed.profile,
      outreach: Array.isArray(parsed.outreach) ? parsed.outreach : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export async function writeState(state: PersistedState): Promise<PersistedState> {
  await ensureDataDir();
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  return state;
}

export async function updateProfile(profile: UserProfile): Promise<UserProfile> {
  const state = await readState();
  state.profile = { ...profile, updatedAt: new Date().toISOString() };
  await writeState(state);
  return state.profile;
}

export async function addOrUpdateOutreach(record: OutreachRecord): Promise<OutreachRecord[]> {
  const state = await readState();
  const idx = state.outreach.findIndex((r) => r.id === record.id);
  if (idx >= 0) {
    state.outreach[idx] = record;
  } else {
    state.outreach.unshift(record);
  }
  await writeState(state);
  return state.outreach;
}

export async function addMultipleOutreach(records: OutreachRecord[]): Promise<OutreachRecord[]> {
  const state = await readState();
  state.outreach = [...records, ...state.outreach];
  await writeState(state);
  return state.outreach;
}

export async function updateMultipleOutreach(records: OutreachRecord[]): Promise<OutreachRecord[]> {
  const state = await readState();
  const updates = new Map(records.map((record) => [record.id, record]));
  state.outreach = state.outreach.map((record) => updates.get(record.id) || record);
  await writeState(state);
  return state.outreach;
}

export async function patchOutreachStatus(
  id: string,
  updates: Partial<Pick<OutreachRecord,
    | 'status'
    | 'notes'
    | 'subject'
    | 'body'
    | 'scheduledAt'
    | 'recipientEmail'
    | 'sentAt'
    | 'messageId'
    | 'failureReason'
    | 'calendarEventId'
    | 'calendarEventUrl'
    | 'recipientMode'
  >>,
): Promise<OutreachRecord | null> {
  const state = await readState();
  const item = state.outreach.find((r) => r.id === id);
  if (!item) return null;
  if (updates.status) item.status = updates.status as OutreachStatus;
  if (typeof updates.notes === 'string') item.notes = updates.notes;
  if (typeof updates.subject === 'string') item.subject = updates.subject;
  if (typeof updates.body === 'string') item.body = updates.body;
  if (typeof updates.scheduledAt === 'string') item.scheduledAt = updates.scheduledAt;
  if (typeof updates.recipientEmail === 'string') item.recipientEmail = updates.recipientEmail;
  if (typeof updates.sentAt === 'string') item.sentAt = updates.sentAt;
  if (typeof updates.messageId === 'string') item.messageId = updates.messageId;
  if (typeof updates.failureReason === 'string') item.failureReason = updates.failureReason;
  if (typeof updates.calendarEventId === 'string') item.calendarEventId = updates.calendarEventId;
  if (typeof updates.calendarEventUrl === 'string') item.calendarEventUrl = updates.calendarEventUrl;
  if (updates.recipientMode) item.recipientMode = updates.recipientMode;
  item.updatedAt = new Date().toISOString();
  await writeState(state);
  return item;
}

export async function deleteOutreach(id: string): Promise<OutreachRecord[]> {
  const state = await readState();
  state.outreach = state.outreach.filter((r) => r.id !== id);
  await writeState(state);
  return state.outreach;
}
