import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import AuthRecoveryShell from '../components/AuthRecoveryShell';
import { Alert, Button, inputClass, labelClass } from '../components/ui';
import { getEmailValidationMessage, normalizeEmail } from '../lib/email';
import { ROUTES } from '../routes/paths';
import { databaseService } from '../services/databaseService';

export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const backTo = params.get('perfil') === 'cliente' ? ROUTES.client.login : ROUTES.login;

  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const emailError = getEmailValidationMessage(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const normalized = normalizeEmail(email);
      await databaseService.requestPasswordReset(normalized);
      setSentTo(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar o pedido');
    } finally {
      setLoading(false);
    }
  };

  if (sentTo) {
    return (
      <AuthRecoveryShell title="Confira seu e-mail" backTo={backTo}>
        <div className="space-y-5">
          <Alert tone="success">
            Se houver uma conta com <strong className="break-all">{sentTo}</strong>, você receberá um link para criar
            uma nova senha. Ele vale por 30 minutos.
          </Alert>
          <p className="text-sm text-slate-400 leading-relaxed">
            Não chegou? Veja a caixa de spam ou aguarde um minuto antes de pedir de novo. Só o link mais recente
            funciona.
          </p>
          <Button variant="secondary" size="lg" fullWidth onClick={() => setSentTo('')}>
            Pedir novamente
          </Button>
        </div>
      </AuthRecoveryShell>
    );
  }

  return (
    <AuthRecoveryShell
      title="Esqueceu a senha?"
      description="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha."
      backTo={backTo}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}
        <div>
          <label htmlFor="forgot-email" className={labelClass}>
            E-mail
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            aria-invalid={error ? true : undefined}
            className={inputClass}
          />
        </div>
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          {loading ? 'Enviando…' : 'Enviar link'}
        </Button>
      </form>
    </AuthRecoveryShell>
  );
}
