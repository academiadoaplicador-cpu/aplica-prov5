import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { homeRouteFor } from '../routes/ProtectedRoute';
import {
  Mail,
  Lock,
  Building,
  User,
  Briefcase,
  Camera,
  Upload,
  FileCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Car,
  Home,
  Monitor,
  Shield,
  Check,
  ArrowLeft,
  FileText,
  Package,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User as UserType, AreaOfExpertise } from '../types';
import { RegisterPayload } from '../types/auth';
import { databaseService } from '../services/databaseService';
import { EXPERTISE_OPTIONS } from '../constants/profile';
import { cn } from '../lib/utils';
import IntegerInput from './IntegerInput';
import { getEmailValidationMessage, normalizeEmail } from '../lib/email';
import {
  checkPasswordRequirements,
  getPasswordValidationMessage,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULES,
} from '../lib/password';
import BrandLogo from './BrandLogo';
import { compressImageFile } from '../lib/compressImage';
import { AddressFields } from './AddressFields';
import { PhoneInput, phoneValueFromStored, isValidNationalPhone } from './PhoneInput';
import { emptyApplicatorAddress, buildAddressSummary, ApplicatorAddress } from '../types/address';
import { COUNTRY_PHONE_LIST } from '../constants/countries';
import { Alert, Button, inputClass as uiInputClass, labelClass as uiLabelClass } from './ui';

interface AuthPageProps {
  onLogin: (user: UserType) => void;
}

const inputClass = uiInputClass;
const inputWithIconClass = cn(uiInputClass, 'pl-10');
const inputIconClass = 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500';

const EXPERTISE_ICONS: Record<AreaOfExpertise, React.ReactNode> = {
  'Superfície Plana': <Layers size={16} />,
  Veículos: <Car size={16} />,
  'Móveis e Eletros': <Home size={16} />,
  'Comunicação Visual': <Monitor size={16} />,
  PPF: <Shield size={16} />,
};

const REGISTER_STEPS = [
  { title: 'Oficina', subtitle: 'Dados da empresa e acesso' },
  { title: 'Endereço', subtitle: 'Localização da oficina' },
  { title: 'Aplicador', subtitle: 'Perfil profissional' },
] as const;

const authSwitchTransition = { duration: 0.32, ease: [0.25, 0.1, 0.25, 1] as const };
const authStepTransition = { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] as const };

