import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { EmailTone, OutreachRecord, RankedMatch, UserProfile } from '../shared/types.js';
import { INDIAN_FOUNDERS, INDIAN_STARTUPS } from './data/startups.js';
import { extractFactsFromCvText, extractTextFromUpload } from './services/cvParser.js';
import { generatePersonalizedEmail } from './services/emailGenerator.js';
import { verifyDomainAndCandidates } from './services/emailVerifier.js';
import { isSmtpConfigured, sendEtherealTestBatch, sendOutreachEmail, sendSafeTestEmail } from './services/mailer.js';
import { isDemoMode } from './services/demoMode.js';
import { rankFoundersForProfile } from './services/matcher.js';
import {
  completeGoogleCalendarAuthorization,
  createCalendarOutreachEvent,
  createGoogleCalendarAuthUrl,
  ensureGoogleCalendarAccess,
  isGoogleCalendarConnected,
  isGoogleCalendarConfigured,
} from './services/googleCalendar.js';
import { processDueOutreach } from './services/scheduler.js';
import {
  SAMPLE_PROFILES,
  addMultipleOutreach,
  addOrUpdateOutreach,
  deleteOutreach,
  patchOutreachStatus,
  readState,
  updateMultipleOutreach,
  updateProfile,
} from './services/store.js';

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });
const activeBatches = new Set<string>();

const allowedOrigins = new Set([
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.APP_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean),
]);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
}));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    safeTestModeEnabled: true,
    liveSendRequiresConfirmation: true,
    startupCount: INDIAN_STARTUPS.length,
    founderCount: INDIAN_FOUNDERS.length,
  });
});

