import { createHash, randomBytes } from 'crypto';
import { Router } from 'express';
import type { Pool } from 'pg';
import { isAdminEmail, toUserRole } from './admin.js';
import { clearAuthCookie } from './auth.js';
import { isValidEmail, normalizeEmail } from './email.js';
import { passwordResetEmail } from './emailTemplates.js';
import { isMailConfigured, sendMail } from './mailer.js';
import { getPasswordValidationMessage } from './password.js';
import { clearFailedLogins, forgotPasswordRateLimiter, sensitiveRouteLimiter } from './rateLimits.js';
import { hashPassword } from './userProvisioning.js';

const EXPIRES_MINUTES = 30;
/** Intervalo mínimo entre dois e-mails para a mesma conta. */
const RESEND_SECONDS = 60;

const INVALID_LINK = 'Este link é inválido ou já expirou. Peça um novo.';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Endereço público do app. Vem só da configuração: usar o Host da requisição
 * permitiria a um terceiro fazer o link do e-mail apontar para o site dele.
 */
function publicAppUrl(): string {
  const url =
    process.env.APP_URL?.trim() || process.env.CORS_ORIGIN?.trim() || 'http://localhost:3000';
  return url.replace(/\/+$/, '');
}

async function sendResetLink(pool: Pool, email: string): Promise<void> {
  // A conta administrativa não é recuperável por e-mail (o endereço pode nem ser
  // uma caixa real); a senha dela é trocada com ADMIN_PASSWORD_RESET.
  if (isAdminEmail(email)) {
    console.warn('[auth/forgot-password] Pedido ignorado para a conta administrativa.');
    return;
  }

  const found = await pool.query(
    'SELECT id, business_name FROM users WHERE email = $1 AND COALESCE(is_active, TRUE)',
    [email],
  );
  const user = found.rows[0] as { id: string; business_name: string } | undefined;
  if (!user) return;

  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const saved = await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, email, created_at, expires_at)
     VALUES ($1, $2, $3, NOW(), NOW() + make_interval(mins => $4))
     ON CONFLICT (user_id) DO UPDATE
       SET token_hash = EXCLUDED.token_hash, email = EXCLUDED.email,
           created_at = EXCLUDED.created_at, expires_at = EXCLUDED.expires_at
       WHERE password_reset_tokens.created_at < NOW() - make_interval(secs => $5)`,
    [user.id, tokenHash, email, EXPIRES_MINUTES, RESEND_SECONDS],
  );
  if (saved.rowCount === 0) return;

  try {
    await sendMail({
      to: email,
      ...passwordResetEmail({
        name: user.business_name,
        // No fragmento (#) o token não vai para logs de servidor nem para o Referer.
        resetUrl: `${publicAppUrl()}/redefinir-senha#token=${token}`,
        expiresInMinutes: EXPIRES_MINUTES,
      }),
    });
  } catch (e) {
    // Sem e-mail não há link: libera um novo pedido imediatamente.
    await pool.query('DELETE FROM password_reset_tokens WHERE token_hash = $1', [tokenHash]);
    throw e;
  }
}

export function createPasswordResetRouter(pool: Pool): Router {
  const router = Router();

  router.post('/forgot-password', forgotPasswordRateLimiter, (req, res) => {
    const { email } = (req.body ?? {}) as { email?: unknown };
    if (typeof email !== 'string' || !isValidEmail(email)) {
      res.status(400).json({ error: 'Informe um e-mail válido' });
      return;
    }
    if (!isMailConfigured()) {
      console.error('[auth/forgot-password] SMTP não configurado.');
      res.status(503).json({
        error: 'A recuperação de senha está indisponível no momento. Tente mais tarde.',
      });
      return;
    }

    // Responde antes de consultar o banco: conteúdo e tempo iguais, exista a conta ou não.
    res.json({ ok: true });
    sendResetLink(pool, normalizeEmail(email)).catch((e) => {
      console.error('[auth/forgot-password]', e);
    });
  });

  router.post('/reset-password', sensitiveRouteLimiter, async (req, res) => {
    const { token, password } = (req.body ?? {}) as { token?: unknown; password?: unknown };
    if (typeof token !== 'string' || !token || token.length > 200) {
      res.status(400).json({ error: INVALID_LINK });
      return;
    }
    const passwordError = getPasswordValidationMessage(typeof password === 'string' ? password : '');
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }

    try {
      const tokenHash = hashToken(token);
      const valid = await pool.query(
        'SELECT 1 FROM password_reset_tokens WHERE token_hash = $1 AND expires_at > NOW()',
        [tokenHash],
      );
      if (valid.rowCount === 0) {
        res.status(400).json({ error: INVALID_LINK });
        return;
      }

      const passwordHash = await hashPassword(password as string);
      if (!passwordHash) {
        res.status(400).json({ error: 'Senha inválida' });
        return;
      }

      // Consome o token e troca a senha num único comando: uso único mesmo com
      // dois envios simultâneos.
      const result = await pool.query(
        `WITH used AS (
           DELETE FROM password_reset_tokens
           WHERE token_hash = $1 AND expires_at > NOW()
           RETURNING user_id, email
         )
         UPDATE users u SET password_hash = $2, password_changed_at = NOW()
         FROM used
         WHERE u.id = used.user_id AND u.email = used.email AND COALESCE(u.is_active, TRUE)
         RETURNING u.email, u.role`,
        [tokenHash, passwordHash],
      );
      if (result.rowCount === 0) {
        res.status(400).json({ error: INVALID_LINK });
        return;
      }

      const row = result.rows[0] as { email: string; role: string };
      clearFailedLogins(row.email);
      clearAuthCookie(res);
      res.json({ role: toUserRole(row.role) });
    } catch (e) {
      console.error('[auth/reset-password]', e);
      res.status(500).json({ error: 'Erro ao redefinir a senha. Tente novamente.' });
    }
  });

  return router;
}
