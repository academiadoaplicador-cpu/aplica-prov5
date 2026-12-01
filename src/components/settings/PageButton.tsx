import type { ButtonHTMLAttributes, ReactNode } from 'react';
import Button from '../ui/Button';

interface PageButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  icon?: ReactNode;
  loading?: boolean;
}

/** Mantido por compatibilidade — usa o Button do design system (components/ui). */
export default function PageButton({ variant = 'secondary', ...props }: PageButtonProps) {
  return <Button variant={variant} size="md" {...props} />;
}