app.get('/api/integrations/status', async (_req, res) => {
  try {
    res.json({
      smtpConfigured: isSmtpConfigured(),
      googleCalendarConfigured: isGoogleCalendarConfigured(),
      googleCalendarConnected: isDemoMode() ? false : await isGoogleCalendarConnected(),
      demoMode: isDemoMode(),
      repliesTrackedManually: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load integration status.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/google-calendar/connect-url', (_req, res) => {
  try {
    res.json({ url: createGoogleCalendarAuthUrl() });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google Calendar OAuth is not configured.';
    res.status(503).json({ error: message });
  }
});

app.get('/api/google-calendar/callback', async (req, res) => {
  const { code, state, error } = req.query;
  if (typeof error === 'string') {
    res.status(400).type('text/plain').send('Google Calendar authorization was not completed.');
    return;
  }
  if (typeof code !== 'string' || typeof state !== 'string') {
    res.status(400).type('text/plain').send('Google Calendar authorization response is missing required values.');
    return;
  }
  try {
    await completeGoogleCalendarAuthorization(code, state);
    res.type('text/plain').send('Google Calendar connected. You can close this tab and return to FoundrReach.');
  } catch (authorizationError) {
    const message = authorizationError instanceof Error ? authorizationError.message : 'Google Calendar connection failed.';
    res.status(400).type('text/plain').send(message);
  }
});
app.get('/api/state', async (_req, res) => {
  const state = await readState();
  const matches = rankFoundersForProfile(state.profile);
  res.json({
    profile: state.profile,
    outreach: state.outreach,
    matches,
    startups: INDIAN_STARTUPS,
    founders: INDIAN_FOUNDERS,
    sampleKeys: Object.entries(SAMPLE_PROFILES).map(([key, p]) => ({
      key,
      name: p.name,
      currentRole: p.currentRole,
      education: p.education,
      pastCompanies: p.pastCompanies,
    })),
  });
});

app.post('/api/profile/sample/:key', async (req, res) => {
  const sample = SAMPLE_PROFILES[req.params.key];
  if (!sample) {
    res.status(404).json({ error: 'Sample profile not found' });
    return;
  }
  const saved = await updateProfile({ ...sample, updatedAt: new Date().toISOString() });
  const matches = rankFoundersForProfile(saved);
  res.json({ profile: saved, matches });
});

app.post('/api/profile/parse-cv', upload.single('file'), async (req, res) => {
  try {
    const state = await readState();
    let rawText = typeof req.body?.rawText === 'string' ? req.body.rawText : '';
    let cvFileName = state.profile.cvFileName;

    if (req.file) {
      rawText = await extractTextFromUpload(req.file.buffer, req.file.originalname, req.file.mimetype);
      cvFileName = req.file.originalname;
    }

    if (!rawText || rawText.trim().length < 20) {
      res.status(400).json({ error: 'Could not extract enough text from the CV. Please paste your CV text or try another file.' });
      return;
    }

    const extracted = extractFactsFromCvText(rawText, {
      name: req.body?.keepName === 'true' ? state.profile.name : undefined,
      email: req.body?.keepEmail === 'true' ? state.profile.email : undefined,
    });

    const nextProfile: UserProfile = {
      ...state.profile,
      name: extracted.name || state.profile.name,
      email: extracted.email || state.profile.email,
      city: extracted.city || state.profile.city,
      education: extracted.education?.length ? extracted.education : state.profile.education,
      pastCompanies: extracted.pastCompanies || [],
      skills: extracted.skills?.length ? extracted.skills : state.profile.skills,
      interests: extracted.interests?.length ? extracted.interests : state.profile.interests,
      targetRoles: extracted.targetRoles?.length ? extracted.targetRoles : state.profile.targetRoles,
      rawCvText: extracted.rawCvText || rawText,
      cvFileName,
      updatedAt: new Date().toISOString(),
    };

    const saved = await updateProfile(nextProfile);
    const matches = rankFoundersForProfile(saved);
    res.json({ profile: saved, matches });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to parse CV';
    res.status(500).json({ error: message });
  }
});

app.put('/api/profile', async (req, res) => {
  const incoming = req.body as UserProfile;
  if (!incoming || typeof incoming.name !== 'string') {
    res.status(400).json({ error: 'Invalid profile payload' });
    return;
  }
  const saved = await updateProfile(incoming);
  const matches = rankFoundersForProfile(saved);
  res.json({ profile: saved, matches });
});

app.get('/api/matches', async (_req, res) => {
  const state = await readState();
  const matches = rankFoundersForProfile(state.profile);
  res.json({ matches });
});

app.post('/api/email/verify', async (req, res) => {
  const { founderName, domain, likelyPattern } = req.body as {
    founderName?: string;
    domain?: string;
    likelyPattern?: 'first@domain' | 'first.last@domain' | 'f.last@domain' | 'firstlast@domain';
  };

  if (!founderName || !domain) {
    res.status(400).json({ error: 'founderName and domain are required' });
    return;
  }

  const report = await verifyDomainAndCandidates(founderName, domain, likelyPattern);
  res.json(report);
});

app.post('/api/email/generate', async (req, res) => {
  const { founderId, tone, useLocalOllama } = req.body as {
    founderId?: string;
    tone?: EmailTone;
    useLocalOllama?: boolean;
  };

  if (!founderId) {
    res.status(400).json({ error: 'founderId is required' });
    return;
  }

  const state = await readState();
  const matches = rankFoundersForProfile(state.profile);
  const match = matches.find((m) => m.founder.id === founderId);

  if (!match) {
    res.status(404).json({ error: 'Founder not found' });
    return;
  }

  const generated = await generatePersonalizedEmail(
    state.profile,
    match,
    tone || 'warm_common_ground',
    Boolean(useLocalOllama),
  );
  res.json(generated);
});

app.post('/api/email/test-send', async (req, res) => {
  try {
    const { founderId, subject, body, tone, testRecipientEmail } = req.body as {
      founderId?: string;
      subject?: string;
      body?: string;
      tone?: EmailTone;
      testRecipientEmail?: string;
    };

    if (!founderId || !subject || !body || !testRecipientEmail) {
      res.status(400).json({ error: 'founderId, subject, body, and testRecipientEmail are required' });
      return;
    }

    const state = await readState();
    const matches = rankFoundersForProfile(state.profile);
    const match = matches.find((m) => m.founder.id === founderId);

    if (!match) {
      res.status(404).json({ error: 'Founder not found' });
      return;
    }

    const sendResult = await sendSafeTestEmail({
      toEmail: testRecipientEmail,
      subject,
      body,
      senderName: state.profile.name,
    });

    const now = new Date().toISOString();
    const record: OutreachRecord = {
      id: crypto.randomUUID(),
      founderId: match.founder.id,
      founderName: match.founder.name,
      founderRole: match.founder.role,
      startupId: match.startup.id,
      startupName: match.startup.name,
      startupCity: match.startup.city,
      subject,
      body,
      tone: tone || 'warm_common_ground',
      status: sendResult.mode === 'demo' ? 'Demo Sent' : 'Test Sent',
      recipientMode: sendResult.mode,
      testRecipientEmail,
      previewUrl: sendResult.previewUrl,
      notes: sendResult.note,
      matchScore: match.score,
      sharedHook: match.headlineReason,
      createdAt: now,
      updatedAt: now,
      sentAt: now,
    };

    const outreach = await addOrUpdateOutreach(record);
    res.json({ sendResult, record, outreach });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Test send failed';
    res.status(400).json({ error: message });
  }
});

app.post('/api/outreach/draft', async (req, res) => {
  const { founderId, subject, body, tone, scheduledAt, recipientEmail, confirmRecipient } = req.body as {
    founderId?: string;
    subject?: string;
    body?: string;
    tone?: EmailTone;
    scheduledAt?: string;
    recipientEmail?: string;
    confirmRecipient?: boolean;
  };

  if (!founderId || !subject || !body) {
    res.status(400).json({ error: 'founderId, subject, and body are required' });
    return;
  }
  if (scheduledAt && Number.isNaN(Date.parse(scheduledAt))) {
    res.status(400).json({ error: 'scheduledAt must be a valid date and time' });
    return;
  }
  if (scheduledAt && Date.parse(scheduledAt) <= Date.now()) {
    res.status(400).json({ error: 'scheduledAt must be in the future' });
    return;
  }
  if (scheduledAt && (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail))) {
    res.status(400).json({ error: 'A valid recipientEmail is required for scheduled outreach' });
    return;
  }
  if (scheduledAt && confirmRecipient !== true) {
    res.status(400).json({ error: 'Confirm that you verified the scheduled recipient email address.' });
    return;
  }
  if (scheduledAt && !isSmtpConfigured() && !isDemoMode()) {
    res.status(503).json({ error: 'Configure SMTP in .env before scheduling live email delivery.' });
    return;
  }
  if (scheduledAt && !isDemoMode()) {
    try {
      if (!(await isGoogleCalendarConnected())) {
        res.status(409).json({ error: 'Connect Google Calendar before scheduling outreach.' });
        return;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not verify Google Calendar connection.';
      res.status(500).json({ error: message });
      return;
    }
  }

  const state = await readState();
  const matches = rankFoundersForProfile(state.profile);
  const match = matches.find((m) => m.founder.id === founderId);

  if (!match) {
    res.status(404).json({ error: 'Founder not found' });
    return;
  }

  const now = new Date().toISOString();
  const isScheduled = Boolean(scheduledAt);
  let calendarEvent: { id: string; url?: string; simulated: boolean } | undefined;
  if (isScheduled && scheduledAt && recipientEmail) {
    try {
      calendarEvent = await createCalendarOutreachEvent({
        founderName: match.founder.name,
        startupName: match.startup.name,
        recipientEmail,
        subject,
        when: scheduledAt,
        scheduled: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create the Google Calendar event.';
      res.status(502).json({ error: `Email was not scheduled: ${message}` });
      return;
    }
  }
  const record: OutreachRecord = {
    id: crypto.randomUUID(),
    founderId: match.founder.id,
    founderName: match.founder.name,
    founderRole: match.founder.role,
    startupId: match.startup.id,
    startupName: match.startup.name,
    startupCity: match.startup.city,
    subject,
    body,
    tone: tone || 'warm_common_ground',
    status: isScheduled ? 'Scheduled' : 'Drafted',
    recipientMode: isScheduled ? (isDemoMode() ? 'demo' : 'smtp_live') : 'sandbox_outbox',
    testRecipientEmail: recipientEmail || state.profile.email || 'self@test.local',
    recipientEmail: recipientEmail || undefined,
    scheduledAt: isScheduled ? scheduledAt : undefined,
    notes: isScheduled
      ? isDemoMode()
        ? `Demo delivery queued for ${new Date(scheduledAt as string).toLocaleString()}. No email or Google Calendar event will be created.`
        : `Queued for SMTP delivery at ${new Date(scheduledAt as string).toLocaleString()}. Google Calendar event created.`
      : 'Saved draft — ready for test send.',
    calendarEventId: calendarEvent?.id,
    calendarEventUrl: calendarEvent?.url,
    matchScore: match.score,
    sharedHook: match.headlineReason,
    createdAt: now,
    updatedAt: now,
  };

  const outreach = await addOrUpdateOutreach(record);
  res.json({ record, outreach });
});

app.post('/api/outreach/batch-preview', async (req, res) => {
  const { founderIds, tone } = req.body as {
    founderIds?: unknown;
    tone?: EmailTone;
  };

  if (
    !Array.isArray(founderIds) ||
    founderIds.length === 0 ||
    founderIds.length > 100 ||
    founderIds.some((id) => typeof id !== 'string')
  ) {
    res.status(400).json({ error: 'Select between 1 and 100 valid founder IDs' });
    return;
  }

  const uniqueIds = Array.from(new Set(founderIds));
  const allowedTones: EmailTone[] = ['warm_common_ground', 'builder_pitch', 'concise_direct'];
  if (tone && !allowedTones.includes(tone)) {
    res.status(400).json({ error: 'Invalid email tone' });
    return;
  }

  const state = await readState();
  const matches = rankFoundersForProfile(state.profile);
  const foundMatches = uniqueIds.map((id) => matches.find((match) => match.founder.id === id));
  if (foundMatches.some((match) => !match)) {
    res.status(404).json({ error: 'One or more selected founders were not found' });
    return;
  }
  const selectedMatches = foundMatches.filter((match): match is RankedMatch => Boolean(match));

  const selectedTone = tone || 'warm_common_ground';
  try {
    const previews = await Promise.all(selectedMatches.map(async (match) => {
      const generated = await generatePersonalizedEmail(state.profile, match, selectedTone);
      return {
        founderId: match.founder.id,
        founderName: match.founder.name,
        founderRole: match.founder.role,
        startupId: match.startup.id,
        startupName: match.startup.name,
        startupCity: match.startup.city,
        subject: generated.subject,
        body: generated.body,
        tone: selectedTone,
        matchScore: match.score,
        sharedHook: match.headlineReason,
        recipientEmailGuess: match.emailPatternGuess,
      };
    }));
    res.json({ previews });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not prepare personalized messages.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/outreach/send-sandbox-batch', async (req, res) => {
  const { recipients, testRecipientEmail, confirmSend, batchId } = req.body as {
    recipients?: unknown;
    testRecipientEmail?: unknown;
    confirmSend?: unknown;
    batchId?: unknown;
  };

  if (isDemoMode()) {
    res.status(409).json({ error: 'Set DEMO_MODE=false to use the Ethereal sandbox batch.' });
    return;
  }
  if (confirmSend !== true) {
    res.status(400).json({ error: 'Explicit sandbox-batch confirmation is required.' });
    return;
  }
  if (typeof testRecipientEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testRecipientEmail.trim())) {
    res.status(400).json({ error: 'A valid test recipient email address is required.' });
    return;
  }
  if (typeof batchId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(batchId)) {
    res.status(400).json({ error: 'A valid batch ID is required.' });
    return;
  }
  if (!Array.isArray(recipients) || recipients.length === 0 || recipients.length > 100) {
    res.status(400).json({ error: 'Select between 1 and 100 recipients.' });
    return;
  }
  const entries = recipients as Array<{
    founderId?: unknown;
    subject?: unknown;
    body?: unknown;
    tone?: unknown;
  }>;
  const invalidEntry = entries.some((entry) =>
    typeof entry.founderId !== 'string'
    || typeof entry.subject !== 'string'
    || !entry.subject.trim()
    || entry.subject.length > 200
    || typeof entry.body !== 'string'
    || !entry.body.trim()
    || entry.body.length > 20_000
    || (entry.tone !== 'warm_common_ground' && entry.tone !== 'builder_pitch' && entry.tone !== 'concise_direct'),
  );
  if (invalidEntry) {
    res.status(400).json({ error: 'Every sandbox recipient needs a subject and message.' });
    return;
  }
  if (activeBatches.has(batchId)) {
    res.status(409).json({ error: 'This sandbox batch is already being processed.' });
    return;
  }

  activeBatches.add(batchId);
  try {
    const state = await readState();
    const matches = rankFoundersForProfile(state.profile);
    const resolved = entries.map((entry) => ({
      entry,
      match: matches.find((match) => match.founder.id === entry.founderId),
    }));
    if (resolved.some((item) => !item.match)) {
      res.status(404).json({ error: 'One or more selected founders were not found.' });
      return;
    }

    const batchHash = crypto.createHash('sha256').update(JSON.stringify(entries.map((entry) => ({
      founderId: entry.founderId,
      subject: (entry.subject as string).trim(),
      body: (entry.body as string).trim(),
      tone: entry.tone,
      testRecipientEmail: testRecipientEmail.trim().toLowerCase(),
    })))).digest('hex');

    const existingBatch = state.outreach.filter((record) => record.batchId === batchId);
    if (existingBatch.length > 0) {
      if (existingBatch.some((record) => record.batchHash !== batchHash)) {
        res.status(409).json({ error: 'This batch ID was already used with different sandbox content.' });
        return;
      }
      res.json({
        records: existingBatch,
        outreach: state.outreach,
        sentCount: existingBatch.filter((record) => record.status === 'Test Sent').length,
        failedCount: existingBatch.filter((record) => record.status === 'Failed').length,
        pendingCount: 0,
      });
      return;
    }

    const records: OutreachRecord[] = resolved.map(({ entry, match }) => {
      if (!match) throw new Error('One or more selected founders were not found.');
      const now = new Date().toISOString();
      return {
        id: crypto.randomUUID(),
        founderId: match.founder.id,
        founderName: match.founder.name,
        founderRole: match.founder.role,
        startupId: match.startup.id,
        startupName: match.startup.name,
        startupCity: match.startup.city,
        subject: (entry.subject as string).trim(),
        body: (entry.body as string).trim(),
        tone: entry.tone as EmailTone,
        status: 'Sending',
        recipientMode: 'ethereal_test',
        testRecipientEmail: testRecipientEmail.trim(),
        recipientEmail: testRecipientEmail.trim(),
        notes: 'Submitting to the Ethereal sandbox.',
        matchScore: match.score,
        sharedHook: match.headlineReason,
        createdAt: now,
        updatedAt: now,
        batchId,
        batchHash,
      };
    });
    await addMultipleOutreach(records);

    try {
      const results = await sendEtherealTestBatch(records.map((record) => ({
        toEmail: testRecipientEmail.trim(),
        subject: record.subject,
        body: record.body,
        senderName: state.profile.name,
      })));
      results.forEach((result, index) => {
        const record = records[index];
        if (result instanceof Error) {
          record.status = 'Failed';
          record.failureReason = result.message;
          record.notes = `Sandbox delivery failed: ${result.message}`;
        } else {
          record.status = 'Test Sent';
          record.recipientMode = result.mode;
          record.previewUrl = result.previewUrl;
          record.sentAt = new Date().toISOString();
          record.messageId = result.messageId;
          record.notes = result.note;
        }
        record.updatedAt = new Date().toISOString();
      });
    } catch (sendError) {
      const detail = sendError instanceof Error ? sendError.message : 'Ethereal sandbox setup failed.';
      records.forEach((record) => {
        record.status = 'Failed';
        record.failureReason = detail;
        record.notes = `Ethereal sandbox setup failed: ${detail}`;
        record.updatedAt = new Date().toISOString();
      });
    }

    await updateMultipleOutreach(records);

    const finalState = await readState();
    res.json({
      records,
      outreach: finalState.outreach,
      sentCount: records.filter((record) => record.status === 'Test Sent').length,
      failedCount: records.filter((record) => record.status === 'Failed').length,
      pendingCount: 0,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Sandbox batch failed unexpectedly.';
    if (!res.headersSent) res.status(500).json({ error: message });
  } finally {
    activeBatches.delete(batchId);
  }
});

app.post('/api/outreach/send-batch', async (req, res) => {
  const { recipients, confirmSend, batchId } = req.body as {
    recipients?: unknown;
    confirmSend?: unknown;
    batchId?: unknown;
  };
  if (confirmSend !== true) {
    res.status(400).json({ error: 'Explicit batch-send confirmation is required.' });
    return;
  }
  if (!Array.isArray(recipients) || recipients.length === 0 || recipients.length > 100) {
    res.status(400).json({ error: 'Select between 1 and 100 recipients.' });
    return;
  }
  if (typeof batchId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(batchId)) {
    res.status(400).json({ error: 'A valid batch ID is required.' });
    return;
  }
  if (recipients.some((entry) => !entry || typeof entry !== 'object' || Array.isArray(entry))) {
    res.status(400).json({ error: 'Each batch recipient must be an object.' });
    return;
  }
  const entries = recipients as Array<{
    founderId?: unknown;
    recipientEmail?: unknown;
    subject?: unknown;
    body?: unknown;
    confirmedRecipient?: unknown;
    tone?: unknown;
  }>;
  const invalidEntry = entries.some((entry) =>
    typeof entry.founderId !== 'string'
    || typeof entry.recipientEmail !== 'string'
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.recipientEmail)
    || entry.recipientEmail.length > 254
    || typeof entry.subject !== 'string'
    || !entry.subject.trim()
    || entry.subject.length > 200
    || typeof entry.body !== 'string'
    || !entry.body.trim()
    || entry.body.length > 20_000
    || entry.confirmedRecipient !== true
    || (entry.tone !== 'warm_common_ground' && entry.tone !== 'builder_pitch' && entry.tone !== 'concise_direct'),
  );
  if (invalidEntry) {
    res.status(400).json({ error: 'Every recipient needs a verified address, message, and individual confirmation.' });
    return;
  }
  const normalizedEmails = entries.map((entry) => (entry.recipientEmail as string).trim().toLowerCase());
  if (new Set(normalizedEmails).size !== normalizedEmails.length) {
    res.status(400).json({ error: 'Each recipient address must be unique in the batch.' });
    return;
  }
  if (!isSmtpConfigured() && !isDemoMode()) {
    res.status(503).json({ error: 'Configure SMTP in .env before sending real email.' });
    return;
  }
  if (!isDemoMode()) {
    try {
      if (!(await isGoogleCalendarConnected())) {
        res.status(409).json({ error: 'Connect Google Calendar before sending tracked live outreach.' });
        return;
      }
      await ensureGoogleCalendarAccess();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not verify Google Calendar connection.';
      res.status(500).json({ error: message });
      return;
    }
  }

  if (activeBatches.has(batchId)) {
    res.status(409).json({ error: 'This batch is already being processed. Check the Tracker shortly before retrying.' });
    return;
  }
  activeBatches.add(batchId);
  try {
  const state = await readState();
  const batchHash = crypto.createHash('sha256').update(JSON.stringify(entries.map((entry) => ({
    founderId: entry.founderId,
    recipientEmail: (entry.recipientEmail as string).trim().toLowerCase(),
    subject: (entry.subject as string).trim(),
    body: (entry.body as string).trim(),
    tone: entry.tone,
  })))).digest('hex');
  const existingBatch = state.outreach.filter((record) => record.batchId === batchId);
  if (existingBatch.length > 0) {
    if (existingBatch.some((record) => record.batchHash !== batchHash)) {
      res.status(409).json({ error: 'This batch ID was already used with different message content.' });
      return;
    }
    const activeSend = existingBatch.some((record) =>
      record.status === 'Sending' && Date.now() - Date.parse(record.updatedAt) <= 5 * 60 * 1000,
    );
    if (activeSend) {
      res.status(409).json({ error: 'This batch is already being processed. Check the Tracker shortly before retrying.' });
      return;
    }
    for (const record of existingBatch) {
      if (record.status === 'Sending') {
        await patchOutreachStatus(record.id, {
          status: 'Failed',
          failureReason: 'Delivery outcome is unknown after an interrupted request; check the sender mailbox before retrying.',
          notes: 'Delivery outcome is unknown after an interrupted request. Check the sender mailbox before retrying.',
        });
      }
    }
  }
  const knownRecipients = new Set(existingBatch.map((record) =>
    `${record.founderId}:${(record.recipientEmail || '').trim().toLowerCase()}`,
  ));
  const unrecordedEntries = entries.filter((entry) =>
    !knownRecipients.has(`${entry.founderId}:${(entry.recipientEmail as string).trim().toLowerCase()}`),
  );
  const matches = rankFoundersForProfile(state.profile);
  const resolved = unrecordedEntries.map((entry) => ({
    entry,
    match: matches.find((match) => match.founder.id === entry.founderId),
  }));
  if (resolved.some((item) => !item.match)) {
    res.status(404).json({ error: 'One or more selected founders were not found.' });
    return;
  }

  for (const { entry, match } of resolved) {
    if (!match) continue;
    const recipientEmail = (entry.recipientEmail as string).trim();
    const now = new Date().toISOString();
    const record: OutreachRecord = {
      id: crypto.randomUUID(),
      founderId: match.founder.id,
      founderName: match.founder.name,
      founderRole: match.founder.role,
      startupId: match.startup.id,
      startupName: match.startup.name,
      startupCity: match.startup.city,
      subject: (entry.subject as string).trim(),
      body: (entry.body as string).trim(),
      tone: entry.tone as EmailTone,
      status: 'Sending',
      recipientMode: isDemoMode() ? 'demo' : 'smtp_live',
      testRecipientEmail: recipientEmail,
      recipientEmail,
      notes: 'Individually confirmed and submitted to SMTP.',
      matchScore: match.score,
      sharedHook: match.headlineReason,
      createdAt: now,
      updatedAt: now,
      batchId,
      batchHash,
    };
    await addOrUpdateOutreach(record);
    try {
      const sendResult = await sendOutreachEmail({
        toEmail: recipientEmail,
        subject: record.subject,
        body: record.body,
        senderName: state.profile.name,
      });
      record.status = sendResult.simulated ? 'Demo Sent' : 'Sent';
      record.sentAt = new Date().toISOString();
      record.messageId = sendResult.messageId;
      record.notes = sendResult.simulated
        ? `Demo mode: email delivery simulated at ${record.sentAt}; no email was sent.`
        : `SMTP accepted the message at ${record.sentAt}. This does not confirm final delivery.`;
      if (isDemoMode() || await isGoogleCalendarConnected()) {
        try {
          const event = await createCalendarOutreachEvent({
            founderName: record.founderName,
            startupName: record.startupName,
            recipientEmail,
            subject: record.subject,
            when: record.sentAt,
            scheduled: false,
          });
          record.calendarEventId = event.id;
          record.calendarEventUrl = event.url;
          if (event.simulated) record.notes += ' Calendar event was simulated; nothing was added to Google Calendar.';
        } catch (calendarError) {
          const detail = calendarError instanceof Error ? calendarError.message : 'Calendar event creation failed.';
          record.notes += ` Calendar event error: ${detail}`;
        }
      }
    } catch (sendError) {
      const detail = sendError instanceof Error ? sendError.message : 'SMTP delivery failed.';
      record.status = 'Failed';
      record.failureReason = detail;
      record.notes = `SMTP delivery failed: ${detail}`;
    }
    record.updatedAt = new Date().toISOString();
    await addOrUpdateOutreach(record);
  }

  const finalState = await readState();
  const finalBatch = finalState.outreach.filter((record) => record.batchId === batchId);
  res.json({
    records: finalBatch,
    outreach: finalState.outreach,
    sentCount: finalBatch.filter((record) => record.status === 'Sent' || record.status === 'Demo Sent').length,
    failedCount: finalBatch.filter((record) => record.status === 'Failed').length,
    pendingCount: Math.max(0, entries.length - finalBatch.length)
      + finalBatch.filter((record) => record.status === 'Sending').length,
  });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Batch sending failed unexpectedly.';
    if (!res.headersSent) res.status(500).json({ error: message });
  } finally {
    activeBatches.delete(batchId);
  }
});

app.patch('/api/outreach/:id', async (req, res) => {
  const updated = await patchOutreachStatus(req.params.id, req.body);
  if (!updated) {
    res.status(404).json({ error: 'Outreach item not found' });
    return;
  }
  const state = await readState();
  res.json({ record: updated, outreach: state.outreach });
});

app.delete('/api/outreach/:id', async (req, res) => {
  const outreach = await deleteOutreach(req.params.id);
  res.json({ outreach });
});

// Serve built Vite SPA if dist exists
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, () => {
  console.log(`FoundrReach India API running on http://localhost:${PORT}`);
});

const schedulerTimer = setInterval(() => {
  void processDueOutreach().catch((error: unknown) => {
    console.error('Scheduled outreach processing failed:', error);
  });
}, 15_000);
schedulerTimer.unref();
void processDueOutreach().catch((error: unknown) => {
  console.error('Initial scheduled outreach processing failed:', error);
});
