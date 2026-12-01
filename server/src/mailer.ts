import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Envio de e-mail por SMTP. Tudo vem de variáveis de ambiente (só no servidor):
 *   SMTP_HOST, SMTP_PORT (587 ou 465), SMTP_SECURE (true para 465),
 *   SMTP_USER, SMTP_PASS, SMTP_FROM ("Aplica PRO <nao-responda@dominio>").
 */
export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

const env = (name: string) => (process.env[name] ?? '').trim();

/** Lê a configuração; retorna null com a lista do que falta se estiver incompleta. */
export function readSmtpConfig(): { config: SmtpConfig | null; missing: string[] } {
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = process.env.SMTP_PASS ?? '';
  const port = Number(env('SMTP_PORT') || '587');
  const secureRaw = env('SMTP_SECURE').toLowerCase();
  const secure = secureRaw ? secureRaw === 'true' || secureRaw === '1' : port === 465;
  const from = env('SMTP_FROM') || user;

  const missing: string[] = [];
  if (!host) missing.push('SMTP_HOST');
  if (!user) missing.push('SMTP_USER');
  if (!pass) missing.push('SMTP_PASS');
  if (!Number.isInteger(port) || port <= 0) missing.push('SMTP_PORT (inválida)');
  if (missing.length) return { config: null, missing };

  return { config: { host, port, secure, user, pass, from }, missing };
}

export function isMailConfigured(): boolean {
  return readSmtpConfig().config !== null;
}

let cached: Transporter | null = null;

export function getTransporter(config?: SmtpConfig): Transporter {
  if (cached && !config) return cached;
  const cfg = config ?? readSmtpConfig().config;
  if (!cfg) throw new Error('SMTP não configurado');
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
  if (!config) cached = transporter;
  return transporter;
}

export async function sendMail(message: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const { config } = readSmtpConfig();
  if (!config) throw new Error('SMTP não configurado');
  await getTransporter().sendMail({ from: config.from, ...message });
}
