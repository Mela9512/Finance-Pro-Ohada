import {
  User, Company, JournalEntry, AccountSYSCOHADA, Customer, Supplier, Invoice,
  TreasuryAccount, TreasuryTransaction, FinancialReportBilan, CompteDeResultat, DashboardMetrics,
  Budget, BudgetComparisonRow, FiscalDeclaration, ImportBankStatementResult,
  ExtractedInvoiceDraft, AccountSuggestion, AnomalyReport, CashflowForecast,
  ClientRiskReport, SupplierAlertReport, FinancialVariationExplanation,
  BusinessPlan, CreateBusinessPlanDto, SuggestedHypotheses, CompanyProfileSuggestion,
  AuditLogPage, Immobilisation, CreateImmobilisationDto, ImmobilisationSynthese,
  StockArticle, StockArticleDetail, CreateArticleDto, CreateMouvementDto, StockSynthese,
  Commande, BonLivraison, CreateCommandeDto,
  Employee, CreateEmployeeDto, BulletinPaie, CreateBulletinDto,
  GedDocument, GedStats, DocumentCategory,
} from '@financepro/shared';

// En production sur Vercel, on passe toujours par le proxy same-origin `/api`
// défini dans vercel.json afin que les cookies de session et CSRF restent
// first-party (indispensable sur iPad / Safari iOS / tablettes dont ITP bloque
// les cookies tiers entre deux sous-domaines *.vercel.app).
const isVercelHosted =
  typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname);
const API_BASE = isVercelHosted ? '/api' : (import.meta.env.VITE_API_URL || '/api');

const CSRF_EXEMPT_PATHS = new Set([
  '/auth/login',
  '/auth/login-poste-key',
  '/auth/logout',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/accept-invite',
]);

export type ReportPeriodType =
  | 'JOURNALIER'
  | 'HEBDOMADAIRE'
  | 'MENSUEL'
  | 'TRIMESTRIEL'
  | 'SEMESTRIEL'
  | 'ANNUEL';

export interface ChatAttachmentPayload {
  name: string;
  mimeType: string;
  base64: string;
}

export interface PeriodicReportResult {
  title: string;
  subtitle: string;
  periodType: ReportPeriodType;
  periodLabel: string;
  startDate: string;
  endDate: string;
  generatedAt: string;
  companyName: string;
  markdown: string;
}

export interface ExportAiReportPayload {
  title: string;
  subtitle?: string;
  periodLabel?: string;
  contentMarkdown: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let csrfToken: string | null = null;

async function safeFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(
      0,
      'Impossible de joindre le serveur. Vérifiez votre connexion internet ou réessayez dans quelques instants.',
    );
  }
}

async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const res = await safeFetch(`${API_BASE}/auth/csrf-token`, { credentials: 'include' });
  if (!res.ok) {
    throw new ApiError(res.status, 'Impossible de récupérer le jeton de sécurité CSRF');
  }
  const data = await res.json().catch(() => null);
  if (!data?.csrfToken) {
    throw new ApiError(500, 'Jeton CSRF manquant dans la réponse serveur');
  }
  csrfToken = data.csrfToken;
  return csrfToken as string;
}

function resetCsrfToken() {
  csrfToken = null;
}

