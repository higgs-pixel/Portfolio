import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { appendFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = (name) => (process.env[name] ?? '').trim();
const PORT = env('PORT') || 3001;
const mailgun = {
  key: env('MAILGUN_API_KEY'),
  domain: env('MAILGUN_DOMAIN'),
  to: env('CONTACT_TO'),
  url: env('MAILGUN_URL') || 'https://api.mailgun.net',
};
const missing = Object.entries({ MAILGUN_API_KEY: mailgun.key, MAILGUN_DOMAIN: mailgun.domain, CONTACT_TO: mailgun.to })
  .filter(([, value]) => !value).map(([name]) => name);
const dataDir = path.join(root, 'server', 'data');

const HINTS = {
  401: 'Check MAILGUN_API_KEY. EU accounts also need MAILGUN_URL=https://api.eu.mailgun.net',
  403: 'With a sandbox domain, CONTACT_TO must be added and confirmed under Authorized Recipients in Mailgun.',
  404: 'Check MAILGUN_DOMAIN. EU accounts also need MAILGUN_URL=https://api.eu.mailgun.net',
};

async function sendEmail({ name, email, message }) {
  if (missing.length) throw new Error(`Email is off. Missing in .env: ${missing.join(', ')}`);
  const form = new FormData();
  form.set('from', `Portfolio contact form <postmaster@${mailgun.domain}>`);
  form.set('to', mailgun.to);
  form.set('h:Reply-To', email);
  form.set('subject', `Portfolio message from ${name.replace(/\s+/g, ' ')}`);
  form.set('text', `${message}\n\n${name}\n${email}`);
  const res = await fetch(`${mailgun.url}/v3/${mailgun.domain}/messages`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`api:${mailgun.key}`).toString('base64')}` },
    body: form,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Mailgun answered ${res.status}: ${(await res.text()).slice(0, 200)} ${HINTS[res.status] ?? ''}`);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages in a short time. Try again in 15 minutes, or email directly.' },
});

const text = (v) => (typeof v === 'string' ? v.trim() : '');

app.post('/api/contact', limiter, async (req, res) => {
  const name = text(req.body?.name);
  const email = text(req.body?.email);
  const message = text(req.body?.message);

  // Hidden field that only bots fill in.
  if (text(req.body?.website)) return res.json({ ok: true });

  const fields = {};
  if (!name || name.length > 100) fields.name = 'Enter your name (up to 100 characters).';
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(email) || email.length > 200) fields.email = 'Enter a valid email address.';
  if (message.length < 10 || message.length > 4000) fields.message = 'Write a message of 10 to 4000 characters.';
  if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields.', fields });

  await mkdir(dataDir, { recursive: true });
  await appendFile(
    path.join(dataDir, 'messages.jsonl'),
    JSON.stringify({ at: new Date().toISOString(), name, email, message }) + '\n',
  );

  // The message is saved either way, but only say "sent" when the email really went out.
  try {
    await sendEmail({ name, email, message });
  } catch (err) {
    console.error('Message saved to server/data, but not emailed.', err.message);
    return res.status(502).json({ error: '' });
  }
  res.json({ ok: true });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(express.static(path.join(root, 'dist'), { index: 'index.html' }));

app.use((err, _req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'The server could not save your message.' : 'Invalid request.' });
});

app.listen(PORT, () => {
  console.log(`Server on http://localhost:${PORT} (${missing.length ? `email OFF, missing in .env: ${missing.join(', ')}` : `email on, to ${mailgun.to}`})`);
});
