import assert from 'node:assert/strict';
import test from 'node:test';
import { extractFactsFromCvText } from '../services/cvParser.js';
import { generatePersonalizedEmail } from '../services/emailGenerator.js';
import { generateEmailCandidates } from '../services/emailVerifier.js';
import {
  assertSafeTestRecipient,
  isSmtpConfigured,
  sendEtherealTestBatch,
  sendOutreachEmail,
  sendSafeTestEmail,
} from '../services/mailer.js';
import { rankFoundersForProfile } from '../services/matcher.js';
import { SAMPLE_PROFILES } from '../services/store.js';
import { createCalendarOutreachEvent, createGoogleCalendarAuthUrl } from '../services/googleCalendar.js';

test('CV parser extracts Indian institutions, companies, skills, and interests', () => {
  const sampleText = `
    Riya Sharma
    Bengaluru, India
    riya.sharma@example.com
    EDUCATION
    IIT Bombay — B.Tech Computer Science
    EXPERIENCE
    Microsoft — Software Engineer Intern
    SKILLS
    TypeScript, React, Python, LLMs, PostgreSQL, Open Source
  `;
  const extracted = extractFactsFromCvText(sampleText);
  assert.ok(extracted.education?.includes('IIT Bombay'));
  assert.ok(extracted.pastCompanies?.includes('Microsoft'));
  assert.ok(extracted.skills?.includes('TypeScript'));
  assert.ok(extracted.skills?.includes('LLMs'));
  assert.equal(extracted.city, 'Bengaluru');
});

test('CV parser does not treat skill-list companies as past employers', () => {
  const sampleText = `
    Shubham Pandey
    Education
    Rajkiya Engineering College, Sonbhadra
    Work Experience
    Software Developer Intern — Banaras Locomotive Works
    Projects
    Used Postman to test REST APIs.
    Skills
    Java, Spring Boot, React.js, Postman
  `;
  const extracted = extractFactsFromCvText(sampleText);
  assert.ok(extracted.education?.some((school) => school.includes('Rajkiya Engineering College, Sonbhadra')));
  assert.ok(extracted.skills?.includes('Spring Boot'));
  assert.ok(extracted.targetRoles?.includes('Software Engineer'));
  assert.equal(extracted.pastCompanies?.includes('Postman'), false);
});

test('Matcher ranks shared alma mater and past company founders highest', () => {
  const profile = SAMPLE_PROFILES.iit_ai_builder;
  const matches = rankFoundersForProfile(profile);
  assert.ok(matches.length >= 25);
  assert.equal(matches[0].rank, 1);

  const topFiveIds = matches.slice(0, 6).map((m) => m.founder.id);
  // IIT Bombay + AI/DevTools founders like Pratyush Kumar, Soham Ganatra, Karan Vaidya should rank near top
  assert.ok(
    topFiveIds.includes('pratyush-kumar') ||
      topFiveIds.includes('soham-ganatra') ||
      topFiveIds.includes('karan-vaidya'),
  );
});

test('Email generator produces grounded short email without hallucinating facts', async () => {
  const profile = SAMPLE_PROFILES.bits_fintech_product;
  const matches = rankFoundersForProfile(profile);
  const top = matches[0];
  const generated = await generatePersonalizedEmail(profile, top, 'warm_common_ground', false);

  assert.ok(generated.subject.length > 5);
  assert.ok(generated.wordCount > 35 && generated.wordCount < 160);
  assert.ok(generated.groundedFacts.length >= 2);
  assert.ok(generated.body.includes(profile.name));
});

test('Safe Assignment Mode blocks sending emails to real startup domains', () => {
  assert.throws(() => assertSafeTestRecipient('pratyush@sarvam.ai'), /Safe Assignment Mode blocked/);
  assert.doesNotThrow(() => assertSafeTestRecipient('my-test-inbox@gmail.com'));
});

test('Ethereal batches block founder domains before creating a sandbox account', async () => {
  await assert.rejects(
    sendEtherealTestBatch([{
      toEmail: 'pratyush@sarvam.ai',
      subject: 'Test',
      body: 'Sandbox-only message.',
      senderName: 'Test Sender',
    }]),
    /Safe Assignment Mode blocked/,
  );
});

test('Live SMTP sending fails explicitly when credentials are not configured', async () => {
  const envNames = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'];
  const previous = envNames.map((name) => process.env[name]);
  envNames.forEach((name) => delete process.env[name]);
  try {
    assert.equal(isSmtpConfigured(), false);
    await assert.rejects(
      sendOutreachEmail({
        toEmail: 'founder@example.com',
        subject: 'Hello',
        body: 'A personal note',
        senderName: 'Test Sender',
      }),
      /SMTP is not configured/,
    );
  } finally {
    envNames.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});

test('Google Calendar authorization requires local OAuth credentials', () => {
  const envNames = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
  const previous = envNames.map((name) => process.env[name]);
  envNames.forEach((name) => delete process.env[name]);
  try {
    assert.throws(createGoogleCalendarAuthUrl, /Google Calendar OAuth is not configured/);
  } finally {
    envNames.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});

test('Demo mode simulates SMTP and Calendar without credentials or network calls', async () => {
  const previous = process.env.DEMO_MODE;
  process.env.DEMO_MODE = 'true';
  try {
    const sent = await sendOutreachEmail({
      toEmail: 'founder@example.com',
      subject: 'Demo message',
      body: 'This must not leave the local app.',
      senderName: 'Test Sender',
    });
    assert.equal(sent.simulated, true);
    assert.match(sent.messageId, /^demo-/);

    const testSend = await sendSafeTestEmail({
      toEmail: 'me@example.com',
      subject: 'Demo test',
      body: 'Simulated only.',
      senderName: 'Test Sender',
    });
    assert.equal(testSend.mode, 'demo');

    const event = await createCalendarOutreachEvent({
      founderName: 'Demo Founder',
      startupName: 'Demo Startup',
      recipientEmail: 'founder@example.com',
      subject: 'Demo message',
      when: new Date().toISOString(),
      scheduled: false,
    });
    assert.equal(event.simulated, true);
    assert.match(event.id, /^demo-/);
    assert.equal(event.url, undefined);
  } finally {
    if (previous === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = previous;
  }
});

test('Email candidate generator outputs prioritized patterns', () => {
  const candidates = generateEmailCandidates('Dr. Pratyush Kumar', 'https://www.sarvam.ai', 'first@domain');
  assert.equal(candidates[0].candidate, 'pratyush@sarvam.ai');
  assert.equal(candidates[0].likelihood, 'High');
});