async function request<T>(path: string, options: RequestInit = {}, isCsrfRetry = false, isTransientRetry = false): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(options.headers as Record<string, string>) };

  const pathWithoutQuery = path.split('?')[0];
  if (method !== 'GET' && !CSRF_EXEMPT_PATHS.has(pathWithoutQuery)) {
    headers['X-CSRF-Token'] = await ensureCsrfToken();
  }

  const res = await safeFetch(`${API_BASE}${path}`, { ...options, method, headers, credentials: 'include' });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;

    // Si le jeton CSRF en mémoire est obsolète (redémarrage serveur, changement de session), on le renouvelle une fois.
    if (res.status === 403 && method !== 'GET' && !isCsrfRetry && /csrf/i.test(String(message))) {
      resetCsrfToken();
      return request<T>(path, options, true, isTransientRetry);
    }

    // Reprise silencieuse unique en cas de saturation transitoire de la base de données (503)
    if (res.status === 503 && !isTransientRetry && /base de données|occupée|temporairement/i.test(String(message))) {
      await new Promise((r) => setTimeout(r, 600));
      return request<T>(path, options, isCsrfRetry, true);
    }

    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, { credentials: 'include' });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(res.status, body.message || res.statusText);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const api = {
  async login(email: string, password: string): Promise<{ user: User; company: Company; companies?: Company[] }> {
    const result = await request<{ user: User; company: Company; companies?: Company[] }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    resetCsrfToken();
    await ensureCsrfToken().catch(() => undefined);
    return result;
  },

  async loginWithPosteKey(
    securityKey: string,
    posteId?: string,
  ): Promise<{ user: User; company: Company; companies?: Company[]; posteId: string }> {
    const result = await request<{ user: User; company: Company; companies?: Company[]; posteId: string }>(
      '/auth/login-poste-key',
      {
        method: 'POST',
        body: JSON.stringify({ securityKey: securityKey.trim(), ...(posteId ? { posteId } : {}) }),
      },
    );
    resetCsrfToken();
    await ensureCsrfToken().catch(() => undefined);
    return result;
  },

  async register(dto: { name: string; email: string; password: string; companyName: string }): Promise<{ user: User; company: Company; companies?: Company[] }> {
    const result = await request<{ user: User; company: Company; companies?: Company[] }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...dto, email: dto.email.trim() }),
    });
    resetCsrfToken();
    await ensureCsrfToken().catch(() => undefined);
    return result;
  },

  async logout(): Promise<void> {
    await request('/auth/logout', { method: 'POST' });
    resetCsrfToken();
  },

  getMe: () => request<{ user: User; company: Company; companies?: Company[] }>('/auth/me'),

  async createCompany(dto: { name: string; legalForm?: string; country?: string; currency?: string }): Promise<{ user: User; company: Company; companies: Company[] }> {
    const result = await request<{ user: User; company: Company; companies: Company[] }>('/auth/companies', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
    resetCsrfToken();
    await ensureCsrfToken();
    return result;
  },

  async switchCompany(companyId: string): Promise<{ user: User; company: Company; companies: Company[] }> {
    const result = await request<{ user: User; company: Company; companies: Company[] }>('/auth/switch-company', {
      method: 'POST',
      body: JSON.stringify({ companyId }),
    });
    resetCsrfToken();
    await ensureCsrfToken();
    return result;
  },

  async removeCompany(companyId: string): Promise<{ user: User; company: Company; companies: Company[] }> {
    const result = await request<{ user: User; company: Company; companies: Company[] }>(`/auth/companies/${encodeURIComponent(companyId)}`, {
      method: 'DELETE',
    });
    resetCsrfToken();
    await ensureCsrfToken();
    return result;
  },

  forgotPassword: (email: string) => request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }),
  getInvite: (token: string) => request<{ email: string; role: string; companyName: string }>(`/auth/invite/${token}`),
  async acceptInvite(dto: { token: string; name: string; password: string }): Promise<{ user: User; company: Company; companies?: Company[] }> {
    const result = await request<{ user: User; company: Company; companies?: Company[] }>('/auth/accept-invite', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
    resetCsrfToken();
    await ensureCsrfToken();
    return result;
  },

  getMetrics: () => request<DashboardMetrics>('/dashboard/metrics'),

  getAccounts: () => request<AccountSYSCOHADA[]>('/accounting/accounts'),
  getEntries: () => request<JournalEntry[]>('/accounting/entries'),
  createEntry: (dto: Omit<JournalEntry, 'id' | 'entryNumber' | 'isValidated' | 'createdAt' | 'createdBy'>) =>
    request<JournalEntry>('/accounting/entries', { method: 'POST', body: JSON.stringify(dto) }),
  reverseEntry: (id: string, reason?: string) =>
    request<JournalEntry>(`/accounting/entries/${encodeURIComponent(id)}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  getGrandLivre: (accountCode?: string) =>
    request<any[]>(`/accounting/grand-livre${accountCode ? `?accountCode=${encodeURIComponent(accountCode)}` : ''}`),
  getBalance: () => request<any[]>('/accounting/balance'),
  toggleExerciceStatus: (isClosed: boolean) =>
    request<Company>('/accounting/toggle-exercice', { method: 'POST', body: JSON.stringify({ isClosed }) }),
  getNextEntryNumber: (journalType: string, date: string) =>
    request<{ entryNumber: string }>(
      `/accounting/next-entry-number?journalType=${encodeURIComponent(journalType)}&date=${encodeURIComponent(date)}`
    ),
  downloadJournalPdf: (journalType: string = 'TOUS') => {
    const normalized = (journalType || 'TOUS').toUpperCase();
    const slug = normalized === 'TOUS' ? 'livre-journal-complet' : `journal-${normalized.toLowerCase()}`;
    const filename = `${slug}-${new Date().toISOString().substring(0, 10)}.pdf`;
    return downloadFile(`/accounting/journals/pdf?journalType=${encodeURIComponent(normalized)}`, filename);
  },

  getBilan: () => request<FinancialReportBilan>('/reports/bilan'),
  getCompteResultat: () => request<CompteDeResultat>('/reports/compte-resultat'),
  getTFT: () => request<any>('/reports/tft'),
  downloadBilanPdf: () => downloadFile('/reports/bilan/pdf', 'bilan.pdf'),
  downloadCompteResultatPdf: () => downloadFile('/reports/compte-resultat/pdf', 'compte-resultat.pdf'),
  downloadManagementReportPdf: () => downloadFile('/reports/management-report/pdf', 'rapport-gestion.pdf'),

  getFiscalDeclaration: (year: number, month: number) =>
    request<FiscalDeclaration>(`/reports/declaration-fiscale?year=${year}&month=${month}`),
  downloadFiscalDeclarationPdf: (year: number, month: number) =>
    downloadFile(`/reports/declaration-fiscale/pdf?year=${year}&month=${month}`, `declaration-fiscale-${year}-${month}.pdf`),

  getClients: () => request<Customer[]>('/clients'),
  createClient: (dto: { name: string; nif?: string; phone: string; email: string; address: string; creditLimit: number }) =>
    request<Customer>('/clients', { method: 'POST', body: JSON.stringify(dto) }),

  getSuppliers: () => request<Supplier[]>('/suppliers'),
  createSupplier: (dto: { name: string; nif?: string; phone: string; email: string; address: string }) =>
    request<Supplier>('/suppliers', { method: 'POST', body: JSON.stringify(dto) }),

  getTreasuryAccounts: () => request<TreasuryAccount[]>('/treasury/accounts'),
  createTreasuryAccount: (dto: { code: string; name: string; type: 'BANQUE' | 'CAISSE' | 'MOBILE_MONEY'; accountNumber?: string; rib?: string; currency?: string; balance?: number }) =>
    request<TreasuryAccount>('/treasury/accounts', { method: 'POST', body: JSON.stringify(dto) }),
  getTreasuryTransactions: () => request<TreasuryTransaction[]>('/treasury/transactions'),
  createTreasuryTransaction: (dto: Omit<TreasuryTransaction, 'id' | 'status'>) =>
    request<TreasuryTransaction>('/treasury/transactions', { method: 'POST', body: JSON.stringify(dto) }),
  importBankStatement: (treasuryAccountId: string, csvContent: string) =>
    request<ImportBankStatementResult>(`/treasury/accounts/${treasuryAccountId}/import-statement`, {
      method: 'POST',
      body: JSON.stringify({ csvContent }),
    }),

  getInvoices: () => request<Invoice[]>('/invoices'),
  createInvoice: (dto: Omit<Invoice, 'id' | 'invoiceNumber' | 'status' | 'amountPaid'>) =>
    request<Invoice>('/invoices', { method: 'POST', body: JSON.stringify(dto) }),
  validateInvoice: (id: string) => request<Invoice>(`/invoices/${id}/validate`, { method: 'PUT' }),
  downloadInvoicePdf: (id: string, invoiceNumber: string) => downloadFile(`/invoices/${id}/pdf`, `${invoiceNumber}.pdf`),

  getCompany: () => request<Company>('/admin/company'),
  updateCompany: (dto: Partial<Company>) => request<Company>('/admin/company', { method: 'PUT', body: JSON.stringify(dto) }),
  closeExercice: () => request<Company>('/admin/close-exercice', { method: 'POST' }),
  reopenExercice: () => request<Company>('/admin/reopen-exercice', { method: 'POST' }),
  getUsers: () => request<User[]>('/admin/users'),
  createUser: (dto: { email: string; password: string; name: string; role: string }) =>
    request<User>('/admin/users', { method: 'POST', body: JSON.stringify(dto) }),
  inviteUser: (dto: { email: string; role: string }) =>
    request<{ message: string }>('/admin/invite', { method: 'POST', body: JSON.stringify(dto) }),
  completeOnboarding: (dto: Partial<Company>) =>
    request<Company>('/admin/onboarding', { method: 'POST', body: JSON.stringify(dto) }),

  getPosteKeys: () =>
    request<Record<string, { posteId: string; isProtected: boolean; updatedAt?: string }>>('/admin/poste-keys'),
  getAdminPosteKeysReveal: () =>
    request<Record<string, { posteId: string; isProtected: boolean; securityKey?: string | null; updatedAt?: string }>>(
      '/admin/poste-keys/reveal',
    ),
  setPosteKey: (posteId: string, securityKey: string) =>
    request<{ posteId: string; isProtected: boolean; securityKey?: string | null; updatedAt?: string }>(
      `/admin/poste-keys/${encodeURIComponent(posteId)}`,
      { method: 'PUT', body: JSON.stringify({ securityKey }) },
    ),
  removePosteKey: (posteId: string) =>
    request<{ posteId: string; isProtected: boolean }>(
      `/admin/poste-keys/${encodeURIComponent(posteId)}`,
      { method: 'DELETE' },
    ),
  verifyPosteKey: (posteId: string, securityKey: string) =>
    request<{ valid: boolean; posteId: string }>(
      `/admin/poste-keys/${encodeURIComponent(posteId)}/verify`,
      { method: 'POST', body: JSON.stringify({ securityKey }) },
    ),

  getWorkspaceSync: () =>
    request<{
      companyUpdatedAt: string;
      company: Company;
      posteHolders: Record<string, string>;
      posteDailyState: Record<string, { date: string; dismissedIds: string[]; closedAt: string | null }>;
      posteKeys: Record<string, { posteId: string; isProtected: boolean; updatedAt?: string }>;
    }>('/admin/workspace-sync'),
  getPosteHolders: () => request<Record<string, string>>('/admin/poste-holders'),
  setPosteHolder: (posteId: string, holderName: string) =>
    request<Record<string, string>>(`/admin/poste-holders/${encodeURIComponent(posteId)}`, {
      method: 'PUT',
      body: JSON.stringify({ holderName }),
    }),
  setPosteDailyState: (
    posteId: string,
    payload: { date: string; dismissedIds: string[]; closedAt?: string | null },
  ) =>
    request<Record<string, { date: string; dismissedIds: string[]; closedAt: string | null }>>(
      `/admin/poste-daily-state/${encodeURIComponent(posteId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
    ),
  updateAcsStatus: (payload: {
    reference?: string;
    cnpsEmployerNumber?: string;
    issueDate?: string;
    validUntil?: string;
    qrVerificationUrl?: string;
    notes?: string;
  }) =>
    request<Company>('/admin/acs', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getBudgets: (exercice: number) => request<Budget[]>(`/budget?exercice=${exercice}`),
  getBudgetComparison: (exercice: number) => request<BudgetComparisonRow[]>(`/budget/comparison?exercice=${exercice}`),
  upsertBudget: (dto: { accountCode: string; exercice: number; period?: number; amountBudgeted: number }) =>
    request<Budget>('/budget', { method: 'POST', body: JSON.stringify(dto) }),
  deleteBudget: (id: string) => request<void>(`/budget/${id}`, { method: 'DELETE' }),

  aiExtractInvoice: (fileBase64: string, mimeType: string) =>
    request<ExtractedInvoiceDraft>('/ai/invoice-ocr', { method: 'POST', body: JSON.stringify({ fileBase64, mimeType }) }),
  aiSuggestAccount: (wording: string) => request<AccountSuggestion>(`/ai/suggest-account?wording=${encodeURIComponent(wording)}`),
  aiSuggestEntry: (wording: string, amount?: number) =>
    request<any>('/ai/suggest-entry', { method: 'POST', body: JSON.stringify({ wording, amount }) }),
  aiGetAnomalies: () => request<AnomalyReport>('/ai/anomalies'),
  aiChat: (
    question: string,
    currentScreen?: string,
    history?: Array<{ role: 'user' | 'assistant'; content: string }>,
    attachment?: ChatAttachmentPayload,
  ) =>
    request<{ answer: string }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ question, currentScreen, history, attachment }),
    }),
  aiGeneratePeriodicReport: (dto: {
    periodType: ReportPeriodType;
    referenceDate?: string;
    focus?: string;
  }) =>
    request<PeriodicReportResult>('/ai/periodic-report', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  aiExportReportPdf: async (dto: ExportAiReportPayload, isCsrfRetry = false): Promise<void> => {
    const token = await ensureCsrfToken();
    const res = await fetch(`${API_BASE}/ai/export-report/pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
      },
      body: JSON.stringify(dto),
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: res.statusText }));
      const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;
      if (res.status === 403 && !isCsrfRetry && /csrf/i.test(String(message))) {
        resetCsrfToken();
        return api.aiExportReportPdf(dto, true);
      }
      throw new ApiError(res.status, message);
    }
    const blob = await res.blob();
    const slug =
      (dto.title || 'rapport-ia')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 50) || 'rapport-ia';
    const filename = `${slug}-${new Date().toISOString().substring(0, 10)}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },
  aiGetCashflowForecast: () => request<CashflowForecast>('/ai/cashflow-forecast'),
  aiGetClientsRisk: () => request<ClientRiskReport>('/ai/clients-risk'),
  aiGetSuppliersOverdue: () => request<SupplierAlertReport>('/ai/suppliers-overdue'),
  aiExplainVariation: () => request<FinancialVariationExplanation>('/ai/explain-variation'),
  aiSuggestBudget: (accountCode: string, exercice: number) =>
    request<{ accountCode: string; basedOnYear: number; suggestedAmount: number }>(
      `/ai/suggest-budget?accountCode=${encodeURIComponent(accountCode)}&exercice=${exercice}`,
    ),
  aiSuggestCompanyProfile: (
    companyName: string,
    sector: string,
    legalFormOptions: string[],
    taxRegimeOptions: string[],
    moduleOptions: { id: string; label: string }[],
  ) =>
    request<CompanyProfileSuggestion>('/ai/suggest-company-profile', {
      method: 'POST',
      body: JSON.stringify({ companyName, sector, legalFormOptions, taxRegimeOptions, moduleOptions }),
    }),

  getAuditLog: (params: { page?: number; limit?: number; action?: string; entityType?: string; userId?: string; from?: string; to?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return request<AuditLogPage>(`/audit?${qs.toString()}`);
  },
  getAuditActions: () => request<string[]>('/audit/actions'),

  getImmobilisations: () => request<Immobilisation[]>('/immobilisations'),
  getImmobilisation: (id: string) => request<Immobilisation>(`/immobilisations/${id}`),
  createImmobilisation: (dto: CreateImmobilisationDto) =>
    request<Immobilisation>('/immobilisations', { method: 'POST', body: JSON.stringify(dto) }),
  cederImmobilisation: (id: string, dto: { dateCession: string; valeurCession: number }) =>
    request<Immobilisation>(`/immobilisations/${id}/cession`, { method: 'POST', body: JSON.stringify(dto) }),
  getImmobilisationsSynthese: (year: number) =>
    request<ImmobilisationSynthese>(`/immobilisations/synthese?year=${year}`),
  genererDotationImmobilisations: (year: number) =>
    request<{ entry: unknown; totalDotation: number; nbImmobilisations: number }>('/immobilisations/generer-dotation', {
      method: 'POST',
      body: JSON.stringify({ year }),
    }),

  getStockArticles: () => request<StockArticle[]>('/stocks/articles'),
  getStockArticle: (id: string) => request<StockArticleDetail>(`/stocks/articles/${id}`),
  createStockArticle: (dto: CreateArticleDto) =>
    request<StockArticle>('/stocks/articles', { method: 'POST', body: JSON.stringify(dto) }),
  createStockMouvement: (dto: CreateMouvementDto) =>
    request<unknown>('/stocks/mouvements', { method: 'POST', body: JSON.stringify(dto) }),
  getStockSynthese: () => request<StockSynthese>('/stocks/synthese'),

  getCommandes: () => request<Commande[]>('/commandes'),
  getBonsLivraison: () => request<BonLivraison[]>('/commandes/bons-livraison'),
  createCommande: (dto: CreateCommandeDto) =>
    request<Commande>('/commandes', { method: 'POST', body: JSON.stringify(dto) }),
  confirmerCommande: (id: string) => request<Commande>(`/commandes/${id}/confirmer`, { method: 'POST' }),
  annulerCommande: (id: string) => request<Commande>(`/commandes/${id}/annuler`, { method: 'POST' }),
  livrerCommande: (id: string) => request<BonLivraison>(`/commandes/${id}/livrer`, { method: 'POST' }),
  facturerBonLivraison: (id: string, dueDate: string) =>
    request<Invoice>(`/commandes/bons-livraison/${id}/facturer`, { method: 'POST', body: JSON.stringify({ dueDate }) }),

  getEmployees: () => request<Employee[]>('/paie/employees'),
  getNextEmployeeMatricule: () => request<{ matricule: string }>('/paie/employees/next-matricule'),
  createEmployee: (dto: CreateEmployeeDto) =>
    request<Employee>('/paie/employees', { method: 'POST', body: JSON.stringify(dto) }),
  updateEmployee: (id: string, dto: Partial<CreateEmployeeDto>) =>
    request<Employee>(`/paie/employees/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(dto) }),
  getBulletins: () => request<BulletinPaie[]>('/paie/bulletins'),
  createBulletin: (dto: CreateBulletinDto) =>
    request<BulletinPaie>('/paie/bulletins', { method: 'POST', body: JSON.stringify(dto) }),
  validerBulletin: (id: string) => request<BulletinPaie>(`/paie/bulletins/${id}/valider`, { method: 'POST' }),
  payerBulletin: (id: string, paymentMethod?: string) =>
    request<BulletinPaie>(`/paie/bulletins/${encodeURIComponent(id)}/payer`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod }),
    }),
  deleteBulletin: (id: string) =>
    request<{ deleted: boolean }>(`/paie/bulletins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  downloadBulletinPdf: (id: string, filename: string) =>
    downloadFile(`/paie/bulletins/${encodeURIComponent(id)}/pdf`, filename),
  downloadPaymentProofPdf: (year?: number, month?: number) => {
    const qs = new URLSearchParams();
    if (year) qs.set('year', String(year));
    if (month) qs.set('month', String(month));
    const suffix = year && month ? `${year}-${String(month).padStart(2, '0')}` : year ? `${year}` : 'global';
    return downloadFile(
      `/paie/bulletins/justificatif-paiement/pdf${qs.toString() ? `?${qs.toString()}` : ''}`,
      `justificatif-paiement-salaires-${suffix}.pdf`,
    );
  },
  downloadRhDocumentPdf: async (
    employeeId: string,
    payload: {
      type: 'certificat-travail' | 'attestation-salaire' | 'attestation-travail' | 'solde-tout-compte';
      dateSortie?: string;
      postesSuccessifs?: Array<{ poste: string; debut: string; fin: string }>;
      destinataire?: string;
      signataireNom?: string;
      signataireFonction?: string;
      lieuSignature?: string;
      dateSignature?: string;
      includeNet?: boolean;
      modePaiement?: string;
      soldeItems?: Array<{ label: string; amount: number; isDeduction?: boolean }>;
    },
    filename: string,
    isCsrfRetry = false,
  ): Promise<void> => {
    const token = await ensureCsrfToken();
    const res = await fetch(`${API_BASE}/paie/employees/${encodeURIComponent(employeeId)}/document/pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
      },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: res.statusText }));
      const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;
      if (res.status === 403 && !isCsrfRetry && /csrf/i.test(String(message))) {
        resetCsrfToken();
        return api.downloadRhDocumentPdf(employeeId, payload, filename, true);
      }
      throw new ApiError(res.status, message);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },

  getBusinessPlans: () => request<BusinessPlan[]>('/business-plan'),
  getBusinessPlan: (id: string) => request<BusinessPlan>(`/business-plan/${id}`),
  createBusinessPlan: (dto: CreateBusinessPlanDto) =>
    request<BusinessPlan>('/business-plan', { method: 'POST', body: JSON.stringify(dto) }),
  deleteBusinessPlan: (id: string) => request<void>(`/business-plan/${id}`, { method: 'DELETE' }),
  suggestBusinessPlanHypotheses: (title: string, description: string) =>
    request<SuggestedHypotheses>('/business-plan/suggest-hypotheses', { method: 'POST', body: JSON.stringify({ title, description }) }),
  downloadBusinessPlanPdf: (id: string) => downloadFile(`/business-plan/${id}/pdf`, `business-plan-${id}.pdf`),

  // ─── GED — Gestion Électronique de Documents ─────────────────────────────
  getDocuments: (category?: string) =>
    request<GedDocument[]>(`/documents${category && category !== 'ALL' ? `?category=${category}` : ''}`),
  getDocumentStats: () => request<GedStats>('/documents/stats'),
  getDocumentDownloadUrl: (id: string) => request<{ url: string }>(`/documents/${id}/download-url`),
  downloadDocument: (id: string, filename: string) =>
    downloadFile(`/documents/${id}/download`, filename || 'document'),
  fetchDocumentBlobUrl: async (id: string): Promise<{ blobUrl: string; mimeType: string }> => {
    const res = await fetch(`${API_BASE}/documents/${id}/view`, { credentials: 'include' });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: res.statusText }));
      const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;
      throw new ApiError(res.status, message);
    }
    const blob = await res.blob();
    return {
      blobUrl: URL.createObjectURL(blob),
      mimeType: blob.type || res.headers.get('Content-Type') || 'application/octet-stream',
    };
  },
  uploadDocument: async (
    file: File,
    opts: { name?: string; category?: DocumentCategory; tags?: string[]; linkedPieceNumber?: string },
    isCsrfRetry = false,
  ): Promise<GedDocument> => {
    const token = await ensureCsrfToken();
    const formData = new FormData();
    formData.append('file', file);
    if (opts.name) formData.append('name', opts.name);
    if (opts.category) formData.append('category', opts.category);
    if (opts.tags?.length) formData.append('tags', opts.tags.join(','));
    if (opts.linkedPieceNumber) formData.append('linkedPieceNumber', opts.linkedPieceNumber);
    const res = await fetch(`${API_BASE}/documents/upload`, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': token,
      },
      body: formData,
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: res.statusText }));
      const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;
      if (res.status === 403 && !isCsrfRetry && /csrf/i.test(String(message))) {
        resetCsrfToken();
        return api.uploadDocument(file, opts, true);
      }
      throw new ApiError(res.status, message);
    }
    return res.json();
  },
  reuploadDocumentFile: async (id: string, file: File, isCsrfRetry = false): Promise<GedDocument> => {
    const token = await ensureCsrfToken();
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/documents/${id}/reupload`, {
      method: 'POST',
      headers: {
        'X-CSRF-Token': token,
      },
      body: formData,
      credentials: 'include',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: res.statusText }));
      const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;
      if (res.status === 403 && !isCsrfRetry && /csrf/i.test(String(message))) {
        resetCsrfToken();
        return api.reuploadDocumentFile(id, file, true);
      }
      throw new ApiError(res.status, message);
    }
    return res.json();
  },
  deleteDocument: (id: string) => request<void>(`/documents/${id}`, { method: 'DELETE' }),
};
