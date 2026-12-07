import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isDemoMode } from './demoMode.js';

interface GoogleTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface CalendarEventResponse {
  id?: string;
  htmlLink?: string;
  error?: { message?: string };
}

const TOKEN_FILE = path.resolve(process.cwd(), 'data', 'google-calendar-token.json');
const oauthStates = new Map<string, number>();

function googleCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI
    || 'http://localhost:3001/api/google-calendar/callback';
  if (!clientId || !clientSecret) {
    throw new Error('Google Calendar OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.');
  }
  return { clientId, clientSecret, redirectUri };
}

export function isGoogleCalendarConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

async function readTokens(): Promise<GoogleTokens | null> {
  try {
    const raw = await fs.readFile(TOKEN_FILE, 'utf8');
    const tokens = JSON.parse(raw) as GoogleTokens;
    return tokens.refreshToken ? tokens : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

async function writeTokens(tokens: GoogleTokens): Promise<void> {
  await fs.mkdir(path.dirname(TOKEN_FILE), { recursive: true });
  await fs.writeFile(TOKEN_FILE, JSON.stringify(tokens, null, 2), { encoding: 'utf8', mode: 0o600 });
}

export async function isGoogleCalendarConnected(): Promise<boolean> {
  return Boolean(await readTokens());
}

export function createGoogleCalendarAuthUrl(): string {
  const { clientId, redirectUri } = googleCredentials();
  const state = crypto.randomBytes(24).toString('hex');
  oauthStates.set(state, Date.now() + 10 * 60 * 1000);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.events',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function completeGoogleCalendarAuthorization(code: string, state: string): Promise<void> {
  const expiresAt = oauthStates.get(state);
  oauthStates.delete(state);
  if (!expiresAt || expiresAt < Date.now()) {
    throw new Error('Google authorization state is invalid or expired. Please reconnect.');
  }

  const { clientId, clientSecret, redirectUri } = googleCredentials();
  const existing = await readTokens();
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const result = await response.json() as TokenResponse;
  if (!response.ok || !result.access_token) {
    throw new Error(result.error_description || result.error || 'Google authorization failed.');
  }
  const refreshToken = result.refresh_token || existing?.refreshToken;
  if (!refreshToken) {
    throw new Error('Google did not return a refresh token. Reconnect and approve offline access.');
  }
  await writeTokens({
    accessToken: result.access_token,
    refreshToken,
    expiresAt: Date.now() + (result.expires_in || 3600) * 1000,
  });
}

async function getAccessToken(): Promise<string> {
  const tokens = await readTokens();
  if (!tokens) throw new Error('Google Calendar is not connected.');
  if (tokens.expiresAt > Date.now() + 60_000) return tokens.accessToken;

  const { clientId, clientSecret } = googleCredentials();
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const result = await response.json() as TokenResponse;
  if (!response.ok || !result.access_token) {
    throw new Error(result.error_description || result.error || 'Could not refresh Google Calendar access.');
  }
  const nextTokens = {
    ...tokens,
    accessToken: result.access_token,
    expiresAt: Date.now() + (result.expires_in || 3600) * 1000,
  };
  await writeTokens(nextTokens);
  return nextTokens.accessToken;
}

export async function ensureGoogleCalendarAccess(): Promise<void> {
  await getAccessToken();
}

export async function createCalendarOutreachEvent(input: {
  founderName: string;
  startupName: string;
  recipientEmail: string;
  subject: string;
  when: string;
  scheduled: boolean;
}): Promise<{ id: string; url?: string; simulated: boolean }> {
  if (isDemoMode()) {
    return { id: `demo-${crypto.randomUUID()}`, simulated: true };
  }
  const accessToken = await getAccessToken();
  const start = new Date(input.when);
  if (Number.isNaN(start.getTime())) throw new Error('Calendar event time is invalid.');
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      summary: `${input.scheduled ? 'Scheduled outreach' : 'Outreach sent'}: ${input.founderName} · ${input.startupName}`,
      description: [
        `To: ${input.recipientEmail}`,
        `Subject: ${input.subject}`,
        input.scheduled ? 'The email is queued for delivery by FoundrReach.' : 'Email sent via configured SMTP.',
      ].join('\n'),
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
      visibility: 'private',
    }),
  });
  const result = await response.json() as CalendarEventResponse;
  if (!response.ok || !result.id) {
    throw new Error(result.error?.message || 'Google Calendar event creation failed.');
  }
  return {
    id: result.id,
    url: result.htmlLink || 'https://calendar.google.com/calendar/u/0/r',
    simulated: false,
  };
}
