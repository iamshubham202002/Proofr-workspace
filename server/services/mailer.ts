import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { INDIAN_STARTUPS } from '../data/startups.js';
import { isDemoMode } from './demoMode.js';

export interface TestSendInput {
  toEmail: string;
  subject: string;
  body: string;
  senderName: string;
}

export interface TestSendResult {
  mode: 'ethereal_test' | 'custom_smtp_self' | 'sandbox_outbox' | 'demo';
  deliveredTo: string;
  messageId: string;
  previewUrl?: string;
  note: string;
}

const STARTUP_DOMAINS = new Set(INDIAN_STARTUPS.map((s) => s.domain.toLowerCase()));

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createSmtpTransporter() {
  if (!isSmtpConfigured()) {
    throw new Error('SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env.');
  }
  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SMTP_PORT must be a valid TCP port.');
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 45_000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendOutreachEmail(input: TestSendInput): Promise<{
  messageId: string;
  response: string;
  simulated: boolean;
}> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.toEmail.trim())) {
    throw new Error('A valid recipient email address is required for live outreach.');
  }
  if (!input.subject.trim() || !input.body.trim()) {
    throw new Error('A subject and message body are required for live outreach.');
  }
  if (isDemoMode()) {
    return {
      messageId: `demo-${randomUUID()}@foundrreach.local`,
      response: 'Demo mode: no email was sent.',
      simulated: true,
    };
  }
  const info = await createSmtpTransporter().sendMail({
    from: `"${input.senderName}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to: input.toEmail,
    subject: input.subject,
    text: input.body,
  });
  if (info.accepted.length === 0 || info.rejected.length > 0) {
    throw new Error(info.response || 'SMTP server rejected the recipient.');
  }
  return { messageId: info.messageId, response: info.response, simulated: false };
}

export function assertSafeTestRecipient(toEmail: string): void {
  const trimmed = toEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    throw new Error('Please provide a valid test email address.');
  }
  const domain = trimmed.split('@')[1];
  if (STARTUP_DOMAINS.has(domain)) {
    throw new Error(
      `Safe Assignment Mode blocked sending to @${domain}. Per the assignment rules, do not send emails to real founders — enter your own test email address instead.`,
    );
  }
}

export async function sendSafeTestEmail(input: TestSendInput): Promise<TestSendResult> {
  assertSafeTestRecipient(input.toEmail);

  if (isDemoMode()) {
    return {
      mode: 'demo',
      deliveredTo: input.toEmail,
      messageId: `demo-${randomUUID()}@foundrreach.local`,
      note: 'Demo mode: this test email was simulated; no message was sent.',
    };
  }

  const hasCustomSmtp =
    Boolean(process.env.SMTP_HOST) &&
    Boolean(process.env.SMTP_USER) &&
    Boolean(process.env.SMTP_PASS);

  if (hasCustomSmtp) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: input.toEmail,
      subject: `[Test Send] ${input.subject}`,
      text: input.body,
    });

    return {
      mode: 'custom_smtp_self',
      deliveredTo: input.toEmail,
      messageId: info.messageId,
      note: 'Sent via configured self-test SMTP server.',
    };
  }

  // Try zero-config Ethereal SMTP test inbox (returns real inspectable web preview URL)
  try {
    const testAccount = await Promise.race([
      nodemailer.createTestAccount(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Ethereal timeout')), 5000)),
    ]);

    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    const info = await transporter.sendMail({
      from: `"${input.senderName} (FoundrReach Test)" <${testAccount.user}>`,
      to: input.toEmail,
      subject: `[Test Send] ${input.subject}`,
      text: input.body,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    return {
      mode: 'ethereal_test',
      deliveredTo: input.toEmail,
      messageId: info.messageId,
      previewUrl,
      note: previewUrl
        ? 'Delivered to zero-config Ethereal SMTP sandbox. Open the Preview URL to inspect the rendered MIME email.'
        : 'Delivered to Ethereal SMTP sandbox.',
    };
  } catch {
    // Offline/firewall fallback: Local Sandbox Outbox
    return {
      mode: 'sandbox_outbox',
      deliveredTo: input.toEmail,
      messageId: `sandbox-${Date.now()}@foundrreach.local`,
      note: 'Captured in Local Sandbox Outbox (offline / SMTP-sandbox fallback). Zero real emails were dispatched.',
    };
  }
}

export async function sendEtherealTestEmail(input: TestSendInput): Promise<TestSendResult> {
  assertSafeTestRecipient(input.toEmail);

  try {
    const testAccount = await Promise.race([
      nodemailer.createTestAccount(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Ethereal timeout')), 5000)),
    ]);

    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    const info = await transporter.sendMail({
      from: `"${input.senderName} (FoundrReach Test)" <${testAccount.user}>`,
      to: input.toEmail,
      subject: `[Test Send] ${input.subject}`,
      text: input.body,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    return {
      mode: 'ethereal_test',
      deliveredTo: input.toEmail,
      messageId: info.messageId,
      previewUrl,
      note: previewUrl
        ? 'Delivered to zero-config Ethereal SMTP sandbox. Open the Preview URL to inspect the rendered MIME email.'
        : 'Delivered to Ethereal SMTP sandbox.',
    };
  } catch {
    return {
      mode: 'sandbox_outbox',
      deliveredTo: input.toEmail,
      messageId: `sandbox-${Date.now()}@foundrreach.local`,
      note: 'Captured in Local Sandbox Outbox (offline / SMTP-sandbox fallback). Zero real emails were dispatched.',
    };
  }
}

export async function sendEtherealTestBatch(
  inputs: TestSendInput[],
): Promise<Array<TestSendResult | Error>> {
  for (const input of inputs) {
    assertSafeTestRecipient(input.toEmail);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.toEmail.trim())) {
      throw new Error('A valid test recipient email address is required.');
    }
    if (!input.subject.trim() || !input.body.trim()) {
      throw new Error('A subject and message body are required for sandbox email.');
    }
  }

  const testAccount = await Promise.race([
    nodemailer.createTestAccount(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Ethereal account setup timed out.')), 5000)),
  ]);
  const transporter = nodemailer.createTransport({
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
    pool: true,
    maxConnections: 4,
    maxMessages: inputs.length,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  const results: Array<TestSendResult | Error> = new Array(inputs.length);
  let nextIndex = 0;
  const sendNext = async (): Promise<void> => {
    const index = nextIndex++;
    if (index >= inputs.length) return;
    const input = inputs[index];
    try {
      const info = await transporter.sendMail({
        from: `"${input.senderName} (FoundrReach Test)" <${testAccount.user}>`,
        to: input.toEmail,
        subject: `[Test Send] ${input.subject}`,
        text: input.body,
      });
      const previewUrl = nodemailer.getTestMessageUrl({ ...info, pending: [] }) || undefined;
      results[index] = {
        mode: 'ethereal_test',
        deliveredTo: input.toEmail,
        messageId: info.messageId,
        previewUrl,
        note: previewUrl
          ? 'Delivered to zero-config Ethereal SMTP sandbox. Open the Preview URL to inspect the rendered MIME email.'
          : 'Delivered to Ethereal SMTP sandbox.',
      };
    } catch (error) {
      results[index] = error instanceof Error ? error : new Error('Ethereal sandbox delivery failed.');
    }
    await sendNext();
  };

  try {
    await Promise.all(Array.from(
      { length: Math.min(4, inputs.length) },
      () => sendNext(),
    ));
  } finally {
    transporter.close();
  }

  return results;
}
