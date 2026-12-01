
export enum VehicleSize {
  SMALL = 'Pequeno (Hatch/Compacto)',
  MEDIUM = 'Médio (Sedan/SUV Compacto)',
  LARGE = 'Grande (SUV/Pickup)',
  XLARGE = 'Extra Grande (Van/Caminhão)',
}

export type MaterialType = 'Cast' | 'Calandrado' | 'PPF' | 'Poliéster';

export interface PartMeasurement {
  width: number;
  length: number;
  /** Nome exibido para peças personalizadas (fora do catálogo padrão) */
  name?: string;
}

export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: string;
  size: VehicleSize;
  partMeasurements: Record<string, PartMeasurement>; // partId -> {width, length}
}

export interface VehiclePart {
  id: string;
  name: string;
  difficulty: 1 | 2 | 3;
}

export interface Material {
  id: string;
  name: string;
  brand: string;
  pricePerM2: number;
  type: MaterialType;
  line: string;
  colorTexture: string;
  durability: string;
  /** Grau de dificuldade de aplicação (ex.: 1,3) — distinto de durabilidade */
  applicationDifficulty?: number;
  recommendedFor: string[]; // ['Automotivo', 'Móveis', 'Eletrodomésticos', ...]
  details?: string;
  /** Largura padrão do rolo (m) — maior opção ou selecionada */
  rollWidthM?: number;
  /** Comprimento padrão do rolo (m) — maior opção ou selecionada */
  rollLengthM?: number;
  /** Todas as larguras disponíveis (m), separadas por ; na planilha */
  rollWidthsM?: number[];
  /** Todos os comprimentos disponíveis (m), separados por ; na planilha */
  rollLengthsM?: number[];
}

/** Formas de pagamento que a oficina pode oferecer num orçamento. */
export type PaymentMethod = 'pix' | 'debito' | 'credito' | 'boleto';

/** Condições de pagamento de um orçamento (ou o padrão da configuração). */
export interface PaymentTerms {
  methods: PaymentMethod[];
  /** Parcelas máximas no cartão de crédito (1 = só à vista). */
  creditInstallments: number;
  /** Parcelado sem juros (true) ou com juros da operadora (false). */
  creditInterestFree: boolean;
  /** Condições negociadas: entrada, desconto no Pix, prazo… */
  notes: string;
}

export interface FinancialSettings {
  hourlyRate: number;
  profitMarginPercentage: number;
  taxPercentage: number;
  fixedCosts: number;
  /** Condições de pagamento que os novos orçamentos trazem preenchidas. */
  paymentTerms?: PaymentTerms;
  /** Validade do orçamento em dias corridos (1–365; padrão 10). */
  quoteValidityDays?: number;
  /** Garantia da aplicação em meses (0–120; padrão 6; 0 = sem garantia). */
  warrantyMonths?: number;
  /** Prazo de execução no PDF (padrão "a combinar conforme a agenda"). */
  executionTerms?: string;
  /** Termos adicionais do PDF, um por linha. */
  extraTerms?: string;
}

export interface BudgetPiece {
  partId: string;
  quantity: number;
  /** Peças decorativas / eletros */
  name?: string;
  width?: number;
  height?: number;
}

/**
 * 'Proposta aguardando aceite' é criado pelo marketplace: nasce quando um
 * aplicador aceita o pedido de um cliente e ainda precisa ser refinado com o
 * material e os parâmetros da oficina antes de virar um orçamento fechado.
 */
export type BudgetStatus =
  | 'Pendente'
  | 'Aprovado'
  | 'Finalizado'
  | 'Cancelado'
  | 'Proposta aguardando aceite';

export const PROPOSAL_BUDGET_STATUS = 'Proposta aguardando aceite' as const;

export interface Budget {
  id: string;
  customerName: string;
  vehicleModel?: string; // Descriptive vehicle name
  applianceModel?: string; // Descriptive appliance name
  vehicleId?: string;
  status: BudgetStatus;
  date: string;
  /** Descrição / observações gerais do orçamento (opcional) */
  description?: string;
  items: BudgetPiece[];
  materialId: string;
  customPricePerM2?: number;
  totalHours: number;
  totalMaterialMeters: number;
  totalMaterialM2?: number;
  totalCost: number;
  totalPrice: number;
  profit: number;
  type: 'Automotivo' | 'Decorativo';
  subType?: 'Móveis' | 'Eletrodomésticos' | 'Parede';
  /** Mesmo veículo repetido no orçamento (ex.: frota com 20 unidades) */
  vehicleQuantity?: number;
  /** Quantidade de rolos necessários para o material do orçamento */
  rollsNeeded?: number;
  /**
   * Itens do orçamento, cada um com o próprio cálculo e material. Vazio em
   * orçamentos de um item só criados antes desta lista existir.
   */
  lineItems?: BudgetLineItem[];
  /** Condições de pagamento deste orçamento; não mudam com a configuração. */
  paymentTerms?: PaymentTerms;
}

