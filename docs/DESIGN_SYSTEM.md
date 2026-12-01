# Aplica PRO — Design System v2

Referência para quem mexe no front. Vale para a área do aplicador e para o painel administrativo.
Tokens em `src/index.css`. Componentes em `src/components/ui/` (importe de `../ui` ou `../../components/ui`).

**Stack:** React 19 + Tailwind CSS v4, tema escuro, ícones [Lucide](https://lucide.dev/icons/) (`lucide-react`).

---

## 1. Princípios

1. **Profissional e calmo.** Uma cor de destaque (azul da marca), o resto em tons de cinza-azulado. Cor serve para dar significado, não para decorar.
2. **Hierarquia pelo tamanho e peso, não por CAIXA ALTA.** Nada de rótulos em mono + uppercase + tracking largo, nada de itálico decorativo, nada de `font-black`.
3. **Consistência > criatividade local.** Se já existe componente em `ui/`, use. Se não existe, siga os tokens abaixo.
4. **Toda tela tem os 3 estados:** carregando (Skeleton/LoadingBlock), vazio (EmptyState com próxima ação) e erro (Alert).
5. **Mobile primeiro de verdade:** alvos de toque ≥ 40px, `text-base` em inputs no mobile (evita zoom do iOS), ações empilhadas em telas estreitas.

## 2. Cores

| Papel | Classe | Uso |
|---|---|---|
| Fundo da aplicação | `bg-slate-950` | body, sidebar |
| Superfície (card) | `bg-slate-900/50` + `border-slate-800` | cards, painéis, tabelas |
| Superfície interna | `bg-slate-950/60` | inputs, blocos dentro de card |
| Hover de superfície | `bg-slate-800/30`–`/70` | linhas de tabela, itens de menu |
| Borda padrão | `border-slate-800` | cards, divisores |
| Borda de controle | `border-slate-700/80` | inputs, botão secundário |
| Texto principal | `text-white` (títulos) / `text-slate-200` (corpo) | |
| Texto secundário | `text-slate-400` | descrições, rótulos |
| Texto terciário | `text-slate-500` | dicas, metadados, placeholders |
| **Marca / ação primária** | `brand-600` (bg), `brand-400` (texto/ícone) | botão primário, item ativo, links, foco |
| Sucesso | `emerald-*` | status finalizado/aprovado, disponível |
| Atenção | `amber-*` | pendente, aguardando, dados parciais |
| Erro / destrutivo | `red-*` | excluir, recusado, erro |
| Informação | `sky-*` | avisos neutros |

- `indigo-*` foi remapeado para `brand-*` (legado), mas **use `brand-*` em código novo**.
- **Não use** amber como cor de destaque de área (o admin usava). Amber = atenção.
- **Não use** emerald como botão primário genérico. Primário = `brand`. Emerald só em ação de confirmação/sucesso (`variant="success"`).
- Valores monetários: `text-white` ou `text-slate-200` com `tabular-nums`; verde só quando o significado é "lucro/recebido".

## 3. Tipografia (Inter)

| Papel | Classe |
|---|---|
| Título de página (H1) | `text-2xl font-semibold tracking-tight text-white` → use `<PageHeader>` |
| Título de card/seção | `text-[15px] font-semibold text-white` → use `<CardHeader>` |
| Subtítulo de grupo | `text-sm font-semibold text-slate-200` → use `<SectionLabel>` |
| Corpo | `text-sm text-slate-300` |
| Rótulo de campo | `text-sm font-medium text-slate-300` → `<Label>` / `<Field>` |
| Dica / metadado | `text-xs text-slate-500` |
| Cabeçalho de tabela | `text-xs font-medium text-slate-400` (caixa normal) |
| Número grande (KPI) | `text-2xl font-semibold tabular-nums` → `<StatCard>` |

- Pesos permitidos: 400, 500, 600, 700. `font-black` e `font-extrabold` não.
- `font-mono` **só** para código, IDs técnicos, placas, medidas lado a lado (se ajudar o alinhamento). Para números use `tabular-nums`.
- `uppercase` só em siglas (UF, CNPJ, PDF). Nunca em títulos, botões ou rótulos.

## 4. Espaçamento, raio e elevação

- Espaçamento da página: `space-y-6` entre blocos; `gap-4`/`gap-6` em grids.
- Padding de card: `p-5` (mobile `p-4`).
- Raios: controles `rounded-lg` (8px), cards `rounded-xl` (12px), modais `rounded-xl`/bottom-sheet `rounded-t-2xl`. Não usar `rounded-3xl`.
- Sombra: cards usam `shadow-(--shadow-card)`; popovers/modais `shadow-(--shadow-pop)`. Nada de sombras coloridas grandes (`shadow-indigo-900/40`).
- Sem `backdrop-blur` em cards comuns (só em overlays e barras fixas).

## 5. Componentes (`src/components/ui`)

| Componente | Quando usar |
|---|---|
| `Button` / `buttonClass()` | Todo botão. Variantes: `primary` (1 por tela/área), `secondary`, `ghost`, `danger`, `success`, `link`. Tamanhos: `sm`, `md`, `lg`, `icon`, `icon-sm`. Props `icon`, `iconRight`, `loading`, `fullWidth`. `buttonClass()` aplica o mesmo visual em `<Link>`. |
| `Card`, `CardHeader`, `CardBody`, `CardFooter` | Blocos de conteúdo. |
| `PageHeader` | Topo de toda página: `title`, `description`, `eyebrow`, `actions`, `footer`. |
| `StatCard` | KPIs. `tone` colore só o ícone. |
| `Badge` + `budgetStatusTone()` | Status e categorias. `dot` para status. |
| `Field`, `Label`, `Input`, `Select`, `Textarea`, `inputClass` | Formulários. `inputClass` para inputs com wrapper próprio (ícone/sufixo). |
| `Tabs` | `underline` para navegação de seção; `segmented` para filtros. |
| `TableWrap`, `Table`, `THead`, `Th`, `TBody`, `Tr`, `Td` | Tabelas. No mobile, prefira lista de cards se a tabela tiver > 4 colunas. |
| `EmptyState`, `Alert`, `Skeleton`, `LoadingBlock` | Estados de tela. |
| `Dialog`, `overlayClass`, `dialogPanelClass` | Modais (bottom-sheet no mobile). |
| `SectionLabel` | Subtítulo de grupo dentro da página. |

## 6. Ícones (Lucide)

- Catálogo: https://lucide.dev/icons/ — importe de `lucide-react`.
- Tamanhos: 16px em botões/inputs/badges, 18px na navegação, 20px em destaque de card, 22px na barra inferior mobile. Os componentes `ui/` já dimensionam o SVG filho.
- Ícone de título de card fica dentro de um quadrado `size-8 rounded-lg bg-slate-800/80` (já no `CardHeader`).
- Um ícone por conceito no sistema todo: orçamento `FileText`, pedidos `Inbox`, automotivo `Car`, decorativo `Home`, base de veículos `CarFront`, custos `Calculator`, fornecedor `Truck`, promoção `Megaphone`, usuário `Users`/`UserRound`, admin `Shield`, catálogo `Package`, eletros `Refrigerator`, excluir `Trash2`, editar `Pencil`, salvar `Save`, novo `Plus`, buscar `Search`, voltar `ArrowLeft`.
- Nada de ícone gigante decorativo com opacidade no fundo de card.

## 7. Texto da interface

- Português do Brasil, frases em caixa normal ("Novo orçamento", não "NOVO ORÇAMENTO" nem "Novo Orçamento").
- Botões dizem a ação: "Salvar alterações", "Cadastrar aplicador", "Excluir material".
- Estados vazios explicam e oferecem a ação: "Nenhum orçamento ainda — crie o primeiro na calculadora."
- Use reticências tipográficas: "Carregando…".

## 8. Layout

- Shell (`components/layout/AppLayout.tsx`): sidebar fixa de 256px no desktop (grupos: Visão geral, Calculadoras, Ferramentas, Administração; cartão do usuário no rodapé); no mobile, header com título + barra inferior com 5 itens e painel "Mais".
- Conteúdo centralizado em `max-w-[1400px]` com padding responsivo; as páginas **não** devem adicionar padding lateral próprio nem `pb-20`.
- Área admin (`AdminLayout`): título da seção + abas sublinhadas. As páginas internas (detalhe/cadastro) trazem o próprio título com link "Voltar".

## 9. Tema claro e escuro

- O tema fica em `<html data-theme="light">` (sem o atributo = escuro). A escolha é salva em `localStorage` (`aplica:tema`) e aplicada por um script em `index.html` antes do React, para não piscar. Controle: `src/lib/theme.ts` (`useTheme`) e o botão `src/components/ThemeToggle.tsx`.
- **Escreva as telas como sempre (classes do tema escuro).** No claro, `src/index.css` inverte a escala `slate`, troca `white` pela cor de texto principal e escurece os tons 200–400 de brand/emerald/amber/red/sky (texto colorido continua legível).
- Texto branco sobre fundo colorido sólido (`bg-brand-600`, `bg-emerald-600`, `bg-red-600`…) continua branco automaticamente. Para branco fixo em outro contexto, use `text-on-accent` / `bg-on-accent`.
- Fundo escurecido atrás de modal/painel: adicione a classe `scrim` (já está em `overlayClass`).
- Logos com partes brancas (`/logo.png`, `/login.png`) recebem um filtro no claro; imagens novas com branco precisam do mesmo tratamento.
