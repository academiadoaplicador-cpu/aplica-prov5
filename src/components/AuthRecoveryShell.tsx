import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BrandLogo from './BrandLogo';

interface AuthRecoveryShellProps {
  title: string;
  description?: string;
  backTo: string;
  children: ReactNode;
}

/** Moldura das telas de recuperação de senha (pedir o link e criar a nova senha). */
export default function AuthRecoveryShell({ title, description, backTo, children }: AuthRecoveryShellProps) {
  return (
    <main className="flex min-h-dvh w-full flex-col bg-slate-950 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8 sm:px-8">
      <div className="flex h-12 items-center">
        <Link
          to={backTo}
          className="inline-flex items-center gap-2 rounded-md text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft size={16} />
          Voltar para o login
        </Link>
      </div>

      <div className="flex flex-1 items-start sm:items-center justify-center pt-4 pb-6 sm:py-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-3">
            <BrandLogo src="/login.png" className="h-10 w-auto" />
            <p className="text-base font-semibold tracking-tight text-white leading-tight">
              Aplica <span className="text-brand-400">PRO</span>
            </p>
          </div>
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
            {description && <p className="text-sm text-slate-400 leading-relaxed">{description}</p>}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
