import type { ReactNode } from 'react';
import UiPageHeader from '../ui/PageHeader';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  footer?: ReactNode;
}

/** Mantido por compatibilidade — renderiza o PageHeader do design system (components/ui). */
export default function PageHeader(props: PageHeaderProps) {
  return <UiPageHeader {...props} />;
}
