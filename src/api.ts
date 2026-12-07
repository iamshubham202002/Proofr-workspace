import {
  EmailTone,
  EmailVerificationReport,
  FounderRecord,
  GeneratedEmail,
  OutreachRecord,
  OutreachStatus,
  RankedMatch,
  StartupRecord,
  UserProfile,
} from '../shared/types';

export interface SamplePersonaSummary {
  key: string;
  name: string;
  currentRole: string;
  education: string[];
  pastCompanies: string[];
}

export interface AppStateResponse {
  profile: UserProfile;
  outreach: OutreachRecord[];
  matches: RankedMatch[];
  startups: StartupRecord[];
  founders: FounderRecord[];
  sampleKeys: SamplePersonaSummary[];
}

export interface IntegrationStatus {
  smtpConfigured: boolean;
  googleCalendarConfigured: boolean;
  googleCalendarConnected: boolean;
  demoMode: boolean;
  repliesTrackedManually: boolean;
}

export interface BatchEmailPreview {
  founderId: string;
  founderName: string;
  founderRole: string;
  startupId: string;
  startupName: string;
  startupCity: string;
  subject: string;
  body: string;
  tone: EmailTone;
  matchScore: number;
  sharedHook: string;
  recipientEmailGuess: string;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchAppState(): Promise<AppStateResponse> {
  const res = await fetch('/api/state');
  return handleJson<AppStateResponse>(res);
}

export async function loadSamplePersona(key: string): Promise<{ profile: UserProfile; matches: RankedMatch[] }> {
  const res = await fetch(`/api/profile/sample/${encodeURIComponent(key)}`, { method: 'POST' });
  return handleJson(res);
}

export async function uploadOrParseCv(formData: FormData): Promise<{ profile: UserProfile; matches: RankedMatch[] }> {
  const res = await fetch('/api/profile/parse-cv', {
    method: 'POST',
    body: formData,
  });
  return handleJson(res);
}

export async function saveProfile(profile: UserProfile): Promise<{ profile: UserProfile; matches: RankedMatch[] }> {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  return handleJson(res);
}

export async function verifyFounderEmailDomain(
  founderName: string,
  domain: string,
  likelyPattern?: FounderRecord['likelyPattern'],
): Promise<EmailVerificationReport> {
  const res = await fetch('/api/email/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ founderName, domain, likelyPattern }),
  });
  return handleJson(res);
}

export async function generateEmailDraft(
  founderId: string,
  tone: EmailTone,
  useLocalOllama = false,
): Promise<GeneratedEmail> {
  const res = await fetch('/api/email/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ founderId, tone, useLocalOllama }),
  });
  return handleJson(res);
}

export async function sendTestEmail(payload: {
  founderId: string;
  subject: string;
  body: string;
  tone: EmailTone;
  testRecipientEmail: string;
}): Promise<{
  sendResult: {
    mode: 'ethereal_test' | 'custom_smtp_self' | 'sandbox_outbox' | 'demo';
    deliveredTo: string;
    messageId: string;
    previewUrl?: string;
    note: string;
  };
  record: OutreachRecord;
  outreach: OutreachRecord[];
}> {
  const res = await fetch('/api/email/test-send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function saveOutreachDraft(payload: {
  founderId: string;
  subject: string;
  body: string;
  tone: EmailTone;
  scheduledAt?: string;
  recipientEmail?: string;
  confirmRecipient?: boolean;
}): Promise<{ record: OutreachRecord; outreach: OutreachRecord[] }> {
  const res = await fetch('/api/outreach/draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchIntegrationStatus(): Promise<IntegrationStatus> {
  const res = await fetch('/api/integrations/status');
  return handleJson<IntegrationStatus>(res);
}

export async function fetchGoogleCalendarConnectUrl(): Promise<{ url: string }> {
  const res = await fetch('/api/google-calendar/connect-url');
  return handleJson(res);
}

export async function previewPersonalizedBatch(payload: {
  founderIds: string[];
  tone: EmailTone;
}): Promise<{ previews: BatchEmailPreview[] }> {
  const res = await fetch('/api/outreach/batch-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function sendPersonalizedBatch(payload: {
  batchId: string;
  confirmSend: true;
  recipients: Array<{
    founderId: string;
    recipientEmail: string;
    subject: string;
    body: string;
    tone: EmailTone;
    confirmedRecipient: boolean;
  }>;
}): Promise<{
  records: OutreachRecord[];
  outreach: OutreachRecord[];
  sentCount: number;
  failedCount: number;
  pendingCount: number;
}> {
  const res = await fetch('/api/outreach/send-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function sendEtherealSandboxBatch(payload: {
  batchId: string;
  testRecipientEmail: string;
  confirmSend: true;
  recipients: Array<{
    founderId: string;
    subject: string;
    body: string;
    tone: EmailTone;
  }>;
}): Promise<{
  records: OutreachRecord[];
  outreach: OutreachRecord[];
  sentCount: number;
  failedCount: number;
  pendingCount: number;
}> {
  const res = await fetch('/api/outreach/send-sandbox-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function updateOutreachRecord(
  id: string,
  updates: {
    status?: OutreachStatus;
    notes?: string;
    subject?: string;
    body?: string;
    scheduledAt?: string;
    recipientEmail?: string;
  },
): Promise<{ record: OutreachRecord; outreach: OutreachRecord[] }> {
  const res = await fetch(`/api/outreach/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return handleJson(res);
}

export async function deleteOutreachRecord(id: string): Promise<{ outreach: OutreachRecord[] }> {
  const res = await fetch(`/api/outreach/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return handleJson(res);
}
