import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import type { PoolClient } from 'pg';
import helmet from 'helmet';
import {
  clearAuthCookie,
  getTokenFromRequest,
  setAuthCookie,
  signAuthToken,
  verifyAuthToken,
} from './auth.js';
import {
  ensureAdminUser,
  getUserRole,
  mapUserWithRole,
  userIsAdmin,
} from './admin.js';
import { ensureDatabase, pool, waitForDb } from './db.js';
import { isValidEmail, normalizeEmail } from './email.js';
import { getHealthReport, handleHealthRequest, renderStatusPageHtml } from './healthStatus.js';
import { runMigrations } from './migrate.js';
import { createPasswordResetRouter } from './passwordReset.js';
import {
  clearFailedLogins,
  isAccountLocked,
  loginRateLimiter,
  registerFailedLogin,
  registerRateLimiter,
} from './rateLimits.js';
import { seedUserData } from './seed/seedUser.js';
import { resolveCatalogUserId } from './catalog.js';
import { createAdminRouter } from './adminRoutes.js';
import { lookupSupplierForProduct } from './supplierRoutes.js';
import { fetchActivePromotionForToday } from './promotionRoutes.js';
import {
  QUOTE_TERMS_DEFAULTS,
  mapBudget,
  mapFinancial,
  sanitizeQuoteTerms,
  sanitizePaymentTerms,
} from './budgetMappers.js';
import { createApplicatorUser } from './userProvisioning.js';
import { createClientUser } from './clientProvisioning.js';
import { createClientRouter } from './clientRoutes.js';
import { createApplicatorRouter } from './applicatorRoutes.js';
import { createSupplierSelfRouter } from './supplierPortal.js';
import type { ClientProfileInput } from './clientProfileData.js';
import {
  mapProfileRow,
  profileDbParams,
  PROFILE_UPSERT_SQL,
  type ProfileAddressInput,
} from './profileData.js';

const SALT_ROUNDS = 10;

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  app.set('trust proxy', 1);
  if (CORS_ORIGIN.startsWith('http://localhost')) {
    console.warn(
      '[security] CORS_ORIGIN aponta para localhost em produção. Defina a URL pública real para evitar problemas de cookie/CORS.',
    );
  }
}

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

app.use(
  (
    err: Error & { type?: string; status?: number },
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    if (err.type === 'entity.too.large') {
      res.status(413).json({
        error:
          'Os dados enviados são grandes demais. Reduza o tamanho da foto/logo e tente novamente.',
      });
      return;
    }
    next(err);
  },
);

const MAX_PROFILE_PHOTO_LENGTH = 280_000;

function sendAuthResponse(res: Response, userRow: Record<string, unknown>, status = 200) {
  const user = mapUserWithRole(userRow);
  const token = signAuthToken(user.id);
  setAuthCookie(res, token);
  res.status(status).json({ user });
}

function num(value: unknown): number {
  return Number(value);
}