/** Um produto/serviço dentro do orçamento (ex.: um dos veículos, uma das geladeiras). */
export interface BudgetLineItem {
  id: string;
  label: string;
  vehicleId?: string;
  vehicleQuantity?: number;
  subType?: 'Móveis' | 'Eletrodomésticos' | 'Parede';
  items: BudgetPiece[];
  materialId: string;
  customPricePerM2?: number;
  rollsNeeded?: number;
  totalHours: number;
  totalMaterialMeters: number;
  totalMaterialM2: number;
  totalCost: number;
  totalPrice: number;
  profit: number;
  /** Estado da calculadora, para reabrir o item e editar. */
  editor?: Record<string, unknown>;
}

export interface Appliance {
  id: string;
  make: string;
  model: string;
  type: string;
  width: number;
  height: number;
  depth: number;
}

/** Aplicador (oficina), cliente final do marketplace ou fornecedor de material. */
export type UserRole = 'applicator' | 'client' | 'supplier';

export interface User {
  id: string;
  email: string;
  businessName: string;
  role: UserRole;
  isAdmin?: boolean;
}

/**
 * Perfil do cliente final. Endereço fica no nível de CEP/cidade/UF — é o que
 * o match por região precisa; a rua só entra quando houver pedido de serviço.
 */
export interface ClientProfile {
  id: string;
  fullName: string;
  phone: string;
  phoneCountryCode?: string;
  phoneNational?: string;
  cep: string;
  street?: string;
  addressNumber?: string;
  addressComplement?: string;
  neighborhood?: string;
  city: string;
  stateName?: string;
  stateCode: string;
  region?: string;
  ibge?: string;
}

export interface AdminClientListItem {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  city?: string;
  stateCode?: string;
  createdAt: string;
  isActive: boolean;
  lastLoginAt?: string;
}

export interface AdminUserAccountFields {
  isActive: boolean;
  lastLoginAt?: string;
  createdBy?: string;
}

export interface SupplierContact {
  id: string;
  city: string;
  state: string;
  whatsapp: string;
}

export interface SupplierProductLink {
  brand: string;
  line: string;
  isPrimary: boolean;
}

export interface SupplierPartner {
  name: string;
  role: string;
}

export interface CnpjLookupResult {
  legalName: string;
  tradeName: string;
  address: string;
  registrationStatus: string;
  email?: string;
  city?: string;
  state?: string;
  partners: SupplierPartner[];
}