export default function AuthPage({ onLogin }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const navigate = useNavigate();

  const handleAuthenticated = (user: UserType) => {
    onLogin(user);
    navigate(homeRouteFor(user), { replace: true });
  };

  return (
    <div className="min-h-dvh w-full bg-slate-950 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Painel da marca (só desktop) */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden border-r border-slate-800/80 bg-slate-900/40 px-12 py-10 xl:px-16">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_0%,rgb(31_95_245/0.16),transparent_60%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgb(148_163_184/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(148_163_184/0.06)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]"
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <BrandLogo src="/login.png" className="h-10 w-auto" />
          <span className="text-lg font-semibold tracking-tight text-white">
            Aplica <span className="text-brand-400">PRO</span>
          </span>
        </div>

        <div className="relative max-w-md">
          <AuthBrandPanel variant={mode} />
        </div>

        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} Aplica PRO · Gestão para aplicadores de película</p>
      </aside>

      {/* Formulário */}
      <main className="flex min-h-dvh lg:min-h-0 flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8 sm:px-8 lg:px-12">
        <div className="flex h-12 items-center">
          <button
            type="button"
            onClick={() => navigate(ROUTES.chooseRole)}
            className="inline-flex items-center gap-2 rounded-md text-sm text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft size={16} />
            Escolher outro perfil
          </button>
        </div>

        <div className="flex flex-1 items-start sm:items-center justify-center pt-4 pb-6 sm:py-10">
          <div className="w-full max-w-[420px]">
            {/* Marca compacta no mobile/tablet */}
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <BrandLogo src="/login.png" className="h-10 w-auto" />
              <div>
                <p className="text-base font-semibold tracking-tight text-white leading-tight">
                  Aplica <span className="text-brand-400">PRO</span>
                </p>
                <p className="text-xs text-slate-500">Gestão profissional para aplicadores</p>
              </div>
            </div>

            <div className="mb-6 space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-white">
                {mode === 'login' ? 'Entrar na sua conta' : 'Criar conta de aplicador'}
              </h1>
            </div>

            <AuthModeToggle mode={mode} onModeChange={setMode} />
            <div className="mt-6">
              <AnimatePresence mode="wait" initial={false}>
                {mode === 'login' ? (
                  <LoginForm
                    key="login"
                    onLogin={handleAuthenticated}
                    onGoRegister={() => setMode('register')}
                  />
                ) : (
                  <RegisterWizard
                    key="register"
                    onLogin={handleAuthenticated}
                    onGoLogin={() => setMode('login')}
                  />
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function AuthModeToggle({
  mode,
  onModeChange,
}: {
  mode: 'login' | 'register';
  onModeChange: (mode: 'login' | 'register') => void;
}) {
  const item = (value: 'login' | 'register', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => onModeChange(value)}
      className={cn(
        'flex-1 h-9 rounded-md text-sm font-medium transition-colors',
        mode === value ? 'bg-slate-700/70 text-white shadow-sm' : 'text-slate-400 hover:text-white',
      )}
    >
      {label}
    </button>
  );
  return (
    <div role="tablist" aria-label="Entrar ou criar conta" className="flex gap-1 rounded-lg bg-slate-900 p-1 ring-1 ring-slate-800">
      {item('login', 'Entrar')}
      {item('register', 'Criar conta')}
    </div>
  );
}

const LOGIN_HIGHLIGHTS = [
  { icon: FileText, title: 'Orçamentos em minutos', text: 'Automotivo e decorativo, com histórico de clientes.' },
  { icon: Package, title: 'Catálogo sempre à mão', text: 'Materiais, veículos e eletros prontos para orçar.' },
  { icon: Shield, title: 'Acesso seguro', text: 'Sua conta profissional protegida por senha.' },
];

const REGISTER_HIGHLIGHTS = [
  { icon: Briefcase, title: 'Orçamentos automotivos e decorativos', text: 'Material, mão de obra e margem no mesmo cálculo.' },
  { icon: Layers, title: 'Catálogo de materiais e veículos', text: 'Base compartilhada pela rede de aplicadores.' },
  { icon: Shield, title: 'Dados seguros', text: 'Informações protegidas para a sua rede de aplicadores.' },
];

function AuthBrandPanel({ variant }: { variant: 'login' | 'register' }) {
  const highlights = variant === 'register' ? REGISTER_HIGHLIGHTS : LOGIN_HIGHLIGHTS;

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <p className="text-sm font-medium text-brand-400">A evolução do aplicador</p>
        <h2 className="text-3xl xl:text-4xl font-semibold tracking-tight text-white leading-tight text-balance">
          Gestão profissional para envelopadores
        </h2>
        <p className="text-base text-slate-400 leading-relaxed">
          Orce, acompanhe e entregue serviços de envelopamento com precisão — do cálculo do material ao pedido do
          cliente.
        </p>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={variant}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={authSwitchTransition}
          className="space-y-5"
        >
          {highlights.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-500/10 text-brand-400 ring-1 ring-brand-500/20">
                <Icon size={18} />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-sm font-medium text-white">{title}</p>
                <p className="text-sm text-slate-400 leading-relaxed">{text}</p>
              </div>
            </li>
          ))}
        </motion.ul>
      </AnimatePresence>
    </div>
  );
}