function parseWidthsFromDetails(details?: string): number[] {
  if (!details) return [];
  const match = details.match(/Larguras dispon[ií]veis:\s*([^•]+)/i);
  if (!match?.[1]) return [];
  return match[1]
    .split(';')
    .map((part) => parseFloat(part.replace(/[^\d.,]/g, '').replace(',', '.')))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function parseRollLengthsFromDetails(details?: string): number[] {
  if (!details) return [];
  const match = details.match(/Comprimento do rolo:\s*([^•]+)/i);
  if (!match?.[1]) return [];
  return match[1]
    .split(';')
    .map((part) => parseFloat(part.replace(/[^\d.,]/g, '').replace(',', '.')))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function parseNumericJsonArray(value: unknown): number[] {
  if (Array.isArray(value)) {
    return value.map(num).filter((n) => Number.isFinite(n) && n > 0);
  }
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map(num).filter((n) => Number.isFinite(n) && n > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function mapMaterial(row: Record<string, unknown>) {
  const details = (row.details as string) || undefined;
  const widthsFromDetails = parseWidthsFromDetails(details);
  const lengthsFromDetails = parseRollLengthsFromDetails(details);

  const rollWidthsM = (() => {
    const fromCol = parseNumericJsonArray(row.roll_widths_m);
    if (fromCol.length > 0) return fromCol;
    if (widthsFromDetails.length > 0) return widthsFromDetails;
    if (row.roll_width_m != null) return [num(row.roll_width_m)];
    return undefined;
  })();

  const rollLengthsM = (() => {
    const fromCol = parseNumericJsonArray(row.roll_lengths_m);
    if (fromCol.length > 0) return fromCol;
    if (lengthsFromDetails.length > 0) return lengthsFromDetails;
    if (row.roll_length_m != null) return [num(row.roll_length_m)];
    return undefined;
  })();

  const rollWidthM =
    row.roll_width_m != null
      ? num(row.roll_width_m)
      : rollWidthsM && rollWidthsM.length > 0
        ? Math.max(...rollWidthsM)
        : undefined;
  const rollLengthM =
    row.roll_length_m != null
      ? num(row.roll_length_m)
      : rollLengthsM && rollLengthsM.length > 0
        ? Math.max(...rollLengthsM)
        : undefined;

  return {
    id: row.id as string,
    name: row.name as string,
    brand: row.brand as string,
    pricePerM2: num(row.price_per_m2),
    type: row.type as string,
    line: row.line as string,
    colorTexture: row.color_texture as string,
    durability: row.durability as string,
    applicationDifficulty:
      row.application_difficulty != null ? num(row.application_difficulty) : undefined,
    recommendedFor: (row.recommended_for as string[]) || [],
    details,
    rollWidthM,
    rollLengthM,
    rollWidthsM,
    rollLengthsM,
  };
}

function materialRollDbParams(m: Record<string, unknown>) {
  const widths = Array.isArray(m.rollWidthsM)
    ? (m.rollWidthsM as unknown[]).map(num).filter((n) => n > 0)
    : [];
  const lengths = Array.isArray(m.rollLengthsM)
    ? (m.rollLengthsM as unknown[]).map(num).filter((n) => n > 0)
    : [];
  return {
    rollWidthM: m.rollWidthM ?? null,
    rollLengthM: m.rollLengthM ?? null,
    rollWidthsM: widths.length > 0 ? JSON.stringify(widths) : null,
    rollLengthsM: lengths.length > 0 ? JSON.stringify(lengths) : null,
  };
}

function mapVehicle(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    make: row.make as string,
    model: row.model as string,
    year: row.year as string,
    size: row.size as string,
    partMeasurements: normalizePartMeasurements(
      row.part_measurements as Record<string, { width: number; length: number; name?: string }>,
    ),
  };
}

function normalizePartMeasurements(
  measurements: Record<string, { width: number; length: number; name?: string }> | null | undefined,
) {
  if (!measurements || typeof measurements !== 'object') return {};
  return Object.fromEntries(
    Object.entries(measurements).map(([id, m]) => [
      id,
      {
        width: Number(m.width) || 0,
        length: Number(m.length) || 0,
        ...(typeof m.name === 'string' && m.name.trim() ? { name: m.name.trim() } : {}),
      },
    ]),
  );
}

function mapAppliance(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    make: row.make as string,
    model: row.model as string,
    type: row.type as string,
    width: num(row.width),
    height: num(row.height),
    depth: num(row.depth),
  };
}

async function requireUser(req: Request, res: Response, next: NextFunction) {
  const token = getTokenFromRequest(req.cookies, req.header('authorization'));
  if (!token) {
    res.status(401).json({ error: 'Usuário não autenticado' });
    return;
  }
  let payload: ReturnType<typeof verifyAuthToken>;
  try {
    payload = verifyAuthToken(token);
  } catch {
    res.status(401).json({ error: 'Sessão inválida ou expirada' });
    return;
  }
  try {
    // Redefinir a senha derruba as sessões abertas antes dela.
    const revoked = await pool.query(
      `SELECT 1 FROM users
       WHERE id = $1 AND FLOOR(EXTRACT(EPOCH FROM password_changed_at)) > $2`,
      [payload.sub, payload.iat ?? 0],
    );
    if (revoked.rows.length > 0) {
      res.status(401).json({ error: 'Sessão inválida ou expirada' });
      return;
    }
  } catch (e) {
    console.error('[auth] Falha ao validar a sessão', e);
    res.status(503).json({ error: 'Serviço indisponível. Tente novamente em instantes.' });
    return;
  }
  req.userId = payload.sub;
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: 'Usuário não autenticado' });
    return;
  }
  const admin = await userIsAdmin(pool, req.userId);
  if (!admin) {
    res.status(403).json({ error: 'Acesso restrito ao administrador' });
    return;
  }
  next();
}

/** Bloqueia contas de cliente final nas rotas de oficina (catálogo, orçamentos, perfil). */
async function requireApplicator(req: Request, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: 'Usuário não autenticado' });
    return;
  }
  const role = await getUserRole(pool, req.userId);
  if (role !== 'applicator') {
    res.status(403).json({ error: 'Acesso restrito a contas de aplicador' });
    return;
  }
  next();
}

/** Espelho do anterior: rotas da área do cliente não aceitam conta de aplicador. */
async function requireClient(req: Request, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: 'Usuário não autenticado' });
    return;
  }
  const role = await getUserRole(pool, req.userId);
  if (role !== 'client') {
    res.status(403).json({ error: 'Acesso restrito a contas de cliente' });
    return;
  }
  next();
}

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

app.get('/api/health', (req, res) => handleHealthRequest(req, res, pool));

app.get('/api/suppliers/lookup', requireUser, requireApplicator, async (req, res) => {
  const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
  const line = typeof req.query.line === 'string' ? req.query.line.trim() : '';
  if (!brand || !line) {
    res.status(400).json({ error: 'Parâmetros brand e line são obrigatórios' });
    return;
  }
  try {
    const supplier = await lookupSupplierForProduct(pool, brand, line);
    if (!supplier) {
      res.status(404).json({ error: 'Nenhum fornecedor encontrado para este produto' });
      return;
    }
    res.json(supplier);
  } catch (e) {
    console.error('[suppliers/lookup]', e);
    res.status(500).json({ error: 'Erro ao buscar fornecedor' });
  }
});

