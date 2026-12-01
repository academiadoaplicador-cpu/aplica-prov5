/**
 * Testa a conexão SMTP com as variáveis de ambiente atuais.
 *
 *   npm run smtp:test                      -> só conecta e autentica
 *   npm run smtp:test -- voce@exemplo.com  -> também envia um e-mail de teste
 *
 * Em produção (terminal do container): node dist/scripts/smtpTest.js [destino]
 * A senha nunca é impressa.
 */
import { getTransporter, readSmtpConfig } from '../mailer.js';

const to = process.argv[2]?.trim();
const { config, missing } = readSmtpConfig();

if (!config) {
  console.error(`SMTP incompleto. Faltando: ${missing.join(', ')}`);
  process.exit(1);
}

console.log(
  `Conectando em ${config.host}:${config.port} (${config.secure ? 'SSL/TLS direto' : 'STARTTLS'}) ` +
    `como ${config.user}...`,
);

const transporter = getTransporter(config);

try {
  await transporter.verify();
  console.log('OK: conexão e login no SMTP funcionaram.');
} catch (err) {
  const e = err as { code?: string; responseCode?: number; response?: string; message?: string };
  console.error('FALHOU ao conectar/autenticar.');
  console.error(`  código: ${e.code ?? '-'}${e.responseCode ? ` (${e.responseCode})` : ''}`);
  console.error(`  detalhe: ${e.response ?? e.message ?? String(err)}`);
  process.exit(1);
}

if (to) {
  try {
    const info = await transporter.sendMail({
      from: config.from,
      to,
      subject: 'Teste de e-mail — Aplica PRO',
      text:
        'Este é um e-mail de teste do Aplica PRO.\n\n' +
        'Se você recebeu esta mensagem, o envio por SMTP está funcionando.',
    });
    console.log(`OK: e-mail de teste enviado para ${to} (id ${info.messageId}).`);
    if (info.rejected?.length) console.log(`  recusados: ${info.rejected.join(', ')}`);
  } catch (err) {
    const e = err as { code?: string; response?: string; message?: string };
    console.error(`FALHOU ao enviar para ${to}: ${e.response ?? e.message ?? String(err)}`);
    process.exit(1);
  }
} else {
  console.log('Para enviar um e-mail de teste: npm run smtp:test -- destino@exemplo.com');
}

transporter.close();
