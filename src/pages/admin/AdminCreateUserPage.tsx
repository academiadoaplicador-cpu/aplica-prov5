import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, UserPlus, KeyRound, UserRound } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { AreaOfExpertise } from '../../types';
import { ROUTES } from '../../routes/paths';
import { EXPERTISE_OPTIONS } from '../../constants/profile';
import { getPasswordValidationMessage } from '../../lib/password';
import { cn } from '../../lib/utils';
import { Alert, Button, Card, CardBody, CardFooter, CardHeader, Field as UIField, Input, PageHeader, buttonClass } from '../../components/ui';

export default function AdminCreateUserPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNational, setPhoneNational] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [areasOfExpertise, setAreasOfExpertise] = useState<AreaOfExpertise[]>(['Veículos']);

  const toggleArea = (area: AreaOfExpertise) => {
    setAreasOfExpertise((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const passwordError = getPasswordValidationMessage(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (!businessName.trim() || !email.trim() || !fullName.trim() || !phoneNational.trim()) {
      setError('Preencha oficina, e-mail, senha, nome e telefone');
      return;
    }
    if (areasOfExpertise.length === 0) {
      setError('Selecione ao menos uma especialidade');
      return;
    }

    setLoading(true);
    try {
      const created = await adminService.createUser({
        businessName: businessName.trim(),
        email: email.trim(),
        password,
        profile: {
          fullName: fullName.trim(),
          phoneCountryCode: '+55',
          phoneNational: phoneNational.replace(/\D/g, ''),
          city: city.trim() || undefined,
          stateCode: stateCode.trim().toUpperCase() || undefined,
          areasOfExpertise,
          experienceYears: 1,
        },
      });
      navigate(ROUTES.admin.user(created.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar usuário');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to={ROUTES.admin.users}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors rounded-sm"
        >
          <ArrowLeft size={16} />
          Voltar para usuários
        </Link>
        <PageHeader
          title="Cadastrar aplicador"
          description="Criação manual pela administração. O aplicador pode completar o endereço e o restante do perfil depois."
        />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="max-w-3xl space-y-6">
        <Card>
          <CardHeader icon={<KeyRound />} title="Conta de acesso" />
          <CardBody className="space-y-4">
            <Field label="Nome da oficina" value={businessName} onChange={setBusinessName} required autoComplete="organization" />
            <Field label="E-mail" type="email" value={email} onChange={setEmail} required autoComplete="off" />
            <Field
              label="Senha inicial"
              type="password"
              value={password}
              onChange={setPassword}
              required
              autoComplete="new-password"
              hint="Mínimo de 8 caracteres, com letra, número e caractere especial."
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon={<UserRound />} title="Dados do aplicador" />
          <CardBody className="space-y-4">
            <Field label="Nome completo" value={fullName} onChange={setFullName} required autoComplete="off" />
            <Field
              label="Telefone com DDD"
              value={phoneNational}
              onChange={setPhoneNational}
              placeholder="11 99999-8888"
              required
              inputMode="tel"
              autoComplete="off"
            />
            <div className="grid grid-cols-[minmax(0,1fr)_88px] sm:grid-cols-[minmax(0,1fr)_120px] gap-3">
              <Field label="Cidade" value={city} onChange={setCity} hint="Opcional" autoComplete="off" />
              <Field label="UF" value={stateCode} onChange={setStateCode} maxLength={2} placeholder="SP" hint="Opcional" className="uppercase" autoComplete="off" />
            </div>
            <fieldset>
              <legend className="text-sm font-medium text-slate-300 mb-2">
                Especialidades<span className="text-red-400 ml-0.5">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {EXPERTISE_OPTIONS.map((area) => {
                  const active = areasOfExpertise.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleArea(area)}
                      className={cn(
                        'inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-sm font-medium transition-colors',
                        active
                          ? 'bg-brand-500/10 border-brand-500/40 text-brand-200'
                          : 'border-slate-700/80 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200',
                      )}
                    >
                      {active && <Check size={14} className="text-brand-400" />}
                      {area}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </CardBody>
          <CardFooter className="flex-col items-stretch sm:flex-row sm:items-center sm:justify-between gap-3">
            {error ? (
              <Alert tone="danger" className="sm:flex-1">
                {error}
              </Alert>
            ) : (
              <p className="text-xs text-slate-500 sm:flex-1">
                <span className="text-red-400">*</span> Campos obrigatórios
              </p>
            )}
            <div className="flex flex-col-reverse sm:flex-row gap-2 shrink-0">
              <Link to={ROUTES.admin.users} className={buttonClass('ghost', 'md')}>
                Cancelar
              </Link>
              <Button type="submit" variant="primary" loading={loading} icon={<UserPlus />}>
                {loading ? 'Criando…' : 'Criar conta'}
              </Button>
            </div>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  hint,
  placeholder,
  maxLength,
  required,
  className,
  inputMode,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  hint?: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  className?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
}) {
  const id = `adm-new-${label.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <UIField label={label} htmlFor={id} hint={hint} required={required}>
      <Input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      />
    </UIField>
  );
}