app.get('/api/promotions/active', requireUser, requireApplicator, async (_req, res) => {
  try {
    const promotion = await fetchActivePromotionForToday(pool);
    res.json(promotion);
  } catch (e) {
    console.error('[promotions/active]', e);
    res.status(500).json({ error: 'Erro ao carregar promoção' });
  }
});

app.use('/api/admin', requireUser, requireAdmin, createAdminRouter(pool));
app.use('/api/client', requireUser, requireClient, createClientRouter(pool));
app.use('/api/applicator', requireUser, requireApplicator, createApplicatorRouter(pool));
// Área do fornecedor: o próprio router exige papel 'supplier' e resolve o cadastro pela conta logada.
app.use('/api/supplier', requireUser, createSupplierSelfRouter(pool));

app.get('/status', async (req, res) => {
  const report = await getHealthReport(pool);
  const httpStatus = report.database === 'connected' ? 200 : 503;
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  const baseUrl = process.env.APP_URL || `${proto}://${host}`;
  res.status(httpStatus).type('html').send(renderStatusPageHtml(report, baseUrl));
});

app.post('/api/auth/register', registerRateLimiter, async (req, res) => {
  const { businessName, email, password, profile } = req.body as {
    businessName?: string;
    email?: string;
    password?: string;
    profile?: ProfileAddressInput & {
      fullName?: string;
      experienceYears?: number;
      areasOfExpertise?: string[];
      photoUrl?: string;
      documentsUrls?: string[];
    };
  };

  let client: PoolClient | undefined;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const result = await createApplicatorUser(client, {
      businessName: businessName || '',
      email: email || '',
      password: password || '',
      profile: profile || {},
      createdBy: null,
    });

    if (!result.ok) {
      await client.query('ROLLBACK');
      const message =
        result.status === 409
          ? 'Não foi possível concluir o cadastro com este e-mail.'
          : result.error;
      res.status(result.status).json({ error: message });
      return;
    }

    await client.query('COMMIT');
    sendAuthResponse(
      res,
      {
        id: result.id,
        email: result.email,
        business_name: result.businessName,
        role: 'applicator',
      },
      201,
    );
  } catch (e) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* transação já encerrada */
      }
    }
    console.error('[auth/register]', e);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro ao criar conta. Tente novamente em instantes.' });
    }
  } finally {
    client?.release();
  }
});

app.post('/api/auth/client/register', registerRateLimiter, async (req, res) => {
  const { email, password, profile } = req.body as {
    email?: string;
    password?: string;
    profile?: ClientProfileInput;
  };

  let client: PoolClient | undefined;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const result = await createClientUser(client, {
      email: email || '',
      password: password || '',
      profile: profile || {},
    });

    if (result.ok === false) {
      await client.query('ROLLBACK');
      const { status, error } = result;
      const message =
        status === 409 ? 'Não foi possível concluir o cadastro com este e-mail.' : error;
      res.status(status).json({ error: message });
      return;
    }

    await client.query('COMMIT');
    sendAuthResponse(
      res,
      {
        id: result.id,
        email: result.email,
        business_name: result.fullName,
        role: 'client',
      },
      201,
    );
  } catch (e) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* transação já encerrada */
      }
    }
    console.error('[auth/client/register]', e);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro ao criar conta. Tente novamente em instantes.' });
    }
  } finally {
    client?.release();
  }
});

app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'E-mail e senha são obrigatórios' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(401).json({ error: 'E-mail ou senha incorretos' });
    return;
  }

  const normalizedEmail = normalizeEmail(email);

  const lockedUntil = isAccountLocked(normalizedEmail);
  if (lockedUntil) {
    const minutes = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60000));
    res.status(429).json({
      error: `Conta temporariamente bloqueada após muitas tentativas. Tente novamente em ${minutes} min.`,
    });
    return;
  }

  const result = await pool.query(
    `SELECT id, email, business_name, password_hash, role,
            COALESCE(is_active, TRUE) AS is_active
     FROM users WHERE email = $1`,
    [normalizedEmail],
  );

  if (result.rows.length === 0) {
    registerFailedLogin(normalizedEmail);
    res.status(401).json({ error: 'E-mail ou senha incorretos' });
    return;
  }

  const row = result.rows[0];
  if (row.is_active === false) {
    res.status(403).json({
      error: 'Conta desativada. Entre em contato com a administração da rede.',
    });
    return;
  }
  if (!row.password_hash) {
    res.status(401).json({ error: 'E-mail ou senha incorretos' });
    return;
  }

  const valid = await bcrypt.compare(password, row.password_hash as string);
  if (!valid) {
    registerFailedLogin(normalizedEmail);
    res.status(401).json({ error: 'E-mail ou senha incorretos' });
    return;
  }

  clearFailedLogins(normalizedEmail);
  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [row.id]);
  sendAuthResponse(res, row);
});

app.use('/api/auth', createPasswordResetRouter(pool));

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  res.status(204).send();
});

app.get('/api/auth/me', requireUser, async (req, res) => {
  const result = await pool.query(
    'SELECT id, email, business_name, role FROM users WHERE id = $1',
    [req.userId],
  );
  if (result.rows.length === 0) {
    res.status(404).json({ error: 'Usuário não encontrado' });
    return;
  }
  res.json({ user: mapUserWithRole(result.rows[0]) });
});

