import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../lib/utils';

/**
 * Campo de senha com o botão de mostrar/ocultar. Deve ficar dentro de um
 * elemento `relative` (o mesmo que posiciona o ícone à esquerda, quando há).
 */
export default function PasswordInput({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        spellCheck={false}
        // O Edge desenha o próprio olhinho; esconde para não duplicar.
        className={cn(className, 'pr-11 [&::-ms-reveal]:hidden')}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
        title={visible ? 'Ocultar senha' : 'Mostrar senha'}
        className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-slate-500 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </>
  );
}