export interface Supplier {
  id: string;
  legalName: string;
  tradeName?: string;
  cnpj: string;
  address?: string;
  registrationStatus?: string;
  partners?: SupplierPartner[];
  email?: string;
  isActive: boolean;
  contacts: SupplierContact[];
  productLinks: SupplierProductLink[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SupplierListItem {
  id: string;
  legalName: string;
  cnpj: string;
  email?: string;
  isActive: boolean;
  contactCount: number;
  productLinkCount: number;
  /** O fornecedor tem login próprio. */
  hasAccount?: boolean;
  /** Há alteração do fornecedor esperando aprovação. */
  pendingChangeRequest?: boolean;
}

/** Alterações que o fornecedor pede e só valem com aprovação do admin. */
export interface SupplierChangeSet {
  legalName?: string;
  cnpj?: string;
  productLinks?: { brand: string; line: string }[];
}

export interface SupplierChangeRequest {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  changes: SupplierChangeSet;
  adminNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

/** O que o fornecedor logado vê do próprio cadastro. */
export interface SupplierOwnProfile {
  supplier: Supplier;
  pendingRequest: SupplierChangeRequest | null;
  lastReviewedRequest: SupplierChangeRequest | null;
}

/** Login do fornecedor, visto pelo admin. */
export interface SupplierAccount {
  userId: string;
  email: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface SupplierContactInput {
  id?: string;
  city: string;
  state: string;
  whatsapp: string;
}

export interface SupplierInput {
  legalName: string;
  tradeName?: string;
  cnpj: string;
  address?: string;
  registrationStatus?: string;
  partners?: SupplierPartner[];
  email?: string;
  isActive?: boolean;
  contacts: SupplierContactInput[];
  productLinks?: SupplierProductLink[];
}

export interface SupplierImportResult {
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export interface Promotion {
  id: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  bannerDesktopUrl: string;
  bannerMobileUrl: string;
  startsAt?: string;
  endsAt?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionInput {
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  bannerDesktopUrl: string;
  bannerMobileUrl: string;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive?: boolean;
}

export interface AdminStats {
  totalApplicants: number;
  inactiveApplicants: number;
  newApplicantsThisMonth: number;
  activeApplicantsLast30Days: number;
  totalBudgets: number;
  budgetsByStatus: Record<string, number>;
  pendingBudgets: number;
  finalizedBudgets: number;
  gmvFinalized: number;
  profitFinalized: number;
  conversionRate: number;
  budgetsByType: Record<string, number>;
  catalog: {
    materialsCount: number;
    vehiclesCount: number;
    appliancesCount: number;
    vehiclesIncomplete: number;
  };
  activeSuppliers: number;
  totalSuppliers: number;
}

export interface AdminUserListItem extends AdminUserAccountFields {
  id: string;
  email: string;
  businessName: string;
  fullName?: string;
  city?: string;
  stateCode?: string;
  areasOfExpertise: string[];
  verifiedDocuments: boolean;
  createdAt: string;
  budgetCount: number;
  totalRevenue: number;
  pendingCount: number;
  lastBudgetDate?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  /**
   * Listas do admin: quantos itens há em cada situação (chave = valor do filtro, `all` = todos),
   * com os demais filtros aplicados, mas sem o de situação.
   */
  counts?: Record<string, number>;
  /** Orçamentos do admin: contagem por tipo (`all`, `Automotivo`, `Decorativo`) sem o filtro de tipo. */
  typeCounts?: Record<string, number>;
  /** Orçamentos do admin: soma do valor de todos os itens filtrados (não só da página). */
  totalValue?: number;
}

export interface AdminCreateUserPayload {
  businessName: string;
  email: string;
  password: string;
  profile: {
    fullName: string;
    phoneCountryCode?: string;
    phoneNational?: string;
    phone?: string;
    city?: string;
    stateCode?: string;
    street?: string;
    neighborhood?: string;
    cep?: string;
    experienceYears?: number;
    areasOfExpertise: AreaOfExpertise[];
  };
}

export interface AdminUpdateUserPayload {
  businessName?: string;
  email?: string;
  isActive?: boolean;
  newPassword?: string;
}

export interface AdminUserDetail {
  user: {
    id: string;
    email: string;
    businessName: string;
    createdAt: string;
  } & AdminUserAccountFields;
  profile: ApplicatorProfile | null;
  financialSettings: FinancialSettings | null;
  budgetSummary: {
    total: number;
    pending: number;
    approved: number;
    finalized: number;
    canceled: number;
    revenue: number;
    profit: number;
    avgTicket: number;
    lastBudgetDate?: string;
  };
  recentBudgets: Budget[];
}

export interface AdminBudgetListItem extends Budget {
  userId: string;
  businessName: string;
}

export interface DecorativeItem {
  id: string;
  name: string;
  width: number;
  height: number;
  complexity: 1 | 2 | 3;
  /** Quantidade de faces iguais (ex.: duplicar → ×2, ×3) */
  quantity?: number;
}

export type AreaOfExpertise = 
  | 'Superfície Plana' 
  | 'Veículos' 
  | 'Móveis e Eletros' 
  | 'Comunicação Visual' 
  | 'PPF';

export interface ApplicatorProfile {
  id: string;
  photoUrl?: string;
  fullName: string;
  rating: number; // 1-5
  experienceYears: number;
  /** Telefone formatado / E.164 para exibição */
  phone: string;
  phoneCountryCode?: string;
  phoneNational?: string;
  /** Linha única legada; gerada a partir dos campos estruturados */
  address: string;
  cep?: string;
  street?: string;
  addressNumber?: string;
  addressComplement?: string;
  neighborhood?: string;
  city?: string;
  stateName?: string;
  stateCode?: string;
  region?: string;
  ibge?: string;
  gia?: string;
  ddd?: string;
  siafi?: string;
  addressUnit?: string;
  viacepComplement?: string;
  areasOfExpertise: AreaOfExpertise[];
  verifiedDocuments: boolean;
  documentsUrls: string[];
}

export type ServiceRequestStatus =
  | 'Aguardando aceite'
  | 'Aceito'
  | 'Expirado'
  | 'Cancelado';

export type ProposalStatus = 'Enviada' | 'Aceita' | 'Recusada';

/** 'completo': aplicador fornece o material. 'mao_de_obra': cliente fornece. */
export type SupplyMode = 'completo' | 'mao_de_obra';

/** Proposta do aplicador com o material escolhido e o valor real. */
export interface ServiceRequestProposal {
  status: ProposalStatus;
  materialId: string;
  materialType: string;
  product: string;
  color: string;
  pricePerM2: number;
  price: number;
  note: string;
  clientReason: string;
  sentAt: string;
  respondedAt?: string;
  /** Material e valor de cada item do pedido; o preço acima é a soma. */
  items: ServiceRequestProposalItem[];
}

export interface ServiceRequestProposalItem {
  requestItemId: string;
  materialId: string;
  materialType: string;
  product: string;
  color: string;
  pricePerM2: number;
  price: number;
}

/** Item do pedido (um veículo, uma geladeira...) com escopo e estimativa próprios. */
export interface ServiceRequestItemRecord {
  id: string;
  subType?: string;
  scopeLabel: string;
  vehicleId?: string;
  partIds: string[];
  items: ServiceRequestItem[];
  materialType: string;
  clientMaterial?: { id: string; product: string; color: string };
  estimatedM2: number;
  estimatedHours: number;
  referencePricePerM2: number;
  suggestedPrice: number;
  priceMin: number;
  priceMax: number;
}

export interface ServiceRequestItem {
  name?: string;
  width: number;
  height: number;
  quantity?: number;
  complexity?: number;
}

export interface ServiceRequest {
  id: string;
  clientId: string;
  /** Sempre ao menos um; pedidos antigos chegam como um item só. */
  requestItems: ServiceRequestItemRecord[];
  /** Aceito e sem proposta: até quando o aplicador pode enviar o valor exato. */
  responseDeadline?: string;
  /** Por que o pedido voltou ao mural depois de ter sido aceito. */
  reopenedReason?: 'recusado' | 'prazo_resposta_expirado';
  status: ServiceRequestStatus;
  type: 'Automotivo' | 'Decorativo';
  subType?: string;
  scopeLabel: string;
  notes: string;
  vehicleId?: string;
  partIds: string[];
  items: ServiceRequestItem[];
  materialType: string;
  estimatedM2: number;
  estimatedHours: number;
  referencePricePerM2: number;
  suggestedPrice: number;
  priceMin: number;
  priceMax: number;
  city: string;
  stateCode: string;
  cep: string;
  acceptedBy?: string;
  acceptedAt?: string;
  budgetId?: string;
  expiresAt: string;
  createdAt: string;
  /** Preenchido para o cliente depois que alguém aceita. */
  applicator?: {
    name: string;
    businessName: string;
    phone: string;
    city: string;
  };
  /** Preenchido no mural e na lista de aceitos do aplicador. */
  clientName?: string;
  supplyMode: SupplyMode;
  /** Só aplicação: material que o cliente vai fornecer. */
  clientMaterial?: { id: string; product: string; color: string };
  proposal?: ServiceRequestProposal;
  /** Lado do aplicador: status do orçamento gerado no aceite. */
  budgetStatus?: string;
  client?: {
    name: string;
    phone: string;
    neighborhood: string;
  };
}

export interface PriceEstimate {
  estimatedM2: number;
  estimatedHours: number;
  referencePricePerM2: number;
  suggestedPrice: number;
  priceMin: number;
  priceMax: number;
  productCount: number;
  minPricePerM2: number;
  maxPricePerM2: number;
  laborOnly: boolean;
  scopeLabel: string;
}

export interface ClientCatalogVehicle {
  id: string;
  make: string;
  model: string;
  year: string;
  size: string;
  parts: { id: string; width: number; length: number }[];
}

export interface ClientCatalogMaterial {
  id: string;
  type: string;
  brand: string;
  line: string;
  colorTexture: string;
}

export interface ClientCatalog {
  vehicles: ClientCatalogVehicle[];
  materialTypes: string[];
  materials: ClientCatalogMaterial[];
  expiryHours: number;
}

export interface PlatformPricing {
  hourlyRate: number;
  profitMarginPercentage: number;
  taxPercentage: number;
  rangeBelowPercentage: number;
  rangeAbovePercentage: number;
  updatedAt?: string;
}

export type RegionRequestsResponse =
  | {
      eligible: true;
      city: string;
      stateCode: string;
      items: ServiceRequest[];
      /** Pedidos em que o aplicador estourou o prazo de resposta e está bloqueado. */
      blocked: { requestId: string; scopeLabel: string; blockedUntil: string }[];
    }
  | {
      eligible: false;
      reason: 'sem-perfil' | 'sem-regiao' | 'nao-verificado' | 'offline';
      city?: string;
      stateCode?: string;
      items: ServiceRequest[];
    };

export interface ApplicatorSummary {
  isAvailable: boolean;
  verifiedDocuments: boolean;
  city?: string;
  stateCode?: string;
  openRequestCount: number;
}

export interface ApplicatorAvailability {
  isAvailable: boolean;
  verifiedDocuments: boolean;
  city?: string;
  stateCode?: string;
  changedAt?: string;
}