/** Parâmetro JSONB das condições de pagamento (null quando não há nada). */
function jsonPaymentTerms(value: unknown): string | null {
  const terms = sanitizePaymentTerms(value);
  return terms ? JSON.stringify(terms) : null;
}

app.get('/api/financial-settings', requireUser, requireApplicator, async (req, res) => {
  const result = await pool.query('SELECT * FROM financial_settings WHERE user_id = $1', [
    req.userId,
  ]);
  if (result.rows.length === 0) {
    res.json({
      hourlyRate: 50,
      profitMarginPercentage: 30,
      taxPercentage: 6,
      fixedCosts: 1500,
      ...QUOTE_TERMS_DEFAULTS,
    });
    return;
  }
  res.json(mapFinancial(result.rows[0]));
});

app.put('/api/financial-settings', requireUser, requireApplicator, async (req, res) => {
  const s = req.body;
  const terms = sanitizeQuoteTerms(s && typeof s === 'object' ? s : {});
  // Campo ausente (tela antiga ainda aberta) mantém o valor salvo; null = não mexe.
  const sent = (key: string) => s && typeof s === 'object' && s[key] !== undefined;
  await pool.query(
    `INSERT INTO financial_settings (
       user_id, hourly_rate, profit_margin_percentage, tax_percentage, fixed_costs, payment_terms,
       quote_validity_days, warranty_months, execution_terms, extra_terms
     )
     VALUES (
       $1,$2,$3,$4,$5,$6,
       COALESCE($7::int, ${QUOTE_TERMS_DEFAULTS.quoteValidityDays}),
       COALESCE($8::int, ${QUOTE_TERMS_DEFAULTS.warrantyMonths}),
       COALESCE($9::text, '${QUOTE_TERMS_DEFAULTS.executionTerms}'),
       COALESCE($10::text, '')
     )
     ON CONFLICT (user_id) DO UPDATE SET
       hourly_rate = EXCLUDED.hourly_rate,
       profit_margin_percentage = EXCLUDED.profit_margin_percentage,
       tax_percentage = EXCLUDED.tax_percentage,
       fixed_costs = EXCLUDED.fixed_costs,
       payment_terms = EXCLUDED.payment_terms,
       quote_validity_days = COALESCE($7::int, financial_settings.quote_validity_days),
       warranty_months = COALESCE($8::int, financial_settings.warranty_months),
       execution_terms = COALESCE($9::text, financial_settings.execution_terms),
       extra_terms = COALESCE($10::text, financial_settings.extra_terms)`,
    [
      req.userId,
      s.hourlyRate,
      s.profitMarginPercentage,
      s.taxPercentage,
      s.fixedCosts,
      jsonPaymentTerms(s.paymentTerms),
      sent('quoteValidityDays') ? terms.quoteValidityDays : null,
      sent('warrantyMonths') ? terms.warrantyMonths : null,
      sent('executionTerms') ? terms.executionTerms : null,
      sent('extraTerms') ? terms.extraTerms : null,
    ],
  );
  res.json({ ok: true });
});

app.get('/api/materials', requireUser, requireApplicator, async (_req, res) => {
  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    const result = await pool.query('SELECT * FROM materials WHERE user_id = $1 ORDER BY name', [
      catalogUserId,
    ]);
    res.json(result.rows.map(mapMaterial));
  } catch (e) {
    console.error('[catalog/materials]', e);
    res.status(503).json({ error: 'Catálogo de materiais indisponível.' });
  }
});

