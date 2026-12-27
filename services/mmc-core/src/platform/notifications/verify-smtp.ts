import 'dotenv/config';
import nodemailer from 'nodemailer';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

const host = required('MMC_SMTP_HOST');
const port = Number(process.env.MMC_SMTP_PORT ?? 465);
const secure = process.env.MMC_SMTP_SECURE !== 'false';
const user = required('MMC_SMTP_USER');
const password = required('MMC_SMTP_PASSWORD');

const transport = nodemailer.createTransport({
  host,
  port: Number.isFinite(port) ? port : 465,
  secure,
  requireTLS: process.env.MMC_SMTP_REQUIRE_TLS !== 'false',
  auth: { user, pass: password },
});

try {
  await transport.verify();
  process.stdout.write('SMTP connection and authentication verified. No message was sent.\n');
} finally {
  transport.close?.();
}
