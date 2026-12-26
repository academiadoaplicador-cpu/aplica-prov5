import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import AuthRecoveryShell from '../components/AuthRecoveryShell';
import PasswordInput from '../components/PasswordInput';
import { Alert, Button, buttonClass, inputClass, labelClass } from '../components/ui';
import { checkPasswordRequirements, getPasswordValidationMessage, PASSWORD_RULES } from '../lib/password';
import { cn } from '../lib/utils';
import { ROUTES } from '../routes/paths';
import { databaseService } from '../services/databaseService';

interface ResetPasswordPageProps {
  /** A redefinição encerra a sessão aberta neste navegador, se houver. */
  onPasswordReset: () => void;
}

export default function ResetPasswordPage({ onPasswordReset }: ResetPasswordPageProps) {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [doneLoginRoute, setDoneLoginRoute] = useState('');

  const checks = checkPasswordRequirements(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const passwordError = getPasswordValidationMessage(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError('As senhas não coincidem');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const role = await databaseService.resetPassword(token, password);
      setDoneLoginRoute(role === 'client' ? ROUTES.client.login : ROUTES.login);
      onPasswordReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível redefinir a senha');
    } finally {
      setLoading(false);
    }
  };

  if (doneLoginRoute) {
    return (
      <AuthRecoveryShell title="Senha redefinida" backTo={doneLoginRoute}>
        <div className="space-y-5">
          <Alert tone="success">Sua nova senha já está valendo. As sessões abertas foram encerradas.</Alert>
          <Link to={doneLoginRoute} className={buttonClass('primary', 'lg', 'w-full')}>
            Entrar
          </Link>
        </div>
      </AuthRecoveryShell>
    );
  }

  if (!token) {
    return (
      <AuthRecoveryShell title="Link inválido" backTo={ROUTES.login}>
        <div className="space-y-5">
          <Alert tone="danger">Abra o link completo que enviamos por e-mail ou peça um novo.</Alert>
          <Link to={ROUTES.forgotPassword} className={buttonClass('primary', 'lg', 'w-full')}>
            Pedir novo link
          </Link>
        </div>
      </AuthRecoveryShell>
    );
  }

  return (
    <AuthRecoveryShell title="Criar nova senha" backTo={ROUTES.login}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}
        <div>
          <label htmlFor="reset-password" className={labelClass}>
            Nova senha
          </label>
          <div className="relative">
            <PasswordInput
              id="reset-password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>
          <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
            {PASSWORD_RULES.map(({ id, label }) => (
              <li
                key={id}
                className={cn('flex items-center gap-1.5 text-xs', checks[id] ? 'text-emerald-400' : 'text-slate-500')}
              >
                <CheckCircle2 size={12} />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <label htmlFor="reset-password-confirm" className={labelClass}>
            Confirmar nova senha
          </label>
          <div className="relative">
            <PasswordInput
              id="reset-password-confirm"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          {loading ? 'Salvando…' : 'Salvar nova senha'}
        </Button>
        <p className="text-center text-sm text-slate-400">
          Link expirado?{' '}
          <Link to={ROUTES.forgotPassword} className="font-medium text-brand-400 hover:text-brand-300">
            Peça um novo
          </Link>
        </p>
      </form>
    </AuthRecoveryShell>
  );
}