app.put('/api/materials', requireUser, requireAdmin, async (req, res) => {
  const materials = (req.body.materials || []) as Record<string, unknown>[];
  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    await client.query('DELETE FROM materials WHERE user_id = $1', [catalogUserId]);
    for (const m of materials) {
      const roll = materialRollDbParams(m);
      await client.query(
        `INSERT INTO materials (
          user_id, id, name, brand, price_per_m2, type, line, color_texture,
          durability, application_difficulty, recommended_for, details, roll_width_m, roll_length_m,
          roll_widths_m, roll_lengths_m
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [
          catalogUserId,
          m.id,
          m.name,
          m.brand,
          m.pricePerM2,
          m.type,
          m.line,
          m.colorTexture,
          m.durability,
          m.applicationDifficulty ?? null,
          m.recommendedFor || [],
          m.details ?? null,
          roll.rollWidthM,
          roll.rollLengthM,
          roll.rollWidthsM,
          roll.rollLengthsM,
        ],
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).json({ error: 'Erro ao salvar materiais' });
  } finally {
    client.release();
  }
});

/** Reajuste de preço de vários materiais de uma vez; os demais ficam intactos. */
app.patch('/api/materials/prices', requireUser, requireAdmin, async (req, res) => {
  const updates = (Array.isArray(req.body.updates) ? req.body.updates : []) as {
    id?: unknown;
    pricePerM2?: unknown;
  }[];
  const valid = updates.filter(
    (u) => typeof u.id === 'string' && Number.isFinite(Number(u.pricePerM2)) && Number(u.pricePerM2) >= 0,
  );
  if (valid.length === 0 || valid.length !== updates.length) {
    res.status(400).json({ error: 'Informe materiais e preços válidos' });
    return;
  }

  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    let updated = 0;
    for (const u of valid) {
      const result = await client.query(
        'UPDATE materials SET price_per_m2 = $1 WHERE user_id = $2 AND id = $3',
        [Number(u.pricePerM2), catalogUserId, u.id],
      );
      updated += result.rowCount ?? 0;
    }
    await client.query('COMMIT');
    res.json({ updated });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('[materials/prices]', e);
    res.status(500).json({ error: 'Erro ao atualizar preços' });
  } finally {
    client.release();
  }
});

/** Cria ou atualiza um único material, sem regravar o catálogo inteiro. */
app.put('/api/materials/:id', requireUser, requireAdmin, async (req, res) => {
  const m = (req.body.material || {}) as Record<string, unknown>;
  const name = String(m.name ?? '').trim();
  const brand = String(m.brand ?? '').trim();
  const pricePerM2 = Number(m.pricePerM2);
  if (!name || !brand || !Number.isFinite(pricePerM2) || pricePerM2 < 0) {
    res.status(400).json({ error: 'Informe nome, marca e um preço válido' });
    return;
  }

  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    const roll = materialRollDbParams(m);
    const result = await pool.query(
      `INSERT INTO materials (
        user_id, id, name, brand, price_per_m2, type, line, color_texture,
        durability, application_difficulty, recommended_for, details, roll_width_m, roll_length_m,
        roll_widths_m, roll_lengths_m
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      ON CONFLICT (user_id, id) DO UPDATE SET
        name = EXCLUDED.name, brand = EXCLUDED.brand, price_per_m2 = EXCLUDED.price_per_m2,
        type = EXCLUDED.type, line = EXCLUDED.line, color_texture = EXCLUDED.color_texture,
        durability = EXCLUDED.durability, application_difficulty = EXCLUDED.application_difficulty,
        recommended_for = EXCLUDED.recommended_for, details = EXCLUDED.details,
        roll_width_m = EXCLUDED.roll_width_m, roll_length_m = EXCLUDED.roll_length_m,
        roll_widths_m = EXCLUDED.roll_widths_m, roll_lengths_m = EXCLUDED.roll_lengths_m
      RETURNING *`,
      [
        catalogUserId,
        req.params.id,
        name,
        brand,
        pricePerM2,
        m.type,
        String(m.line ?? '').trim(),
        String(m.colorTexture ?? '').trim(),
        m.durability ?? '',
        m.applicationDifficulty ?? null,
        m.recommendedFor || [],
        m.details ?? null,
        roll.rollWidthM,
        roll.rollLengthM,
        roll.rollWidthsM,
        roll.rollLengthsM,
      ],
    );
    res.json(mapMaterial(result.rows[0]));
  } catch (e) {
    console.error('[materials/:id]', e);
    res.status(500).json({ error: 'Erro ao salvar material' });
  }
});

app.delete('/api/materials/:id', requireUser, requireAdmin, async (req, res) => {
  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    await pool.query('DELETE FROM materials WHERE user_id = $1 AND id = $2', [
      catalogUserId,
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (e) {
    console.error('[materials/:id delete]', e);
    res.status(500).json({ error: 'Erro ao excluir material' });
  }
});

app.post('/api/materials/import', requireUser, requireAdmin, async (req, res) => {
  const incoming = (req.body.materials || []) as Record<string, unknown>[];
  if (!Array.isArray(incoming) || incoming.length === 0) {
    res.status(400).json({ error: 'Nenhum material para importar' });
    return;
  }

  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    for (const m of incoming) {
      const brand = String(m.brand ?? '').trim();
      const name = String(m.name ?? '').trim();
      if (!brand || !name) continue;

      const existing = await client.query(
        `SELECT id FROM materials
         WHERE user_id = $1
           AND LOWER(TRIM(brand)) = LOWER(TRIM($2))
           AND LOWER(TRIM(name)) = LOWER(TRIM($3))`,
        [catalogUserId, brand, name],
      );

      if (existing.rows.length > 0) {
        const roll = materialRollDbParams(m);
        await client.query(
          `UPDATE materials
           SET price_per_m2 = $1, type = $2, line = $3, color_texture = $4,
               durability = $5, application_difficulty = $6, recommended_for = $7, details = $8,
               brand = $9, name = $10, roll_width_m = $11, roll_length_m = $12,
               roll_widths_m = $13, roll_lengths_m = $14
           WHERE user_id = $15 AND id = $16`,
          [
            m.pricePerM2,
            m.type,
            m.line,
            m.colorTexture,
            m.durability,
            m.applicationDifficulty ?? null,
            m.recommendedFor || [],
            m.details ?? null,
            brand,
            name,
            roll.rollWidthM,
            roll.rollLengthM,
            roll.rollWidthsM,
            roll.rollLengthsM,
            catalogUserId,
            existing.rows[0].id,
          ],
        );
      } else {
        const id = String(m.id ?? crypto.randomUUID());
        const roll = materialRollDbParams(m);
        await client.query(
          `INSERT INTO materials (
            user_id, id, name, brand, price_per_m2, type, line, color_texture,
            durability, application_difficulty, recommended_for, details, roll_width_m, roll_length_m,
            roll_widths_m, roll_lengths_m
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
          [
            catalogUserId,
            id,
            name,
            brand,
            m.pricePerM2,
            m.type,
            m.line,
            m.colorTexture,
            m.durability,
            m.applicationDifficulty ?? null,
            m.recommendedFor || [],
            m.details ?? null,
            roll.rollWidthM,
            roll.rollLengthM,
            roll.rollWidthsM,
            roll.rollLengthsM,
          ],
        );
      }
    }
    await client.query('COMMIT');

    const result = await pool.query('SELECT * FROM materials WHERE user_id = $1 ORDER BY name', [
      catalogUserId,
    ]);
    res.json(result.rows.map(mapMaterial));
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).json({ error: 'Erro ao importar materiais' });
  } finally {
    client.release();
  }
});