function LoginForm({
  onLogin,
  onGoRegister,
}: {
  onLogin: (user: UserType) => void;
  onGoRegister: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailError = getEmailValidationMessage(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await databaseService.login(normalizeEmail(email), password);
      onLogin(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={authSwitchTransition}
      onSubmit={handleSubmit}
      className="space-y-5 w-full"
    >
      {error && <ErrorBanner message={error} />}

      <Field label="E-mail" htmlFor="login-email">
        <div className="relative">
          <Mail className={inputIconClass} size={16} />
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            aria-invalid={error ? true : undefined}
            className={inputWithIconClass}
          />
        </div>
      </Field>

      <Field label="Senha" htmlFor="login-password">
        <div className="relative">
          <Lock className={inputIconClass} size={16} />
          <input
            id="login-password"
            type="password"
            required
            minLength={6}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Sua senha"
            aria-invalid={error ? true : undefined}
            className={inputWithIconClass}
          />
        </div>
        <div className="mt-2 text-right">
          <Link
            to={ROUTES.forgotPassword}
            className="rounded-sm text-sm font-medium text-brand-400 hover:text-brand-300 hover:underline underline-offset-4"
          >
            Esqueci minha senha
          </Link>
        </div>
      </Field>

      <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
        {loading ? 'Entrando…' : 'Entrar'}
      </Button>

      <p className="text-center text-sm text-slate-400">
        Não tem conta?{' '}
        <button
          type="button"
          onClick={onGoRegister}
          className="rounded-sm font-medium text-brand-400 hover:text-brand-300 hover:underline underline-offset-4"
        >
          Cadastre sua oficina
        </button>
      </p>
    </motion.form>
  );
}

function RegisterWizard({
  onLogin,
  onGoLogin,
}: {
  onLogin: (user: UserType) => void;
  onGoLogin: () => void;
}) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState(() => phoneValueFromStored(''));
  const [address, setAddress] = useState<ApplicatorAddress>(emptyApplicatorAddress);
  const [experienceYears, setExperienceYears] = useState(1);

  const [areasOfExpertise, setAreasOfExpertise] = useState<AreaOfExpertise[]>([]);
  const [photoUrl, setPhotoUrl] = useState('');
  const [documentsUrls, setDocumentsUrls] = useState<string[]>([]);

  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);

  const toggleExpertise = (area: AreaOfExpertise) => {
    setAreasOfExpertise((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area],
    );
  };

  const validateStep = (): string | null => {
    if (step === 1) {
      if (!businessName.trim()) return 'Informe o nome da empresa';
      const emailError = getEmailValidationMessage(email);
      if (emailError) return emailError;
      const passwordError = getPasswordValidationMessage(password);
      if (passwordError) return passwordError;
      if (password !== confirmPassword) return 'As senhas não coincidem';
    }
    if (step === 2) {
      if (address.cep.replace(/\D/g, '').length !== 8) return 'Informe um CEP válido';
      if (!address.street.trim()) return 'Informe a rua / logradouro';
      if (!address.addressNumber.trim()) return 'Informe o número do endereço';
      if (!address.neighborhood.trim()) return 'Informe o bairro';
      if (!address.city.trim()) return 'Informe a cidade';
      if (!address.stateCode.trim()) return 'Informe a UF';
    }
    if (step === 3) {
      if (!fullName.trim()) return 'Informe seu nome completo';
      const country = COUNTRY_PHONE_LIST.find((c) => c.dial === phone.countryCode) || COUNTRY_PHONE_LIST[0];
      if (!isValidNationalPhone(country, phone.national)) return 'Informe um telefone válido com DDD';
      if (areasOfExpertise.length === 0) return 'Selecione ao menos uma especialidade';
    }
    return null;
  };

  const nextStep = () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setStep((s) => Math.min(3, s + 1));
  };

  const prevStep = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch {
      setError('Não foi possível usar esta imagem. Tente outro arquivo (JPG ou PNG).');
    }
    e.target.value = '';
  };

  const handleDocs = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    setDocumentsUrls((prev) => [...prev, ...Array.from(files).map((f) => f.name)]);
  };

  const handleSubmit = async () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }

    setLoading(true);
    setError('');

    const payload: RegisterPayload = {
      businessName: businessName.trim(),
      email: normalizeEmail(email),
      password,
      profile: {
        fullName: fullName.trim(),
        phone: phone.stored,
        phoneCountryCode: phone.countryCode,
        phoneNational: phone.national,
        address: buildAddressSummary(address),
        ...address,
        experienceYears,
        areasOfExpertise,
        photoUrl: photoUrl || undefined,
        documentsUrls,
      },
    };

    try {
      const user = await databaseService.register(payload);
      onLogin(user);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao cadastrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={authSwitchTransition}
      className="space-y-6 w-full"
    >
      <RegisterStepIndicator currentStep={step} />

      <h2 className="text-base font-semibold text-white">{REGISTER_STEPS[step - 1].subtitle}</h2>

      {error && <ErrorBanner message={error} />}

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="s1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={authStepTransition}
            className="space-y-4"
          >
            <Field label="Nome da empresa / oficina" htmlFor="reg-business">
              <div className="relative">
                <Building className={inputIconClass} size={16} />
                <input
                  id="reg-business"
                  type="text"
                  required
                  autoComplete="organization"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Ex.: Prime Wrap Studios"
                  className={inputWithIconClass}
                />
              </div>
            </Field>
            <Field label="E-mail profissional" htmlFor="reg-email">
              <div className="relative">
                <Mail className={inputIconClass} size={16} />
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className={inputWithIconClass}
                />
              </div>
            </Field>
            <Field label="Senha" htmlFor="reg-password">
              <div className="relative">
                <Lock className={inputIconClass} size={16} />
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`Mínimo de ${PASSWORD_MIN_LENGTH} caracteres`}
                  className={inputWithIconClass}
                  autoComplete="new-password"
                />
              </div>
              {password ? (
                <PasswordChecklist password={password} />
              ) : (
                <p className="mt-1.5 text-xs text-slate-500">Use letra, número e símbolo.</p>
              )}
            </Field>
            <Field label="Confirmar senha" htmlFor="reg-password-confirm">
              <div className="relative">
                <Lock className={inputIconClass} size={16} />
                <input
                  id="reg-password-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className={inputWithIconClass}
                  autoComplete="new-password"
                  aria-invalid={confirmPassword && password !== confirmPassword ? true : undefined}
                />
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="mt-1.5 text-xs text-red-400">As senhas não coincidem.</p>
              )}
            </Field>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="s2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={authStepTransition}
            className="space-y-4"
          >
            <p className="text-sm text-slate-400 -mt-2">
              Para contato e uso interno da rede.
            </p>
            <AddressFields
              value={address}
              onChange={setAddress}
              inputClass={uiInputClass}
              labelClass={cn(uiLabelClass, 'font-sans')}
            />
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="s3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={authStepTransition}
            className="space-y-4"
          >
            <Field label="Nome completo do aplicador" htmlFor="reg-fullname">
              <div className="relative">
                <User className={inputIconClass} size={16} />
                <input
                  id="reg-fullname"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex.: João da Silva"
                  className={inputWithIconClass}
                />
              </div>
            </Field>
            <Field label="Telefone (com código do país)">
              <PhoneInput value={phone} onChange={setPhone} />
            </Field>
            <Field label="Anos de experiência">
              <IntegerInput
                value={experienceYears}
                onChange={setExperienceYears}
                className={inputClass}
                placeholder="0"
              />
            </Field>
            <fieldset>
              <legend className={uiLabelClass}>Áreas de especialidade</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXPERTISE_OPTIONS.map((area) => {
                  const active = areasOfExpertise.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleExpertise(area)}
                      className={cn(
                        'flex items-center gap-3 h-11 px-3 rounded-lg border text-left text-sm transition-colors',
                        active
                          ? 'bg-brand-500/10 border-brand-500/40 text-white'
                          : 'bg-slate-950/60 border-slate-700/80 text-slate-300 hover:border-slate-600',
                      )}
                    >
                      <span className={active ? 'text-brand-400' : 'text-slate-500'}>{EXPERTISE_ICONS[area]}</span>
                      <span className="flex-1 font-medium">{area}</span>
                      <span
                        className={cn(
                          'grid size-4 place-items-center rounded border',
                          active ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-600',
                        )}
                      >
                        {active && <Check size={12} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 min-h-24 p-4 rounded-lg border border-dashed border-slate-700 bg-slate-950/40 hover:border-brand-500/50 hover:bg-slate-900/60 transition-colors"
              >
                {photoUrl ? (
                  <img src={photoUrl} alt="" className="size-12 rounded-lg object-cover" />
                ) : (
                  <Camera className="text-slate-400" size={20} />
                )}
                <span className="text-xs text-slate-400 text-center leading-tight">
                  {photoUrl ? 'Trocar logo / foto' : 'Logo ou foto'}
                  <span className="block text-slate-500">Opcional</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => docRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 min-h-24 p-4 rounded-lg border border-dashed border-slate-700 bg-slate-950/40 hover:border-brand-500/50 hover:bg-slate-900/60 transition-colors"
              >
                <Upload className="text-slate-400" size={20} />
                <span className="text-xs text-slate-400 text-center leading-tight">
                  Documentos{documentsUrls.length > 0 ? ` (${documentsUrls.length})` : ''}
                  <span className="block text-slate-500">Opcional</span>
                </span>
              </button>
            </div>
            <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
            <input ref={docRef} type="file" multiple className="hidden" onChange={handleDocs} />

            {documentsUrls.length > 0 && (
              <ul className="space-y-1.5">
                {documentsUrls.map((doc, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-2 text-xs text-slate-300 bg-slate-950/60 px-3 py-2 rounded-lg border border-slate-800"
                  >
                    <FileCheck size={14} className="text-emerald-400 shrink-0" />
                    <span className="truncate">{doc}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400 space-y-1.5">
              <p className="text-xs text-slate-500">Resumo do cadastro</p>
              <p className="font-medium text-white">{businessName || 'Sua oficina'}</p>
              {address.city && <p className="text-xs">{buildAddressSummary(address)}</p>}
              <p className="flex items-center gap-2">
                <Briefcase size={14} className="text-slate-500 shrink-0" />
                {fullName || 'Aplicador'} · {experienceYears} ano(s)
              </p>
              <p>{areasOfExpertise.length} especialidade(s) selecionada(s)</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-3 pt-1">
        {step > 1 && (
          <Button variant="secondary" size="lg" icon={<ChevronLeft />} onClick={prevStep}>
            Voltar
          </Button>
        )}
        {step < 3 ? (
          <Button variant="primary" size="lg" className="flex-1" iconRight={<ChevronRight />} onClick={nextStep}>
            Continuar
          </Button>
        ) : (
          <div className="flex-1 flex flex-col gap-2">
            <Button variant="primary" size="lg" fullWidth loading={loading} onClick={handleSubmit}>
              {loading ? 'Criando conta…' : 'Finalizar cadastro'}
            </Button>
            {loading && (
              <p className="text-xs text-slate-500 text-center">
                Pode levar até 30 segundos em conexões lentas. Não feche a página.
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-center text-sm text-slate-400">
        Já tem conta?{' '}
        <button
          type="button"
          onClick={onGoLogin}
          className="rounded-sm font-medium text-brand-400 hover:text-brand-300 hover:underline underline-offset-4"
        >
          Entrar
        </button>
      </p>
    </motion.div>
  );
}

function RegisterStepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <nav aria-label="Etapas do cadastro">
      <ol className="flex items-center">
        {REGISTER_STEPS.map((s, i) => {
          const n = i + 1;
          const active = n === currentStep;
          const done = n < currentStep;

          return (
            <li key={s.title} className={cn('flex items-center', i < REGISTER_STEPS.length - 1 && 'flex-1')}>
              <div className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors',
                    active && 'bg-brand-600 text-white ring-4 ring-brand-500/20',
                    done && 'bg-brand-500/15 text-brand-300 ring-1 ring-brand-500/40',
                    !active && !done && 'bg-slate-900 text-slate-500 ring-1 ring-slate-700',
                  )}
                >
                  {done ? <Check size={14} strokeWidth={3} /> : n}
                </span>
                <span
                  className={cn(
                    'text-sm font-medium whitespace-nowrap',
                    !active && 'max-[380px]:sr-only',
                    active ? 'text-white' : done ? 'text-slate-300' : 'text-slate-500',
                  )}
                >
                  {s.title}
                </span>
              </div>
              {i < REGISTER_STEPS.length - 1 && (
                <span
                  className={cn('mx-2 sm:mx-3 h-px flex-1 min-w-3', done ? 'bg-brand-500/50' : 'bg-slate-800')}
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function PasswordChecklist({ password }: { password: string }) {
  const reqs = checkPasswordRequirements(password);
  if (!password) return null;

  return (
    <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
      {PASSWORD_RULES.map(({ id, label }) => {
        const ok = reqs[id];
        return (
          <li
            key={id}
            className={cn('flex items-center gap-1.5 text-xs', ok ? 'text-emerald-400' : 'text-slate-500')}
          >
            <CheckCircle2 size={12} className={ok ? 'text-emerald-400' : 'text-slate-600'} />
            <span>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className={uiLabelClass}>
        {label}
      </label>
      {children}
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return <Alert tone="danger">{message}</Alert>;
}
