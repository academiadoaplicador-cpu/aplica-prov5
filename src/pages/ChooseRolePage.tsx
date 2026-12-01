import { useNavigate } from 'react-router-dom';
import { type ReactNode } from 'react';
import { ArrowRight, Car, Wrench } from 'lucide-react';
import { motion } from 'motion/react';
import BrandLogo from '../components/BrandLogo';
import { ROUTES } from '../routes/paths';
import { cn } from '../lib/utils';

/**
 * Porta de entrada de quem não tem sessão. As duas áreas têm cadastro, dados e
 * navegação próprios, então a escolha vem antes do formulário — e a cor de cada
 * cartão é a mesma que a pessoa vai encontrar depois de entrar.
 */
export default function ChooseRolePage() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-dvh bg-slate-950 flex flex-col overflow-x-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_50%_0%,rgb(31_95_245/0.14),transparent_70%)]"
        aria-hidden
      />
      <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <div className="w-full max-w-3xl">
          <div className="flex flex-col items-center text-center">
            <div className="mb-8 flex items-center gap-3">
              <BrandLogo src="/login.png" className="h-11 w-auto" />
              <span className="text-xl font-semibold tracking-tight text-white">
                Aplica <span className="text-brand-400">PRO</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
              Como você quer entrar?
            </h1>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <RoleCard
              accent="emerald"
              icon={<Car size={20} />}
              title="Sou cliente"
              description="Quero envelopar meu carro, móvel ou eletro e encontrar um profissional perto de mim."
              action="Entrar como cliente"
              delay={0}
              onClick={() => navigate(ROUTES.client.login)}
            />
            <RoleCard
              accent="brand"
              icon={<Wrench size={20} />}
              title="Sou aplicador"
              description="Tenho uma oficina e quero orçar serviços, gerenciar meu catálogo e receber pedidos."
              action="Entrar como aplicador"
              delay={0.06}
              onClick={() => navigate(ROUTES.login)}
            />
          </div>

          <p className="mt-8 text-center text-sm text-slate-500">
            Ainda não tem conta? Escolha o seu perfil acima — o cadastro fica na mesma tela.
          </p>
        </div>
      </main>
    </div>
  );
}

const ACCENT = {
  emerald: {
    card: 'hover:border-emerald-500/40 focus-visible:outline-emerald-500',
    icon: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20',
    action: 'text-emerald-400',
  },
  brand: {
    card: 'hover:border-brand-500/40 focus-visible:outline-brand-500',
    icon: 'bg-brand-500/10 text-brand-400 ring-brand-500/20',
    action: 'text-brand-400',
  },
} as const;

function RoleCard({
  accent,
  icon,
  title,
  description,
  action,
  onClick,
  delay,
}: {
  accent: keyof typeof ACCENT;
  icon: ReactNode;
  title: string;
  description: string;
  action: string;
  onClick: () => void;
  delay: number;
}) {
  const style = ACCENT[accent];

  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay, ease: [0.25, 0.1, 0.25, 1] }}
      className={cn(
        'group flex flex-col text-left rounded-xl border border-slate-800 bg-slate-900/50 p-5 sm:p-6',
        'shadow-(--shadow-card) transition-colors duration-200 hover:bg-slate-900/80',
        'focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2',
        style.card,
      )}
    >
      <div className="flex items-start gap-4 sm:flex-col sm:gap-0">
        <span className={cn('grid place-items-center size-11 shrink-0 rounded-lg ring-1', style.icon)}>{icon}</span>

        <div className="min-w-0 sm:mt-5">
          <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
          <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{description}</p>

          <span className={cn('mt-4 sm:mt-6 inline-flex items-center gap-1.5 text-sm font-medium', style.action)}>
            {action}
            <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </motion.button>
  );
}