app.get('/api/vehicles', requireUser, requireApplicator, async (_req, res) => {
  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    const result = await pool.query('SELECT * FROM vehicles WHERE user_id = $1 ORDER BY make, model', [
      catalogUserId,
    ]);
    res.json(result.rows.map(mapVehicle));
  } catch (e) {
    console.error('[catalog/vehicles]', e);
    res.status(503).json({ error: 'Base de veículos indisponível.' });
  }
});

app.put('/api/vehicles', requireUser, requireAdmin, async (req, res) => {
  const vehicles = (req.body.vehicles || []) as Record<string, unknown>[];
  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    await client.query('DELETE FROM vehicles WHERE user_id = $1', [catalogUserId]);
    for (const v of vehicles) {
      await client.query(
        `INSERT INTO vehicles (user_id, id, make, model, year, size, part_measurements)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [catalogUserId, v.id, v.make, v.model, v.year, v.size, JSON.stringify(v.partMeasurements || {})],
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Erro ao salvar veículos' });
  } finally {
    client.release();
  }
});

/** Cria ou atualiza um único veículo, sem regravar a base inteira. */
app.put('/api/vehicles/:id', requireUser, requireAdmin, async (req, res) => {
  const v = (req.body.vehicle || {}) as Record<string, unknown>;
  const make = String(v.make ?? '').trim();
  const model = String(v.model ?? '').trim();
  const year = String(v.year ?? '').trim();
  if (!make || !model || !year) {
    res.status(400).json({ error: 'Informe fabricante, modelo e ano' });
    return;
  }

  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    const partMeasurements = normalizePartMeasurements(
      (v.partMeasurements as Record<string, { width: number; length: number; name?: string }>) || {},
    );
    const result = await pool.query(
      `INSERT INTO vehicles (user_id, id, make, model, year, size, part_measurements)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (user_id, id) DO UPDATE SET
         make = EXCLUDED.make, model = EXCLUDED.model, year = EXCLUDED.year,
         size = EXCLUDED.size, part_measurements = EXCLUDED.part_measurements
       RETURNING *`,
      [catalogUserId, req.params.id, make, model, year, v.size, JSON.stringify(partMeasurements)],
    );
    res.json(mapVehicle(result.rows[0]));
  } catch (e) {
    console.error('[vehicles/:id]', e);
    res.status(500).json({ error: 'Erro ao salvar veículo' });
  }
});

app.delete('/api/vehicles/:id', requireUser, requireAdmin, async (req, res) => {
  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    await pool.query('DELETE FROM vehicles WHERE user_id = $1 AND id = $2', [
      catalogUserId,
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (e) {
    console.error('[vehicles/:id delete]', e);
    res.status(500).json({ error: 'Erro ao excluir veículo' });
  }
});

app.post('/api/vehicles/import', requireUser, requireAdmin, async (req, res) => {
  const incoming = (req.body.vehicles || []) as Record<string, unknown>[];
  if (!Array.isArray(incoming) || incoming.length === 0) {
    res.status(400).json({ error: 'Nenhum veículo para importar' });
    return;
  }

  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    for (const v of incoming) {
      const make = String(v.make ?? '').trim();
      const model = String(v.model ?? '').trim();
      const year = String(v.year ?? '').trim();
      if (!make || !model || !year) continue;

      const existing = await client.query(
        `SELECT id, part_measurements FROM vehicles
         WHERE user_id = $1
           AND LOWER(TRIM(make)) = LOWER(TRIM($2))
           AND LOWER(TRIM(model)) = LOWER(TRIM($3))
           AND LOWER(TRIM(year)) = LOWER(TRIM($4))`,
        [catalogUserId, make, model, year],
      );

      const partMeasurements = normalizePartMeasurements({
        ...(typeof existing.rows[0]?.part_measurements === 'object' && existing.rows[0]?.part_measurements !== null
          ? (existing.rows[0].part_measurements as Record<string, { width: number; length: number; name?: string }>)
          : {}),
        ...((v.partMeasurements as Record<string, { width: number; length: number; name?: string }>) || {}),
      });

      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE vehicles
           SET make = $1, model = $2, year = $3, size = $4, part_measurements = $5
           WHERE user_id = $6 AND id = $7`,
          [make, model, year, v.size, JSON.stringify(partMeasurements), catalogUserId, existing.rows[0].id],
        );
      } else {
        const id = String(v.id ?? crypto.randomUUID());
        await client.query(
          `INSERT INTO vehicles (user_id, id, make, model, year, size, part_measurements)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            catalogUserId,
            id,
            make,
            model,
            year,
            v.size,
            JSON.stringify(
              normalizePartMeasurements(
                (v.partMeasurements as Record<string, { width: number; length: number; name?: string }>) || {},
              ),
            ),
          ],
        );
      }
    }
    await client.query('COMMIT');

    const result = await pool.query('SELECT * FROM vehicles WHERE user_id = $1 ORDER BY make, model', [
      catalogUserId,
    ]);
    res.json(result.rows.map(mapVehicle));
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).json({ error: 'Erro ao importar veículos' });
  } finally {
    client.release();
  }
});

app.get('/api/appliances', requireUser, requireApplicator, async (_req, res) => {
  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    const result = await pool.query('SELECT * FROM appliances WHERE user_id = $1 ORDER BY make', [
      catalogUserId,
    ]);
    res.json(result.rows.map(mapAppliance));
  } catch (e) {
    console.error('[catalog/appliances]', e);
    res.status(503).json({ error: 'Base de eletros indisponível.' });
  }
});

app.put('/api/appliances', requireUser, requireAdmin, async (req, res) => {
  const appliances = (req.body.appliances || []) as Record<string, unknown>[];
  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    await client.query('DELETE FROM appliances WHERE user_id = $1', [catalogUserId]);
    for (const a of appliances) {
      await client.query(
        `INSERT INTO appliances (user_id, id, make, model, type, width, height, depth)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [catalogUserId, a.id, a.make, a.model, a.type, a.width, a.height, a.depth],
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Erro ao salvar eletrodomésticos' });
  } finally {
    client.release();
  }
});

/** Cria ou atualiza um único eletrodoméstico, sem regravar a base inteira. */
app.put('/api/appliances/:id', requireUser, requireAdmin, async (req, res) => {
  const a = (req.body.appliance || {}) as Record<string, unknown>;
  const make = String(a.make ?? '').trim();
  const model = String(a.model ?? '').trim();
  const type = String(a.type ?? '').trim();
  const dims = [a.width, a.height, a.depth].map(Number);
  if (!make || !model || !type || dims.some((d) => !Number.isFinite(d) || d <= 0)) {
    res.status(400).json({ error: 'Informe marca, modelo, tipo e medidas maiores que zero' });
    return;
  }

  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    const result = await pool.query(
      `INSERT INTO appliances (user_id, id, make, model, type, width, height, depth)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (user_id, id) DO UPDATE SET
         make = EXCLUDED.make, model = EXCLUDED.model, type = EXCLUDED.type,
         width = EXCLUDED.width, height = EXCLUDED.height, depth = EXCLUDED.depth
       RETURNING *`,
      [catalogUserId, req.params.id, make, model, type, ...dims],
    );
    res.json(mapAppliance(result.rows[0]));
  } catch (e) {
    console.error('[appliances/:id]', e);
    res.status(500).json({ error: 'Erro ao salvar eletrodoméstico' });
  }
});

