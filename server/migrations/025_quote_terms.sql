-- Termos do orçamento (PDF), configuráveis por oficina na tela Custos:
-- validade em dias corridos, garantia da aplicação em meses (0 = sem garantia),
-- prazo de execução e termos adicionais (uma linha por termo).
ALTER TABLE financial_settings
  ADD COLUMN IF NOT EXISTS quote_validity_days INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS warranty_months INTEGER NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS execution_terms TEXT NOT NULL DEFAULT 'a combinar conforme a agenda',
  ADD COLUMN IF NOT EXISTS extra_terms TEXT NOT NULL DEFAULT '';
