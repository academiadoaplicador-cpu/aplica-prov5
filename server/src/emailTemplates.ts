/** Modelos de e-mail transacional (HTML com estilos inline + versão em texto). */

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function layout(inner: string, preheader: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Aplica PRO</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr><td style="background:#0f172a;padding:20px 28px;">
        <span style="font-size:18px;font-weight:bold;color:#ffffff;">Aplica PRO</span>
      </td></tr>
      <tr><td style="padding:28px;">${inner}</td></tr>
      <tr><td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:18px;">
        Este é um e-mail automático, não responda.<br>Aplica PRO · app.aplicapro.com.br
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

export function passwordResetEmail(params: {
  name?: string | null;
  resetUrl: string;
  expiresInMinutes: number;
  /** Faixa de aviso no topo (ex.: e-mail de teste). */
  notice?: string;
}): EmailContent {
  const greeting = params.name?.trim() ? `Olá, ${params.name.trim()}!` : 'Olá!';
  const url = params.resetUrl;
  const minutes = params.expiresInMinutes;
  const subject = `${params.notice ? '[Teste] ' : ''}Redefinição de senha — Aplica PRO`;

  const noticeHtml = params.notice
    ? `<p style="margin:0 0 20px;padding:10px 12px;background:#fef3c7;border:1px solid #fcd34d;border-radius:8px;font-size:13px;color:#92400e;">${escapeHtml(params.notice)}</p>`
    : '';

  const inner = `${noticeHtml}
<h1 style="margin:0 0 16px;font-size:20px;color:#0f172a;">Redefinir sua senha</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:22px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 24px;font-size:15px;line-height:22px;">Recebemos um pedido para redefinir a senha da sua conta no Aplica PRO. Clique no botão abaixo para criar uma nova senha.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr><td style="border-radius:8px;background:#d97706;">
  <a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px;">Criar nova senha</a>
</td></tr></table>
<p style="margin:0 0 12px;font-size:13px;line-height:20px;color:#475569;">O link vale por ${minutes} minutos e só pode ser usado uma vez.</p>
<p style="margin:0 0 20px;font-size:13px;line-height:20px;color:#475569;">Se você não pediu a redefinição, ignore este e-mail: sua senha continua a mesma.</p>
<p style="margin:0;font-size:12px;line-height:18px;color:#94a3b8;">Se o botão não funcionar, copie e cole este endereço no navegador:<br><a href="${escapeHtml(url)}" style="color:#b45309;word-break:break-all;">${escapeHtml(url)}</a></p>`;

  const text = [
    params.notice ? `${params.notice}\n` : '',
    greeting,
    '',
    'Recebemos um pedido para redefinir a senha da sua conta no Aplica PRO.',
    'Para criar uma nova senha, acesse:',
    url,
    '',
    `O link vale por ${minutes} minutos e só pode ser usado uma vez.`,
    'Se você não pediu a redefinição, ignore este e-mail: sua senha continua a mesma.',
    '',
    'Aplica PRO · e-mail automático, não responda.',
  ].join('\n');

  return { subject, text, html: layout(inner, 'Use o link para criar uma nova senha.') };
}