app.delete('/api/appliances/:id', requireUser, requireAdmin, async (req, res) => {
  try {
    const catalogUserId = await resolveCatalogUserId(pool);
    await pool.query('DELETE FROM appliances WHERE user_id = $1 AND id = $2', [
      catalogUserId,
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (e) {
    console.error('[appliances/:id delete]', e);
    res.status(500).json({ error: 'Erro ao excluir eletrodoméstico' });
  }
});

app.post('/api/appliances/import', requireUser, requireAdmin, async (req, res) => {
  const incoming = (req.body.appliances || []) as Record<string, unknown>[];
  if (!Array.isArray(incoming) || incoming.length === 0) {
    res.status(400).json({ error: 'Nenhum eletrodoméstico para importar' });
    return;
  }

  const client = await pool.connect();
  try {
    const catalogUserId = await resolveCatalogUserId(client);
    await client.query('BEGIN');
    for (const a of incoming) {
      const make = String(a.make ?? '').trim();
      const model = String(a.model ?? '').trim();
      const type = String(a.type ?? '').trim();
      if (!make || !model || !type) continue;

      const existing = await client.query(
        `SELECT id FROM appliances
         WHERE user_id = $1
           AND LOWER(TRIM(make)) = LOWER(TRIM($2))
           AND LOWER(TRIM(model)) = LOWER(TRIM($3))
           AND LOWER(TRIM(type)) = LOWER(TRIM($4))`,
        [catalogUserId, make, model, type],
      );

      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE appliances
           SET width = $1, height = $2, depth = $3, make = $4, model = $5, type = $6
           WHERE user_id = $7 AND id = $8`,
          [
            a.width,
            a.height,
            a.depth,
            make,
            model,
            type,
            catalogUserId,
            existing.rows[0].id,
          ],
        );
      } else {
        const id = String(a.id ?? crypto.randomUUID());
        await client.query(
          `INSERT INTO appliances (user_id, id, make, model, type, width, height, depth)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [catalogUserId, id, make, model, type, a.width, a.height, a.depth],
        );
      }
    }
    await client.query('COMMIT');

    const result = await pool.query('SELECT * FROM appliances WHERE user_id = $1 ORDER BY make', [
      catalogUserId,
    ]);
    res.json(result.rows.map(mapAppliance));
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Erro ao importar eletrodomésticos' });
  } finally {
    client.release();
  }
});

app.get('/api/profile', requireUser, requireApplicator, async (req, res) => {
  const result = await pool.query('SELECT * FROM applicator_profiles WHERE user_id = $1', [
    req.userId,
  ]);
  if (result.rows.length === 0) {
    res.json(null);
    return;
  }
  res.json(mapProfileRow(result.rows[0]));
});

app.put('/api/profile', requireUser, requireApplicator, async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;

  const photoUrl = body.photoUrl;
  if (typeof photoUrl === 'string' && photoUrl.length > MAX_PROFILE_PHOTO_LENGTH) {
    res.status(400).json({
      error:
        'A foto/logo é muito grande. Use uma imagem menor (recomendado até 200 KB).',
    });
    return;
  }

  const current = await pool.query(
    'SELECT rating, verified_documents FROM applicator_profiles WHERE user_id = $1',
    [req.userId],
  );
  const isAdmin = await userIsAdmin(pool, req.userId!);

  const safeBody: Record<string, unknown> = { ...body };
  if (!isAdmin) {
    delete safeBody.rating;
    delete safeBody.verifiedDocuments;
    if (current.rows.length > 0) {
      safeBody.rating = current.rows[0].rating;
      safeBody.verifiedDocuments = current.rows[0].verified_documents;
    } else {
      safeBody.rating = 5;
      safeBody.verifiedDocuments = false;
    }
  }

  await pool.query(PROFILE_UPSERT_SQL, [req.userId, ...profileDbParams(safeBody)]);
  res.json({ ok: true });
});

app.get('/api/budgets', requireUser, requireApplicator, async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM budgets WHERE user_id = $1 ORDER BY date DESC',
    [req.userId],
  );
  res.json(result.rows.map(mapBudget));
});

app.post('/api/budgets', requireUser, requireApplicator, async (req, res) => {
  const b = req.body;
  await pool.query(
    `INSERT INTO budgets (
      user_id, id, customer_name, vehicle_model, appliance_model, vehicle_id, status, date,
      description, items, material_id, custom_price_per_m2, total_hours, total_material_meters,
      total_material_m2, total_cost, total_price, profit, type, sub_type, vehicle_quantity, rolls_needed,
      line_items, payment_terms
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
    ON CONFLICT (user_id, id) DO UPDATE SET
      customer_name = EXCLUDED.customer_name,
      vehicle_model = EXCLUDED.vehicle_model,
      appliance_model = EXCLUDED.appliance_model,
      vehicle_id = EXCLUDED.vehicle_id,
      status = EXCLUDED.status,
      date = EXCLUDED.date,
      description = EXCLUDED.description,
      items = EXCLUDED.items,
      material_id = EXCLUDED.material_id,
      custom_price_per_m2 = EXCLUDED.custom_price_per_m2,
      total_hours = EXCLUDED.total_hours,
      total_material_meters = EXCLUDED.total_material_meters,
      total_material_m2 = EXCLUDED.total_material_m2,
      total_cost = EXCLUDED.total_cost,
      total_price = EXCLUDED.total_price,
      profit = EXCLUDED.profit,
      type = EXCLUDED.type,
      sub_type = EXCLUDED.sub_type,
      vehicle_quantity = EXCLUDED.vehicle_quantity,
      rolls_needed = EXCLUDED.rolls_needed,
      line_items = EXCLUDED.line_items,
      payment_terms = EXCLUDED.payment_terms`,
    [
      req.userId,
      b.id,
      b.customerName,
      b.vehicleModel ?? null,
      b.applianceModel ?? null,
      b.vehicleId ?? null,
      b.status,
      b.date,
      b.description ?? null,
      JSON.stringify(b.items || []),
      b.materialId,
      b.customPricePerM2 ?? null,
      b.totalHours,
      b.totalMaterialMeters,
      b.totalMaterialM2 ?? null,
      b.totalCost,
      b.totalPrice,
      b.profit,
      b.type,
      b.subType ?? null,
      Math.max(1, Math.floor(Number(b.vehicleQuantity) || 1)),
      Math.max(1, Math.floor(Number(b.rollsNeeded) || 1)),
      JSON.stringify(Array.isArray(b.lineItems) ? b.lineItems : []),
      jsonPaymentTerms(b.paymentTerms),
    ],
  );
  res.json({ ok: true });
});

app.delete('/api/budgets/:id', requireUser, requireApplicator, async (req, res) => {
  await pool.query('DELETE FROM budgets WHERE user_id = $1 AND id = $2', [
    req.userId,
    req.params.id,
  ]);
  res.json({ ok: true });
});

async function start() {
  await ensureDatabase();
  await waitForDb();
  await runMigrations();
  await ensureAdminUser(pool);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`API Aplica PRO rodando em http://0.0.0.0:${PORT}`);
    console.log('[admin] Gestão de usuários: PUT/PATCH /api/admin/users/:id, POST .../active');
  });
}

start().catch((err) => {
  console.error('Falha ao iniciar API:', err);
  process.exit(1);
});
