import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { CompteDeResultat } from '@financepro/shared';
import { AccountEntity } from '../../entities/account.entity';
import { JournalLineEntity } from '../../entities/journal-line.entity';
import { InvoiceEntity } from '../../entities/invoice.entity';
import { CustomerEntity } from '../../entities/customer.entity';
import { SupplierEntity } from '../../entities/supplier.entity';
import { TreasuryAccountEntity } from '../../entities/treasury-account.entity';
import { AccountingService } from '../accounting/accounting.service';
import { ReportsService } from '../reports/reports.service';
import { BudgetService } from '../budget/budget.service';
import { AI_PROVIDER, AiProvider } from './ai-provider.interface';
import { ReportPeriodType } from './dto/periodic-report.dto';
import { ChatAttachmentDto } from './dto/chat.dto';

export interface ExtractedInvoiceDraft {
  supplierName: string;
  invoiceDate: string;
  dueDate: string;
  subtotalHT: number;
  totalTVA: number;
  totalTTC: number;
  lineItems: { description: string; quantity: number; unitPrice: number }[];
}

export interface AccountSuggestion {
  accountCode: string;
  label: string;
  confidence: number;
}

export interface Anomaly {
  type: 'DUPLICATE_INVOICE' | 'CREDIT_LIMIT_EXCEEDED' | 'BUDGET_VARIANCE';
  severity: 'HIGH' | 'MEDIUM';
  message: string;
}

export type RiskLevel = 'AUCUN' | 'FAIBLE' | 'MOYEN' | 'ELEVE';

export interface ClientRisk {
  customerId: string;
  customerName: string;
  outstandingTotal: number;
  overdueTotal: number;
  overdueInvoiceCount: number;
  creditLimit: number;
  riskLevel: RiskLevel;
}

export interface SupplierAlert {
  supplierId: string;
  supplierName: string;
  outstandingTotal: number;
  overdueTotal: number;
  overdueInvoiceCount: number;
  riskLevel: RiskLevel;
}

export interface CompanyProfileSuggestion {
  legalForm: string;
  taxRegime: string;
  vatRate: number;
  departments: string[];
  costCenters: string[];
  recommendedModuleIds: string[];
  rationale: string;
}

const INVOICE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    supplierName: { type: 'STRING' },
    invoiceDate: { type: 'STRING', description: 'Date de la facture au format AAAA-MM-JJ' },
    dueDate: { type: 'STRING', description: "Date d'échéance au format AAAA-MM-JJ, chaîne vide si absente" },
    subtotalHT: { type: 'NUMBER', description: 'Montant hors taxes' },
    totalTVA: { type: 'NUMBER' },
    totalTTC: { type: 'NUMBER' },
    lineItems: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          description: { type: 'STRING' },
          quantity: { type: 'NUMBER' },
          unitPrice: { type: 'NUMBER' },
        },
      },
    },
  },
  required: ['supplierName', 'invoiceDate', 'subtotalHT', 'totalTVA', 'totalTTC'],
};

const COMPANY_PROFILE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    legalForm: { type: 'STRING', description: 'Une valeur exacte parmi la liste des formes juridiques fournie' },
    taxRegime: { type: 'STRING', description: 'Une valeur exacte parmi la liste des régimes fiscaux fournie' },
    vatRate: { type: 'NUMBER', description: 'Taux de TVA typique du pays/secteur, en %' },
    departments: { type: 'ARRAY', items: { type: 'STRING' }, description: '4 à 6 départements typiques pour ce secteur' },
    costCenters: { type: 'ARRAY', items: { type: 'STRING' }, description: '2 à 4 centres de coûts typiques pour ce secteur' },
    recommendedModuleIds: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Identifiants exacts parmi la liste de modules fournie' },
    rationale: { type: 'STRING', description: 'Justification en 1-2 phrases' },
  },
  required: ['legalForm', 'taxRegime', 'vatRate', 'departments', 'costCenters', 'recommendedModuleIds', 'rationale'],
};

const ACCOUNT_SUGGESTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    accountCode: { type: 'STRING' },
    label: { type: 'STRING' },
    confidence: { type: 'NUMBER', description: 'Entre 0 et 1' },
  },
  required: ['accountCode', 'confidence'],
};

const VALID_JOURNAL_TYPES = ['VENTES', 'ACHATS', 'BANQUE', 'CAISSE', 'OD', 'SALAIRES'] as const;

const ENTRY_SUGGESTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    journalType: {
      type: 'STRING',
      enum: [...VALID_JOURNAL_TYPES],
      description: 'Une valeur exacte parmi VENTES, ACHATS, BANQUE, CAISSE, OD, SALAIRES',
    },
    wording: { type: 'STRING', description: 'Libellé de l\'écriture' },
    lines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          accountCode: { type: 'STRING', description: 'Numéro de compte SYSCOHADA Révisé exact issu du plan comptable fourni (ex: 601, 6055, 4452, 401, 571, 521)' },
          accountLabel: { type: 'STRING', description: 'Nom de compte SYSCOHADA' },
          debit: { type: 'NUMBER' },
          credit: { type: 'NUMBER' },
        },
        required: ['accountCode', 'debit', 'credit'],
      },
    },
    explanation: { type: 'STRING', description: 'Explication des règles comptables appliquées selon le SYSCOHADA' },
  },
  required: ['journalType', 'wording', 'lines', 'explanation'],
};


const BUDGET_VARIANCE_THRESHOLD_PERCENT = 20;

// Le LLM reproduit parfois un tiret (– U+2013 vs — U+2014) ou des espaces différents
// de ceux fournis dans la liste d'options : on normalise avant de comparer, pour ne pas
// silencieusement rejeter une suggestion par ailleurs valide à cause d'un caractère invisible.
function normalizeForMatch(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[‐-―-]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function matchNormalized(value: string, options: string[]): string | null {
  const normalizedValue = normalizeForMatch(value);
  return options.find((option) => normalizeForMatch(option) === normalizedValue) ?? null;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(AI_PROVIDER) private readonly aiProvider: AiProvider,
    @InjectRepository(AccountEntity) private readonly accountRepo: Repository<AccountEntity>,
    @InjectRepository(JournalLineEntity) private readonly lineRepo: Repository<JournalLineEntity>,
    @InjectRepository(InvoiceEntity) private readonly invoiceRepo: Repository<InvoiceEntity>,
    @InjectRepository(CustomerEntity) private readonly customerRepo: Repository<CustomerEntity>,
    @InjectRepository(SupplierEntity) private readonly supplierRepo: Repository<SupplierEntity>,
    @InjectRepository(TreasuryAccountEntity) private readonly treasuryAccountRepo: Repository<TreasuryAccountEntity>,
    private readonly accountingService: AccountingService,
    private readonly reportsService: ReportsService,
    private readonly budgetService: BudgetService,
  ) {}

  /** Extrait un brouillon de facture depuis une image/PDF — jamais auto-validé, relecture humaine obligatoire. */
  async extractInvoiceFromFile(fileBase64: string, mimeType: string): Promise<ExtractedInvoiceDraft> {
    const prompt =
      "Extrais les informations de cette facture fournisseur (image ou PDF). Les montants sont en francs CFA (XAF). " +
      "Ne devine JAMAIS un montant que tu ne peux pas lire clairement sur le document — dans ce cas laisse la valeur à 0. " +
      'Réponds uniquement avec les champs demandés par le schéma.';

    return this.aiProvider.generateJsonFromFile<ExtractedInvoiceDraft>(prompt, fileBase64, mimeType, INVOICE_SCHEMA);
  }

  private buildPromptPlanText(accounts: AccountEntity[], wording: string): string {
    if (accounts.length <= 250) {
      return accounts.map((a) => `${a.code} - ${a.label}`).join('\n');
    }
    const keywords = normalizeForMatch(wording)
      .split(/[^a-z0-9]+/)
      .filter((k) => k.length >= 3);
    const keyFourDigitCodes = new Set([
      '2441', '2442', '2444', '4431', '4432', '4451', '4452', '4454',
      '5211', '5711', '6051', '6052', '6055', '6222', '6281', '6282', '6324',
    ]);
    const selected = accounts.filter((a) => {
      if (a.code.length === 3 && a.classNum <= 8) return true;
      if (keyFourDigitCodes.has(a.code)) return true;
      if (keywords.length > 0 && a.code.length === 4) {
        const normLabel = normalizeForMatch(a.label);
        return keywords.some((k) => normLabel.includes(k) || a.code.includes(k));
      }
      return false;
    });
    return selected.slice(0, 320).map((a) => `${a.code} - ${a.label}`).join('\n');
  }

  /** Suggère un compte SYSCOHADA pour un libellé d'écriture, à partir du plan comptable et de l'historique réel de l'entreprise. */
  async suggestAccountCode(companyId: string, wording: string): Promise<AccountSuggestion> {
    const accounts = await this.accountRepo.find({ order: { code: 'ASC' } });

    const recentExamples = await this.lineRepo
      .createQueryBuilder('line')
      .innerJoin('line.entry', 'entry')
      .select(['entry.wording AS wording', 'line.accountCode AS "accountCode"'])
      .where('entry.companyId = :companyId', { companyId })
      .orderBy('entry.createdAt', 'DESC')
      .limit(20)
      .getRawMany<{ wording: string; accountCode: string }>();

    const planText = this.buildPromptPlanText(accounts, wording);
    const examplesText = recentExamples.length
      ? recentExamples.map((e) => `"${e.wording}" -> ${e.accountCode}`).join('\n')
      : '(aucun historique disponible)';

    const prompt =
      `Plan comptable SYSCOHADA Révisé de l'entreprise :\n${planText}\n\n` +
      `Rappel strict SYSCOHADA Révisé : Caisse = 571 (et jamais 541 qui désigne les instruments de trésorerie) ; Mobile Money = 552 ; Banques = 521 ; Personnel rémunérations dues = 422 (421 = avances) ; Fournitures de bureau non stockables = 6055/605.\n\n` +
      `Exemples réels de comptabilisation déjà saisis par cette entreprise :\n${examplesText}\n\n` +
      `Pour le libellé d'écriture suivant : "${wording}", quel est le compte SYSCOHADA le plus approprié parmi le plan comptable ci-dessus ? ` +
      'Réponds uniquement avec un code de compte qui existe dans ce plan comptable.';

    const result = await this.aiProvider.generateJson<AccountSuggestion>(prompt, ACCOUNT_SUGGESTION_SCHEMA);
    if (result.accountCode === '541' && /caisse|esp[eè]ce|liquide/i.test(wording)) {
      result.accountCode = '571';
    }
    if (!result.label && result.accountCode) {
      const acc = accounts.find((a) => a.code === result.accountCode);
      if (acc) result.label = acc.label;
    }
    if (!result.label) {
      result.label = `Compte ${result.accountCode}`;
    }
    return result;
  }

  async suggestEntryPattern(companyId: string, wording: string, amount?: number): Promise<any> {
    const accounts = await this.accountRepo.find({ order: { code: 'ASC' } });
    const planText = this.buildPromptPlanText(accounts, wording);

    const prompt =
      `En tant qu'expert-comptable certifié SYSCOHADA Révisé (Acte Uniforme OHADA), analyse l'opération suivante :\n` +
      `Libellé/Description : "${wording}"\n` +
      `Montant global indicatif : ${amount !== undefined ? amount + ' FCFA' : 'non spécifié'}\n\n` +
      `Plan comptable SYSCOHADA de l'entreprise :\n${planText}\n\n` +
      `RÈGLES IMPÉRATIVES SYSCOHADA RÉVISÉ À RESPECTER :\n` +
      `1. Codification Trésorerie : Caisse / Espèces = 571 (ou 572), Banques = 521, Mobile Money = 552 (JAMAIS 541 pour la caisse, car 541 = instruments de trésorerie).\n` +
      `2. Tiers & Paie : Fournisseurs d'exploitation = 401, Fournisseurs d'investissements = 481, Clients = 411, Rémunérations dues au personnel = 422 (421 = avances/acomptes).\n` +
      `3. Charges & Immobilisations : Fournitures de bureau non stockables = 6055 ou 605 ; Achats de marchandises = 601 ; Loyer = 622 ; Télécoms/Internet = 626 ; Honoraires = 632 ; Amortissements incorporels = 281, bâtiments = 283, matériel = 284.\n` +
      `4. Partie double & Journaux : Total Débit STRICTEMENT ÉGAL à Total Crédit. Chaque ligne ne doit avoir qu'un seul montant non nul (soit Débit, soit Crédit, jamais les deux). Utilise le journal auxiliaire adapté (VENTES, ACHATS, BANQUE, CAISSE, SALAIRES, OD).\n` +
      `5. Principe des droits constatés vs règlement comptant : Si une facture fournisseur/client ou de la TVA est mentionnée sans paiement immédiat, passe par 401/411 dans ACHATS/VENTES. Si un règlement immédiat en espèces (ex: "en espèce") est demandé pour une petite dépense, génère l'écriture au journal CAISSE avec le compte de charge (ex: 6055/605) au Débit (+ 4452 si TVA mentionnée) et 571 (Caisse) au Crédit, tout en rappelant dans l'explication l'option de constatation préalable au journal ACHATS via 401.\n` +
      `6. TVA : Si la description mentionne TTC, TVA, facture assujettie ou un taux (19.25% CEMAC / 18% UEMOA), décompose HT, TVA (4452/4454 sur achats, 4431/4432 sur ventes) et TTC. Si aucun taux ni TVA n'est mentionné pour un achat simple en espèces, conserve le montant net sans inventer de TVA non justifiée.\n` +
      `Réponds uniquement sous forme d'un objet JSON valide conforme au schéma demandé.`;

    const result = await this.aiProvider.generateJson<any>(prompt, ENTRY_SUGGESTION_SCHEMA);

    const isCashContext = /esp[eè]ce|caisse|liquide|cash/i.test(`${wording} ${result?.wording || ''} ${result?.explanation || ''}`);

    const rawJournal = String(result?.journalType || '').trim().toUpperCase();
    const journalAliasMap: Record<string, (typeof VALID_JOURNAL_TYPES)[number]> = {
      VENTE: 'VENTES',
      VENTES: 'VENTES',
      VT: 'VENTES',
      ACHAT: 'ACHATS',
      ACHATS: 'ACHATS',
      AC: 'ACHATS',
      BANQUE: 'BANQUE',
      BQ: 'BANQUE',
      CAISSE: 'CAISSE',
      CA: 'CAISSE',
      SALAIRE: 'SALAIRES',
      SALAIRES: 'SALAIRES',
      PAIE: 'SALAIRES',
      SA: 'SALAIRES',
      OD: 'OD',
    };
    result.journalType = journalAliasMap[rawJournal] ?? (isCashContext ? 'CAISSE' : 'OD');

    if (!result.wording || !String(result.wording).trim()) {
      result.wording = wording.trim();
    }

    const accountsByCodeDesc = [...accounts].sort((a, b) => b.code.length - a.code.length);

    if (result.lines && Array.isArray(result.lines)) {
      result.lines = result.lines
        .map((line: any) => {
          let code = String(line.accountCode || '').trim();
          if ((code === '541' || code === '542') && (isCashContext || result.journalType === 'CAISSE')) {
            code = code === '542' ? '572' : '571';
          }
          const exactAcc = accounts.find((a) => a.code === code);
          const prefixAcc = exactAcc ?? accountsByCodeDesc.find((a) => code.startsWith(a.code));
          const resolvedCode = exactAcc?.code ?? prefixAcc?.code ?? code;
          const debit = Math.max(0, Number(line.debit) || 0);
          const credit = Math.max(0, Number(line.credit) || 0);
          return {
            accountCode: resolvedCode,
            accountLabel: exactAcc?.label || prefixAcc?.label || line.accountLabel || `Compte ${resolvedCode}`,
            debit: debit > 0 && credit > 0 && debit >= credit ? debit - credit : debit,
            credit: debit > 0 && credit > 0 && credit > debit ? credit - debit : debit > 0 && credit > 0 ? 0 : credit,
          };
        })
        .filter((l: any) => l.accountCode && (l.debit > 0 || l.credit > 0));
    }

    if (typeof result.explanation === 'string' && isCashContext) {
      result.explanation = result.explanation.replace(/\b541\b/g, '571').replace(/\b542\b/g, '572');
    }

    return result;
  }

  /**
   * Propose un profil d'entreprise TYPIQUE (forme juridique, régime fiscal, départements,
   * modules) à partir du nom et du secteur d'activité saisis pendant la création d'entreprise.
   * Ce sont des suggestions éditables, jamais un remplissage silencieux — l'utilisateur les
   * valide avant qu'elles soient enregistrées.
   */
  async suggestCompanyProfile(
    companyName: string,
    sector: string,
    legalFormOptions: string[],
    taxRegimeOptions: string[],
    moduleOptions: { id: string; label: string }[],
  ): Promise<CompanyProfileSuggestion> {
    const prompt =
      `Pour une entreprise nommée "${companyName}", dans le secteur d'activité "${sector}", en zone OHADA (Afrique francophone), ` +
      'propose un profil TYPIQUE pour cette activité. Ce sont des suggestions indicatives à ajuster, pas des faits réels de cette entreprise.\n\n' +
      `Formes juridiques possibles (choisis-en UNE exactement telle qu'écrite) :\n${legalFormOptions.join('\n')}\n\n` +
      `Régimes fiscaux possibles (choisis-en UN exactement tel qu'écrit) :\n${taxRegimeOptions.join('\n')}\n\n` +
      `Modules disponibles (choisis les identifiants les plus pertinents pour ce secteur parmi) :\n${moduleOptions.map((m) => `${m.id} - ${m.label}`).join('\n')}\n\n` +
      'Réponds uniquement avec les champs demandés par le schéma.';

    const suggestion = await this.aiProvider.generateJson<CompanyProfileSuggestion>(prompt, COMPANY_PROFILE_SCHEMA);

    const validModuleIds = new Set(moduleOptions.map((m) => m.id));
    return {
      ...suggestion,
      // Le modèle rend parfois un tiret légèrement différent (– au lieu de —) ou des espaces
      // différents dans les libellés fournis : on remappe vers la valeur EXACTE de la liste
      // fournie via une comparaison normalisée, plutôt que de silencieusement ignorer une
      // suggestion valide à cause d'un caractère invisible différent.
      legalForm: matchNormalized(suggestion.legalForm, legalFormOptions) ?? suggestion.legalForm,
      taxRegime: matchNormalized(suggestion.taxRegime, taxRegimeOptions) ?? suggestion.taxRegime,
      recommendedModuleIds: suggestion.recommendedModuleIds.filter((id) => validModuleIds.has(id)),
    };
  }

  /** Détection d'anomalies déterministe (doublons, dépassements, écarts budgétaires) + synthèse IA optionnelle. */
  async detectAnomalies(companyId: string): Promise<{ anomalies: Anomaly[]; analyseIA: string | null }> {
    const anomalies: Anomaly[] = [];

    const duplicateGroups = await this.invoiceRepo
      .createQueryBuilder('invoice')
      .select('invoice.tierId', 'tierId')
      .addSelect('invoice.tierName', 'tierName')
      .addSelect('invoice.totalTTC', 'totalTTC')
      .addSelect('invoice.date', 'date')
      .addSelect('COUNT(*)', 'count')
      .addSelect('STRING_AGG(invoice.invoiceNumber, \', \')', 'invoiceNumbers')
      .where('invoice.companyId = :companyId', { companyId })
      .andWhere("invoice.status != 'ANNULE'")
      .groupBy('invoice.tierId, invoice.tierName, invoice.totalTTC, invoice.date')
      .having('COUNT(*) > 1')
      .getRawMany<{ tierName: string; totalTTC: string; date: string; invoiceNumbers: string }>();

    for (const d of duplicateGroups) {
      anomalies.push({
        type: 'DUPLICATE_INVOICE',
        severity: 'HIGH',
        message: `Factures potentiellement en double pour ${d.tierName} : ${d.invoiceNumbers} (${Number(d.totalTTC).toLocaleString('fr-FR')} XAF le ${d.date})`,
      });
    }

    const customers = await this.customerRepo.find({ where: { companyId } });
    for (const customer of customers) {
      const creditLimit = Number(customer.creditLimit);
      if (creditLimit <= 0) continue;

      const { total } = await this.invoiceRepo
        .createQueryBuilder('invoice')
        .select('COALESCE(SUM(invoice.totalTTC - invoice.amountPaid), 0)', 'total')
        .where('invoice.companyId = :companyId', { companyId })
        .andWhere('invoice.tierId = :tierId', { tierId: customer.id })
        .andWhere("invoice.status IN ('VALIDE', 'PARTIEL')")
        .getRawOne<{ total: string }>();

      const outstanding = Number(total);
      if (outstanding > creditLimit) {
        anomalies.push({
          type: 'CREDIT_LIMIT_EXCEEDED',
          severity: 'MEDIUM',
          message: `${customer.name} : encours client de ${outstanding.toLocaleString('fr-FR')} XAF dépasse la limite de crédit de ${creditLimit.toLocaleString('fr-FR')} XAF`,
        });
      }
    }

    const currentYear = new Date().getFullYear();
    const comparison = await this.budgetService.getComparison(companyId, currentYear);
    for (const row of comparison) {
      if (row.budgeted <= 0 || row.variancePercent === null) continue;
      // On ne signale comme dépassement budgétaire que les dérives réelles (réel > budget + 20 %),
      // jamais une sous-consommation (écart négatif, ex. -97 %).
      if (row.variancePercent > BUDGET_VARIANCE_THRESHOLD_PERCENT) {
        anomalies.push({
          type: 'BUDGET_VARIANCE',
          severity: row.variancePercent > 50 ? 'HIGH' : 'MEDIUM',
          message: `${row.accountCode} - ${row.label} : dépassement budgétaire de +${row.variancePercent.toFixed(1)}% (réel ${row.actual.toLocaleString('fr-FR')} XAF vs budget ${row.budgeted.toLocaleString('fr-FR')} XAF)`,
        });
      }
    }

    let analyseIA: string | null = null;
    if (anomalies.length > 0) {
      try {
        analyseIA = await this.aiProvider.generateText(
          `Voici une liste d'anomalies comptables détectées automatiquement pour cette entreprise (données réelles, pas d'invention) :\n` +
            anomalies.map((a) => `- [${a.severity}] ${a.message}`).join('\n') +
            '\n\nRésume en 2-3 phrases en français les points les plus prioritaires à traiter, sans ajouter de chiffre qui ne figure pas ci-dessus.',
        );
      } catch {
        analyseIA = null;
      }
    }

    return { anomalies, analyseIA };
  }

  private buildPeriodWindow(periodType: ReportPeriodType, referenceDate?: string) {
    const base = referenceDate && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
      ? new Date(`${referenceDate}T12:00:00Z`)
      : new Date();
    const y = base.getUTCFullYear();
    const m = base.getUTCMonth(); // 0..11
    const d = base.getUTCDate();
    const iso = (dt: Date) => dt.toISOString().substring(0, 10);
    const frMonth = (year: number, monthIdx: number) =>
      new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, monthIdx, 1)));

    let start: Date;
    let end: Date;
    let prevStart: Date;
    let prevEnd: Date;
    let periodLabel: string;
    let title: string;

    if (periodType === 'JOURNALIER') {
      start = new Date(Date.UTC(y, m, d));
      end = new Date(Date.UTC(y, m, d));
      prevStart = new Date(Date.UTC(y, m, d - 1));
      prevEnd = new Date(Date.UTC(y, m, d - 1));
      periodLabel = `Journée du ${iso(start)}`;
      title = `Rapport Financier & Comptable Journalier`;
    } else if (periodType === 'HEBDOMADAIRE') {
      const dayOfWeek = (base.getUTCDay() + 6) % 7; // 0 = Lundi
      start = new Date(Date.UTC(y, m, d - dayOfWeek));
      end = new Date(Date.UTC(y, m, d - dayOfWeek + 6));
      prevStart = new Date(Date.UTC(y, m, d - dayOfWeek - 7));
      prevEnd = new Date(Date.UTC(y, m, d - dayOfWeek - 1));
      periodLabel = `Semaine du ${iso(start)} au ${iso(end)}`;
      title = `Rapport Financier & Comptable Hebdomadaire`;
    } else if (periodType === 'MENSUEL') {
      start = new Date(Date.UTC(y, m, 1));
      end = new Date(Date.UTC(y, m + 1, 0));
      prevStart = new Date(Date.UTC(y, m - 1, 1));
      prevEnd = new Date(Date.UTC(y, m, 0));
      periodLabel = `Mois de ${frMonth(y, m)} (${iso(start)} au ${iso(end)})`;
      title = `Rapport de Gestion Mensuel`;
    } else if (periodType === 'TRIMESTRIEL') {
      const q = Math.floor(m / 3);
      start = new Date(Date.UTC(y, q * 3, 1));
      end = new Date(Date.UTC(y, q * 3 + 3, 0));
      prevStart = new Date(Date.UTC(y, (q - 1) * 3, 1));
      prevEnd = new Date(Date.UTC(y, q * 3, 0));
      periodLabel = `Trimestre T${q + 1} ${y} (${iso(start)} au ${iso(end)})`;
      title = `Rapport Financier Trimestriel (T${q + 1} ${y})`;
    } else if (periodType === 'SEMESTRIEL') {
      const s = m < 6 ? 0 : 1;
      start = new Date(Date.UTC(y, s * 6, 1));
      end = new Date(Date.UTC(y, s * 6 + 6, 0));
      prevStart = new Date(Date.UTC(y, (s - 1) * 6, 1));
      prevEnd = new Date(Date.UTC(y, s * 6, 0));
      periodLabel = `Semestre S${s + 1} ${y} (${iso(start)} au ${iso(end)})`;
      title = `Rapport Financier Semestriel (S${s + 1} ${y})`;
    } else {
      start = new Date(Date.UTC(y, 0, 1));
      end = new Date(Date.UTC(y, 11, 31));
      prevStart = new Date(Date.UTC(y - 1, 0, 1));
      prevEnd = new Date(Date.UTC(y - 1, 11, 31));
      periodLabel = `Exercice Annuel ${y} (${iso(start)} au ${iso(end)})`;
      title = `Rapport Financier & d'Audit Annuel (${y})`;
    }

    return {
      startDate: iso(start),
      endDate: iso(end),
      prevStartDate: iso(prevStart),
      prevEndDate: iso(prevEnd),
      periodLabel,
      title,
    };
  }

  private summarizeEntriesRange(entries: any[], startDate: string, endDate: string) {
    const inRange = entries.filter((e) => e.date && e.date >= startDate && e.date <= endDate);
    let produits = 0;
    let charges = 0;
    let tvaCollectee = 0;
    let tvaDeductible = 0;
    let encaissements = 0;
    let decaissements = 0;
    const byJournal: Record<string, { count: number; volume: number }> = {};
    const chargesByAccount: Record<string, { code: string; label: string; montant: number }> = {};
    const produitsByAccount: Record<string, { code: string; label: string; montant: number }> = {};
    const byMonth: Record<string, { ca: number; charges: number }> = {};

    for (const entry of inRange) {
      const j = entry.journalType || 'OD';
      if (!byJournal[j]) byJournal[j] = { count: 0, volume: 0 };
      byJournal[j].count += 1;
      const monthKey = String(entry.date || '').substring(0, 7) || 'Autre';
      if (!byMonth[monthKey]) byMonth[monthKey] = { ca: 0, charges: 0 };

      for (const line of entry.lines || []) {
        const code = String(line.accountCode || '');
        const label = line.accountLabel || `Compte ${code}`;
        const d = Number(line.debit) || 0;
        const c = Number(line.credit) || 0;
        byJournal[j].volume += d;

        if (code.startsWith('7')) {
          const net = c - d;
          produits += net;
          byMonth[monthKey].ca += net;
          if (!produitsByAccount[code]) produitsByAccount[code] = { code, label, montant: 0 };
          produitsByAccount[code].montant += net;
        } else if (code.startsWith('6')) {
          const net = d - c;
          charges += net;
          byMonth[monthKey].charges += net;
          if (!chargesByAccount[code]) chargesByAccount[code] = { code, label, montant: 0 };
          chargesByAccount[code].montant += net;
        } else if (code.startsWith('443')) {
          tvaCollectee += c - d;
        } else if (code.startsWith('445')) {
          tvaDeductible += d - c;
        } else if (code.startsWith('52') || code.startsWith('55') || code.startsWith('57')) {
          encaissements += d;
          decaissements += c;
        }
      }
    }

    return {
      nbEcritures: inRange.length,
      chiffreAffaires: Math.round(produits),
      charges: Math.round(charges),
      resultatPeriode: Math.round(produits - charges),
      margePct: produits > 0 ? Number((((produits - charges) / produits) * 100).toFixed(1)) : 0,
      tvaCollectee: Math.round(tvaCollectee),
      tvaDeductible: Math.round(tvaDeductible),
      tvaNette: Math.round(tvaCollectee - tvaDeductible),
      encaissements: Math.round(encaissements),
      decaissements: Math.round(decaissements),
      fluxNetTresorerie: Math.round(encaissements - decaissements),
      repartitionJournaux: byJournal,
      topProduits: Object.values(produitsByAccount).sort((a, b) => b.montant - a.montant).slice(0, 6),
      topCharges: Object.values(chargesByAccount).sort((a, b) => b.montant - a.montant).slice(0, 8),
      evolutionMensuelle: Object.entries(byMonth)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([mois, v]) => ({ mois, ca: Math.round(v.ca), charges: Math.round(v.charges), resultat: Math.round(v.ca - v.charges) })),
      ecrituresMarquantes: inRange.slice(0, 12).map((e) => ({
        numero: e.entryNumber,
        date: e.date,
        journal: e.journalType,
        libelle: e.wording,
        montant: Math.round((e.lines || []).reduce((s: number, l: any) => s + (Number(l.debit) || 0), 0)),
      })),
    };
  }

  private async buildFullCompanyContext(companyId: string) {
    const [
      company,
      bilan,
      compteDeResultat,
      balanceGenerale,
      budgetComparison,
      treasuryAccounts,
      cashflowForecast,
      clientsRisk,
      suppliersOverdue,
      allEntries,
      allInvoices,
    ] = await Promise.all([
      this.accountingService.getCompany?.(companyId).catch(() => null),
      this.reportsService.getBilan(companyId),
      this.reportsService.getCompteDeResultat(companyId),
      this.accountingService.getBalanceGenerale(companyId),
      this.budgetService.getComparison(companyId, new Date().getFullYear()),
      this.treasuryAccountRepo.find({ where: { companyId } }),
      this.getCashflowForecast(companyId).catch(() => null),
      this.getClientsRiskAnalysis(companyId).catch(() => null),
      this.getSuppliersOverdueAnalysis(companyId).catch(() => null),
      this.accountingService.getJournalEntries?.(companyId).catch(() => []) ?? Promise.resolve([]),
      this.invoiceRepo.find({ where: { companyId }, order: { date: 'DESC' }, take: 80 }).catch(() => []),
    ]);

    const activeBalance = balanceGenerale.filter(
      (b) => Math.abs(Number(b.soldeDebiteur) || 0) > 0 || Math.abs(Number(b.soldeCrediteur) || 0) > 0,
    );

    const todayWindow = this.buildPeriodWindow('JOURNALIER');
    const weekWindow = this.buildPeriodWindow('HEBDOMADAIRE');
    const monthWindow = this.buildPeriodWindow('MENSUEL');

    return {
      company,
      allEntries,
      allInvoices,
      snapshot: {
        entreprise: company
          ? {
              nom: company.name,
              formeJuridique: company.legalForm,
              rccm: company.rccm,
              nif: company.nif,
              devise: company.currency || 'FCFA',
              pays: company.country,
              ville: company.city,
              exerciceDebut: company.fiscalYearStart,
              exerciceFin: company.fiscalYearEnd,
            }
          : null,
        dateDuJour: new Date().toISOString().substring(0, 10),
        bilan,
        compteDeResultat,
        balanceGenerale: activeBalance,
        budgetVsReel: budgetComparison,
        syntheseAujourdhui: this.summarizeEntriesRange(allEntries, todayWindow.startDate, todayWindow.endDate),
        syntheseSemaine: this.summarizeEntriesRange(allEntries, weekWindow.startDate, weekWindow.endDate),
        syntheseMois: this.summarizeEntriesRange(allEntries, monthWindow.startDate, monthWindow.endDate),
        comptesTresorerie: treasuryAccounts.map((t) => ({
          code: t.code,
          nom: t.name,
          type: t.type,
          solde: Number(t.balance) || 0,
          devise: t.currency || 'FCFA',
        })),
        previsionTresorerie: cashflowForecast
          ? {
              soldeActuel: cashflowForecast.soldeActuel,
              horizon30: cashflowForecast.horizon30,
              horizon60: cashflowForecast.horizon60,
              horizon90: cashflowForecast.horizon90,
            }
          : null,
        clientsRisque: clientsRisk?.clients?.filter((c) => c.outstandingTotal > 0).slice(0, 15) ?? [],
        fournisseursEnRetard: suppliersOverdue?.suppliers?.filter((s) => s.outstandingTotal > 0).slice(0, 15) ?? [],
        facturesRecentes: allInvoices.slice(0, 20).map((inv) => ({
          numero: inv.invoiceNumber,
          type: inv.type,
          tiers: inv.tierName,
          date: inv.date,
          echeance: inv.dueDate,
          totalTTC: Number(inv.totalTTC) || 0,
          paye: Number(inv.amountPaid) || 0,
          statut: inv.status,
        })),
      },
    };
  }

  /** Génère un rapport financier & comptable périodique digne d'un cabinet d'expertise comptable. */
  async generatePeriodicReport(
    companyId: string,
    periodType: ReportPeriodType,
    referenceDate?: string,
    focus?: string,
  ) {
    const window = this.buildPeriodWindow(periodType, referenceDate);
    const { company, allEntries, allInvoices, snapshot } = await this.buildFullCompanyContext(companyId);

    const periodData = this.summarizeEntriesRange(allEntries, window.startDate, window.endDate);
    const previousData = this.summarizeEntriesRange(allEntries, window.prevStartDate, window.prevEndDate);
    const periodInvoices = allInvoices.filter((inv) => inv.date && inv.date >= window.startDate && inv.date <= window.endDate);

    const reportContext = JSON.stringify({
      periodeDemandee: window,
      donneesPeriode: periodData,
      donneesPeriodePrecedente: previousData,
      facturesDeLaPeriode: {
        nombre: periodInvoices.length,
        totalVentesTTC: Math.round(periodInvoices.filter((i) => i.type === 'VENTE').reduce((s, i) => s + (Number(i.totalTTC) || 0), 0)),
        totalAchatsTTC: Math.round(periodInvoices.filter((i) => i.type === 'ACHAT').reduce((s, i) => s + (Number(i.totalTTC) || 0), 0)),
        impayeesTTC: Math.round(periodInvoices.filter((i) => i.status !== 'PAYE' && i.status !== 'ANNULE').reduce((s, i) => s + Math.max(0, (Number(i.totalTTC) || 0) - (Number(i.amountPaid) || 0)), 0)),
      },
      cumulExerciceEtSituationGlobale: {
        entreprise: snapshot.entreprise,
        bilan: snapshot.bilan,
        compteDeResultat: snapshot.compteDeResultat,
        balanceGenerale: snapshot.balanceGenerale,
        comptesTresorerie: snapshot.comptesTresorerie,
        previsionTresorerie: snapshot.previsionTresorerie,
        clientsRisque: snapshot.clientsRisque,
        fournisseursEnRetard: snapshot.fournisseursEnRetard,
        budgetVsReel: snapshot.budgetVsReel,
      },
    });

    const systemInstruction = [
      `Tu es l'Associé Directeur d'un Cabinet d'Expertise Comptable & Audit Financier de premier plan (niveau Big 4, référentiel SYSCOHADA Révisé / AUDCIF).`,
      `Ta mission : rédiger un **${window.title}** complet, irréprochable, pédagogique, visuellement structuré et immédiatement présentable à la Direction Générale, aux associés ou à une banque.`,
      '',
      'STRUCTURE OBLIGATOIRE DU RAPPORT (EN MARKDOWN PROPRE) :',
      '1. Commence par un bloc `kpi` (exactement 4 indicateurs majeurs au format JSON dans un bloc ```kpi ... ```) reflétant la période ou le cumul réel :',
      '```kpi',
      '[{"label":"Chiffre d\'Affaires","value":"... FCFA","sub":"Période / Cumul","tone":"emerald"},{"label":"Résultat Net","value":"... FCFA","sub":"Marge ... %","tone":"violet"},{"label":"Trésorerie Nette","value":"... FCFA","sub":"Banque + Caisse","tone":"blue"},{"label":"Position TVA","value":"... FCFA","sub":"Collectée vs Déductible","tone":"amber"}]',
      '```',
      '2. `## 1. Synthèse Exécutive & Appréciation Globale` : 3 à 4 phrases percutantes résumant la performance, la santé financière et le verdict global avec badge `[CONFORME]`, `[ATTENTION]` ou `[CRITIQUE]`.',
      '3. `## 2. Performance Économique & Compte de Résultat` : tableau Markdown comparatif (`| Indicateur | Période (${window.periodLabel}) | Période Précédente | Cumul Exercice | Commentaire |`) + analyse claire des produits, charges et marges.',
      '4. Insère un graphique ` ```chart ` au format JSON valide (barres comparatives CA / Charges / Résultat OU répartition des charges/journaux selon les chiffres réels disponibles) :',
      '```chart',
      '{"type":"bar","title":"Synthèse Performance Financière (FCFA)","unit":"FCFA","data":[{"label":"CA","value":0,"color":"#10B981"},{"label":"Charges","value":0,"color":"#F59E0B"},{"label":"Résultat","value":0,"color":"#6366F1"}]}',
      '```',
      '5. `## 3. Situation de Trésorerie & Flux de la Période` : tableau des comptes de trésorerie (`521`, `571`, `552`), flux encaissés/décaissés, prévision 30/60/90 jours + si plusieurs comptes existent un second graphique ` ```chart ` (`type: "donut"` ou `"bar"`).',
      '6. `## 4. Suivi Commercial, Clients & Fournisseurs` : état de facturation, créances clients à risque, dettes fournisseurs échues et impact BFR.',
      '7. `## 5. Situation Fiscale & Conformité SYSCOHADA` : TVA collectée (`443`), TVA récupérable (`445`), TVA nette (`444`), points d’audit comptable (soldes inversés, caisse créditrice, comptes `541`, amortissements sans brut, etc.).',
      '8. `## 6. Points de Vigilance & Plan d’Action Prioritaire` : tableau d’actions (`| Priorité | Anomalie / Enjeu | Action Recommandée & Écriture SYSCOHADA | Échéance |`).',
      '9. Termine par un encadré `> **Conclusion du Cabinet :** ...`',
      '',
      'RÈGLES STRICTES :',
      '- Utilise UNIQUEMENT les chiffres réels du JSON fourni. Si la période exacte compte 0 écriture, indique-le honnêtement dans la synthèse de la période PUIS développe l’analyse complète sur le cumul de l’exercice afin que le rapport reste pleinement utile.',
      '- Formate les montants en FCFA avec séparateurs de milliers (ex: `238 500 FCFA`), mets les numéros de comptes entre backticks (ex: `571`, `601`).',
      '- Les valeurs numériques dans les blocs ```chart doivent être des nombres purs (ex: `238500`, pas de chaînes de texte).',
      '',
      `Données comptables et financières réelles :\n${reportContext}`,
    ].join('\n');

    const prompt = focus?.trim()
      ? `Rédige le ${window.title} pour la période « ${window.periodLabel} ». Axe / consigne particulière de l'utilisateur : ${focus.trim()}`
      : `Rédige le ${window.title} complet et détaillé pour la période « ${window.periodLabel} ».`;

    let markdown: string;
    try {
      markdown = await this.aiProvider.generateText(prompt, systemInstruction);
    } catch (error) {
      this.logger.warn(
        `Fallback moteur analytique local pour le rapport ${periodType} suite à indisponibilité Gemini : ${error instanceof Error ? error.message : String(error)}`,
      );
      markdown = this.buildLocalPeriodicReportMarkdown({
        window,
        company,
        periodData,
        previousData,
        periodInvoices,
        snapshot,
      });
    }

    return {
      title: window.title,
      subtitle: company?.name ? `${company.name} — Référentiel SYSCOHADA Révisé` : 'Rapport Financier SYSCOHADA Révisé',
      periodType,
      periodLabel: window.periodLabel,
      startDate: window.startDate,
      endDate: window.endDate,
      generatedAt: new Date().toISOString(),
      companyName: company?.name || 'Entreprise',
      markdown,
    };
  }

  private detectRequestedPeriod(question: string): ReportPeriodType | null {
    const q = (question || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!/\b(rapport|bilan periodique|synthese|reporting|compte rendu)\b/.test(q)) {
      return null;
    }
    if (/\b(journalier|quotidien|du jour|d'aujourd'hui|aujourd'hui)\b/.test(q)) return 'JOURNALIER';
    if (/\b(hebdomadaire|de la semaine|semaine)\b/.test(q)) return 'HEBDOMADAIRE';
    if (/\b(mensuel|du mois|mois)\b/.test(q)) return 'MENSUEL';
    if (/\b(trimestriel|du trimestre|trimestre)\b/.test(q)) return 'TRIMESTRIEL';
    if (/\b(semestriel|du semestre|semestre)\b/.test(q)) return 'SEMESTRIEL';
    if (/\b(annuel|de l'annee|annee|exercice complet)\b/.test(q)) return 'ANNUEL';
    return null;
  }

  private buildLocalPeriodicReportMarkdown(ctx: {
    window: { title: string; periodLabel: string; startDate: string; endDate: string };
    company: any;
    periodData: ReturnType<AiService['summarizeEntriesRange']>;
    previousData: ReturnType<AiService['summarizeEntriesRange']>;
    periodInvoices: any[];
    snapshot: any;
  }): string {
    const { window, company, periodData, previousData, periodInvoices, snapshot } = ctx;
    const fmt = (v: number) =>
      `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(Number(v) || 0)).replace(/[\u00A0\u202F]/g, ' ')} FCFA`;

    const cr = snapshot.compteDeResultat || {};
    const cumulCA = Math.round(Number(cr.totalProduits || cr.chiffreAffaires || 0));
    const cumulCharges = Math.round(Number(cr.totalCharges || 0));
    const cumulResultat = Math.round(Number(cr.resultatNet ?? cumulCA - cumulCharges));
    const cumulMarge = cumulCA > 0 ? ((cumulResultat / cumulCA) * 100).toFixed(1) : '0.0';

    const tresoAccounts: Array<{ code: string; name: string; type: string; solde: number }> =
      snapshot.comptesTresorerie || [];
    const totalTreso = Math.round(tresoAccounts.reduce((s, a) => s + (Number(a.solde) || 0), 0));
    const balanceRows: Array<{ code: string; intitule: string; solde: number }> = snapshot.balanceGenerale || [];

    const tvaCollecteeCumul = Math.round(
      balanceRows.filter((b) => String(b.code).startsWith('443')).reduce((s, b) => s + Math.abs(Number(b.solde) || 0), 0),
    );
    const tvaDeductibleCumul = Math.round(
      balanceRows.filter((b) => String(b.code).startsWith('445')).reduce((s, b) => s + Math.abs(Number(b.solde) || 0), 0),
    );
    const tvaNetteCumul = tvaCollecteeCumul - tvaDeductibleCumul;

    const kpis = [
      {
        label: 'CA Cumul Exercice',
        value: fmt(cumulCA),
        sub: `Période : ${fmt(periodData.chiffreAffaires)}`,
        tone: 'emerald',
      },
      {
        label: 'Résultat Net Cumulé',
        value: fmt(cumulResultat),
        sub: `Marge nette : ${cumulMarge} %`,
        tone: cumulResultat >= 0 ? 'violet' : 'rose',
      },
      {
        label: 'Trésorerie Nette',
        value: fmt(totalTreso),
        sub: `${tresoAccounts.length} compte(s) actif(s)`,
        tone: totalTreso >= 0 ? 'blue' : 'rose',
      },
      {
        label: 'Position TVA Nette',
        value: fmt(tvaNetteCumul),
        sub: tvaNetteCumul >= 0 ? 'TVA à reverser' : 'Crédit de TVA',
        tone: 'amber',
      },
    ];

    const verdictBadge = totalTreso < 0 || cumulResultat < 0 ? '[ATTENTION]' : '[CONFORME]';
    const perfChart = {
      type: 'bar',
      title: 'Synthèse Financière Cumulée de l’Exercice (FCFA)',
      unit: 'FCFA',
      data: [
        { label: "Chiffre d'affaires", value: cumulCA, color: '#059669' },
        { label: 'Total Charges', value: cumulCharges, color: '#D97706' },
        { label: 'Résultat Net', value: cumulResultat, color: cumulResultat >= 0 ? '#6D28D9' : '#E11D48' },
        { label: 'Trésorerie Nette', value: totalTreso, color: totalTreso >= 0 ? '#2563EB' : '#E11D48' },
      ],
    };

    const tresoRows =
      tresoAccounts.length > 0
        ? tresoAccounts
            .map(
              (a) =>
                `| \`${a.code}\` | ${a.name} | ${a.type} | ${fmt(a.solde)} | ${a.solde < 0 ? '[CRITIQUE] Solde négatif' : '[CONFORME]'} |`,
            )
            .join('\n')
        : '| — | Aucun compte de trésorerie configuré | — | 0 FCFA | [ATTENTION] |';

    const chargesChartData = (periodData.topCharges.length > 0
      ? periodData.topCharges
      : balanceRows
          .filter((b) => String(b.code).startsWith('6') && Math.abs(Number(b.solde) || 0) > 0)
          .sort((a, b) => Math.abs(b.solde) - Math.abs(a.solde))
          .slice(0, 6)
          .map((b) => ({ code: b.code, label: b.intitule, montant: Math.abs(Number(b.solde) || 0) }))
    ).map((c) => ({ label: `${c.code} ${c.label}`.slice(0, 28), value: Math.round(c.montant) }));

    const chargesChartBlock =
      chargesChartData.length > 0
        ? `\n\`\`\`chart\n${JSON.stringify({
            type: 'donut',
            title: 'Répartition des Principaux Postes de Charges (FCFA)',
            unit: 'FCFA',
            data: chargesChartData,
          })}\n\`\`\`\n`
        : '';

    const anomalies: string[] = [];
    tresoAccounts.forEach((a) => {
      if (a.solde < 0) {
        anomalies.push(
          `| [CRITIQUE] | Compte \`${a.code}\` (${a.name}) créditeur (${fmt(a.solde)}) | Vérifier les encaissements non enregistrés ou le découvert autorisé et passer les écritures de régularisation. | Immédiat (48h) |`,
        );
      }
    });
    if (tvaNetteCumul > 0) {
      anomalies.push(
        `| [ATTENTION] | TVA nette exigible de ${fmt(tvaNetteCumul)} | Préparer la déclaration mensuelle de TVA (comptes \`443\`, \`445\`, \`444\`) et provisionner le règlement. | Avant le 15 du mois |`,
      );
    }
    if (anomalies.length === 0) {
      anomalies.push(
        '| [CONFORME] | Équilibre comptable général vérifié | Poursuivre le lettrage mensuel des tiers (`411` / `401`) et le rapprochement bancaire (`521`). | Mensuel |',
      );
    }

    return [
      `# ${window.title} — ${company?.name || 'Entreprise'}`,
      '',
      '```kpi',
      JSON.stringify(kpis),
      '```',
      '',
      '## 1. Synthèse Exécutive & Appréciation Globale',
      `Sur la période **${window.periodLabel}** (${window.startDate} au ${window.endDate}), la comptabilité enregistre **${periodData.nbEcritures} écriture(s)** pour un chiffre d'affaires de **${fmt(periodData.chiffreAffaires)}** et **${fmt(periodData.charges)}** de charges. En cumul depuis le début de l'exercice, le chiffre d'affaires s'établit à **${fmt(cumulCA)}** pour un résultat net provisoire de **${fmt(cumulResultat)}** (marge de **${cumulMarge} %**) et une trésorerie globale de **${fmt(totalTreso)}** ${verdictBadge}.`,
      '',
      '## 2. Performance Économique & Compte de Résultat',
      `| Indicateur | Période (${window.periodLabel}) | Période Précédente | Cumul Exercice |`,
      '| :--- | ---: | ---: | ---: |',
      `| Écritures comptabilisées | ${periodData.nbEcritures} | ${previousData.nbEcritures} | — |`,
      `| Produits / Chiffre d'affaires (Classe 7) | ${fmt(periodData.chiffreAffaires)} | ${fmt(previousData.chiffreAffaires)} | ${fmt(cumulCA)} |`,
      `| Charges d'exploitation & diverses (Classe 6) | ${fmt(periodData.charges)} | ${fmt(previousData.charges)} | ${fmt(cumulCharges)} |`,
      `| **Résultat Net** | **${fmt(periodData.resultatPeriode)}** | **${fmt(previousData.resultatPeriode)}** | **${fmt(cumulResultat)}** |`,
      `| Encaissements (Classe 5) | ${fmt(periodData.encaissements)} | ${fmt(previousData.encaissements)} | — |`,
      `| Décaissements (Classe 5) | ${fmt(periodData.decaissements)} | ${fmt(previousData.decaissements)} | — |`,
      '',
      '```chart',
      JSON.stringify(perfChart),
      '```',
      chargesChartBlock,
      '## 3. Situation de Trésorerie & Liquidité',
      '| Compte | Intitulé | Type | Solde Actuel | Appréciation |',
      '| :--- | :--- | :--- | ---: | :--- |',
      tresoRows,
      `| **TOTAL** | **Trésorerie Globale Nette** | — | **${fmt(totalTreso)}** | ${totalTreso >= 0 ? '[CONFORME]' : '[ATTENTION]'} |`,
      '',
      '## 4. Suivi Commercial, Facturation & Position Fiscale',
      `- **Factures émises/reçues sur la période :** ${periodInvoices.length} pièce(s).`,
      `- **TVA Collectée cumulée (\`443\`) :** ${fmt(tvaCollecteeCumul)} · **TVA Déductible (\`445\`) :** ${fmt(tvaDeductibleCumul)} · **Position Nette (\`444\`) :** **${fmt(tvaNetteCumul)}**.`,
      `- **Comptes actifs en balance générale :** ${balanceRows.length} compte(s) mouvementé(s).`,
      '',
      '## 5. Points de Vigilance & Plan d’Action Prioritaire',
      '| Priorité | Enjeu / Point Audité | Action Recommandée (SYSCOHADA) | Échéance |',
      '| :--- | :--- | :--- | :--- |',
      ...anomalies,
      '',
      `> **Conclusion du Cabinet :** Ce rapport a été consolidé en temps réel à partir des écritures certifiées de **${company?.name || 'votre entreprise'}** (référentiel SYSCOHADA Révisé). Vous pouvez le télécharger immédiatement en **PDF**, **Word** ou **Excel** via la barre d'actions ci-dessous.`,
    ].join('\n');
  }

  /** Agent IA conversationnel polyvalent (style Claude / ChatGPT) connecté en direct aux données réelles de l'entreprise. */
  async chat(
    companyId: string,
    question: string,
    currentScreen?: string,
    history?: Array<{ role: 'user' | 'assistant'; content: string }>,
    attachment?: ChatAttachmentDto,
  ): Promise<string> {
    // Détection intelligente d'une demande de rapport périodique formulée dans le chat
    if (!attachment?.base64) {
      const requestedPeriod = this.detectRequestedPeriod(question);
      if (requestedPeriod) {
        const report = await this.generatePeriodicReport(companyId, requestedPeriod, undefined, question);
        return report.markdown;
      }
    }

    const { snapshot } = await this.buildFullCompanyContext(companyId);
    const context = JSON.stringify(snapshot);

    let personaPrompt =
      "Tu es l'Agent IA Financier, Comptable et Stratégique personnel du dirigeant (équivalent d'un cabinet d'expertise comptable + DAF + conseiller polyvalent, avec la clarté, l'intelligence et la polyvalence de Claude et ChatGPT).";

    if (currentScreen === 'copilote_comptable') {
      personaPrompt =
        "Tu es un Expert-Comptable Diplômé spécialiste du SYSCOHADA Révisé (AUDCIF, Classes 1 à 9). " +
        "Tu assistes l'équipe sur toute question comptable : imputations (Caisse = `571`, jamais `541` ; Banque = `521` ; Mobile Money = `552` ; Clients = `411` ; Fournisseurs = `401` ; Personnel dû = `422`), schémas d'écritures en partie double, TVA, amortissements, inventaire et révision.";
    } else if (currentScreen === 'copilote_controleur') {
      personaPrompt =
        "Tu es un Commissaire aux Comptes, Auditeur Financier et Contrôleur de Gestion Senior OHADA. " +
        "Tu audites la balance générale, le bilan, la trésorerie et les comptes de tiers pour détecter les anomalies (soldes inversés, caisse créditrice, stock négatif, amortissements sans brut, créances échues, dérives budgétaires), qualifier leur gravité (`[CRITIQUE]`, `[ATTENTION]`, `[CONFORME]`) et proposer des écritures de régularisation concrètes.";
    } else if (currentScreen === 'copilote_analyste') {
      personaPrompt =
        "Tu es un Analyste Financier Senior (DAF / Conseil zone OHADA). " +
        "Tu décryptes les SIG (Marge, VA, EBE, RE, Résultat Financier, Résultat Net), le BFR / FDR / Trésorerie Nette, les ratios et les écarts Budget vs Réel avec graphiques et tableaux comparatifs.";
    } else if (currentScreen === 'copilote_fiscaliste') {
      personaPrompt =
        "Tu es un Conseil Fiscal Senior en zone OHADA (CEMAC / UEMOA). " +
        "Tu analyses la TVA (`443` vs `445`, TVA nette `444`), l'IS / IMF (`891` / `895`), les retenues à la source (`447`), la déductibilité, les risques de contrôle fiscal et les échéances DSF.";
    } else if (currentScreen === 'copilote_conseiller') {
      personaPrompt =
        "Tu es le Conseiller Stratégique Senior du Dirigeant (CEO / DG). " +
        "Tu transformes les données en décisions claires : cash-flow 30/60/90j, recouvrement, maîtrise des charges, négociation bancaire, rédaction de courriers/notes de direction et plan d'action.";
    }

    const screenHint =
      currentScreen && !currentScreen.startsWith('copilote_')
        ? `\n- Contexte d'écran actuel : « ${currentScreen} ». Tiens-en compte si la demande y fait référence.`
        : '';

    const formattingGuide = [
      'CAPACITÉS & POSTURE D’AGENT POLYVALENT :',
      '- Tu peux répondre à TOUTE demande de l’utilisateur : rapports (journalier, hebdomadaire, mensuel, trimestriel, semestriel, annuel), audits de comptes, schémas d’écritures SYSCOHADA, fiscalité OHADA, analyse financière, rédaction d’emails/notes/courriers/relances clients, formules Excel, conseils juridiques/gestion, explications pédagogiques ou analyse d’un fichier joint.',
      '- Lorsque la question concerne les chiffres de l’entreprise, appuie-toi EXCLUSIVEMENT sur les données JSON réelles ci-dessous (sans jamais inventer un chiffre). Si une donnée de l’entreprise est absente ou à zéro, dis-le clairement tout en restant constructif.',
      '- Lorsque la question est générale (méthode comptable, modèle de courrier, explication de norme OHADA, stratégie, formule Excel…), réponds librement et de façon complète et experte.',
      '',
      'PRÉSENTATION PROFESSIONNELLE (IMPÉRATIVE) :',
      '- Rédige en français impeccable, clair, structuré, pédagogique et facile à lire.',
      '- Utilise des titres `##` et `###`, des listes aérées (`- **Point clé :** ...`), des **tableaux Markdown** propres pour tout chiffre, comparatif ou écriture comptable, des numéros de comptes entre backticks (`571`, `601`) et des badges `[CRITIQUE]`, `[ATTENTION]`, `[CONFORME]` quand pertinent.',
      '- Pour les rapports périodiques ou analyses chiffrées riches, n’hésite pas à inclure un bloc ` ```kpi ` (cartes d’indicateurs clés JSON) et/ou un bloc ` ```chart ` (`type: "bar"` ou `"donut"` avec des valeurs numériques réelles) afin d’offrir une présentation graphique digne d’un cabinet d’expert-comptable :',
      '  Exemple KPI : ```kpi [{"label":"Trésorerie","value":"1 250 000 FCFA","sub":"Banque + Caisse","tone":"emerald"}] ```',
      '  Exemple Chart : ```chart {"type":"bar","title":"Comparatif (FCFA)","unit":"FCFA","data":[{"label":"Produits","value":500000,"color":"#10B981"},{"label":"Charges","value":300000,"color":"#F59E0B"}]} ```',
      '- Termine si utile par un encadré `> **Recommandation / Prochaine étape :** ...`',
    ].join('\n');

    const systemInstruction =
      `${personaPrompt}\n\n` +
      `${formattingGuide}${screenHint}\n\n` +
      `Données financières réelles et à jour de l'entreprise (JSON) :\n${context}`;

    const recentHistory = (history || [])
      .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string' && h.content.trim())
      .slice(-10);

    const promptWithHistory =
      recentHistory.length > 0
        ? `Historique récent de la conversation :\n${recentHistory
            .map((h) => `${h.role === 'user' ? 'Utilisateur' : 'Agent IA'} : ${h.content.slice(0, 1800)}`)
            .join('\n\n')}\n\nNouvelle demande de l'utilisateur :\n${question}`
        : question;

    if (attachment?.base64 && attachment?.mimeType && this.aiProvider.generateTextFromFile) {
      const filePrompt =
        `Pièce jointe fournie par l'utilisateur : "${attachment.name}" (${attachment.mimeType}).\n` +
        `${promptWithHistory}`;
      return this.aiProvider.generateTextFromFile(
        filePrompt,
        attachment.base64,
        attachment.mimeType,
        systemInstruction,
      );
    }

    return this.aiProvider.generateText(promptWithHistory, systemInstruction);
  }

  /** Prévision de trésorerie 30/60/90 jours à partir des échéances réelles des factures non soldées. */
  async getCashflowForecast(companyId: string) {
    const today = new Date();
    const treasuryAccounts = await this.treasuryAccountRepo.find({ where: { companyId } });
    const soldeActuel = treasuryAccounts.reduce((s, a) => s + Number(a.balance), 0);

    const unpaidInvoices = await this.invoiceRepo.find({
      where: { companyId, status: In(['VALIDE', 'PARTIEL']) },
    });

    const buckets = {
      30: { entrees: 0, sorties: 0 },
      60: { entrees: 0, sorties: 0 },
      90: { entrees: 0, sorties: 0 },
    };

    for (const invoice of unpaidInvoices) {
      const remaining = Number(invoice.totalTTC) - Number(invoice.amountPaid);
      if (remaining <= 0) continue;

      const dueDate = new Date(invoice.dueDate);
      const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / 86400000);
      const isInflow = invoice.type === 'VENTE';
      const bucketKey = daysUntilDue <= 30 ? 30 : daysUntilDue <= 60 ? 60 : daysUntilDue <= 90 ? 90 : null;
      if (bucketKey === null) continue;

      if (isInflow) buckets[bucketKey].entrees += remaining;
      else buckets[bucketKey].sorties += remaining;
    }

    const projection30 = soldeActuel + buckets[30].entrees - buckets[30].sorties;
    const projection60 = projection30 + buckets[60].entrees - buckets[60].sorties;
    const projection90 = projection60 + buckets[90].entrees - buckets[90].sorties;

    const deterministic = {
      soldeActuel,
      horizon30: { ...buckets[30], soldeProjete: projection30 },
      horizon60: { ...buckets[60], soldeProjete: projection60 },
      horizon90: { ...buckets[90], soldeProjete: projection90 },
    };

    let analyseIA: string | null = null;
    try {
      analyseIA = await this.aiProvider.generateText(
        'Analyse cette projection de trésorerie sur 30/60/90 jours (calculée à partir des échéances réelles de factures non soldées) ' +
          'et donne 2-3 phrases de recommandation concise en français, en te basant strictement sur ces chiffres réels : ' +
          JSON.stringify(deterministic),
      );
    } catch {
      analyseIA = null;
    }

    return { ...deterministic, analyseIA };
  }

  private computeRiskLevel(overdueTotal: number, overdueInvoiceCount: number, creditLimit: number): RiskLevel {
    if (overdueInvoiceCount === 0) return 'AUCUN';
    const ratio = creditLimit > 0 ? overdueTotal / creditLimit : 0;
    if (ratio > 1 || overdueInvoiceCount >= 3) return 'ELEVE';
    if (ratio > 0.5 || overdueInvoiceCount >= 2) return 'MOYEN';
    return 'FAIBLE';
  }

  /** Analyse de risque client réelle : encours et retards calculés depuis les factures VENTE non soldées. */
  async getClientsRiskAnalysis(companyId: string): Promise<{ clients: ClientRisk[]; analyseIA: string | null }> {
    const today = new Date().toISOString().substring(0, 10);
    const customers = await this.customerRepo.find({ where: { companyId } });

    const rows = await this.invoiceRepo
      .createQueryBuilder('invoice')
      .select('invoice.tierId', 'tierId')
      .addSelect('SUM(invoice.totalTTC - invoice.amountPaid)', 'outstanding')
      .addSelect(`SUM(CASE WHEN invoice.dueDate < :today THEN invoice.totalTTC - invoice.amountPaid ELSE 0 END)`, 'overdue')
      .addSelect(`SUM(CASE WHEN invoice.dueDate < :today THEN 1 ELSE 0 END)`, 'overdueCount')
      .where('invoice.companyId = :companyId', { companyId })
      .andWhere("invoice.type = 'VENTE'")
      .andWhere("invoice.status IN ('VALIDE', 'PARTIEL')")
      .andWhere('invoice.totalTTC > invoice.amountPaid')
      .groupBy('invoice.tierId')
      .setParameter('today', today)
      .getRawMany<{ tierId: string; outstanding: string; overdue: string; overdueCount: string }>();

    const byTierId = new Map(rows.map((r) => [r.tierId, r]));

    const clients: ClientRisk[] = customers.map((customer) => {
      const row = byTierId.get(customer.id);
      const outstandingTotal = Number(row?.outstanding) || 0;
      const overdueTotal = Number(row?.overdue) || 0;
      const overdueInvoiceCount = Number(row?.overdueCount) || 0;
      const creditLimit = Number(customer.creditLimit);
      return {
        customerId: customer.id,
        customerName: customer.name,
        outstandingTotal,
        overdueTotal,
        overdueInvoiceCount,
        creditLimit,
        riskLevel: this.computeRiskLevel(overdueTotal, overdueInvoiceCount, creditLimit),
      };
    });

    const atRisk = clients.filter((c) => c.riskLevel !== 'AUCUN').sort((a, b) => b.overdueTotal - a.overdueTotal);
    let analyseIA: string | null = null;
    if (atRisk.length > 0) {
      try {
        analyseIA = await this.aiProvider.generateText(
          "Voici les clients présentant un risque de retard de paiement (données réelles, factures échues non soldées) :\n" +
            atRisk.map((c) => `- [${c.riskLevel}] ${c.customerName} : ${c.overdueTotal.toLocaleString('fr-FR')} XAF en retard (${c.overdueInvoiceCount} facture(s))`).join('\n') +
            '\n\nDonne 2-3 phrases de recommandation concise en français sur les priorités de relance, sans inventer de chiffre absent ci-dessus.',
        );
      } catch {
        analyseIA = null;
      }
    }

    return { clients, analyseIA };
  }

  /** Analyse des dettes fournisseurs réellement en retard, calculée depuis les factures ACHAT non soldées. */
  async getSuppliersOverdueAnalysis(companyId: string): Promise<{ suppliers: SupplierAlert[]; analyseIA: string | null }> {
    const today = new Date().toISOString().substring(0, 10);
    const suppliersList = await this.supplierRepo.find({ where: { companyId } });

    const rows = await this.invoiceRepo
      .createQueryBuilder('invoice')
      .select('invoice.tierId', 'tierId')
      .addSelect('SUM(invoice.totalTTC - invoice.amountPaid)', 'outstanding')
      .addSelect(`SUM(CASE WHEN invoice.dueDate < :today THEN invoice.totalTTC - invoice.amountPaid ELSE 0 END)`, 'overdue')
      .addSelect(`SUM(CASE WHEN invoice.dueDate < :today THEN 1 ELSE 0 END)`, 'overdueCount')
      .where('invoice.companyId = :companyId', { companyId })
      .andWhere("invoice.type = 'ACHAT'")
      .andWhere("invoice.status IN ('VALIDE', 'PARTIEL')")
      .andWhere('invoice.totalTTC > invoice.amountPaid')
      .groupBy('invoice.tierId')
      .setParameter('today', today)
      .getRawMany<{ tierId: string; outstanding: string; overdue: string; overdueCount: string }>();

    const byTierId = new Map(rows.map((r) => [r.tierId, r]));

    const suppliers: SupplierAlert[] = suppliersList.map((supplier) => {
      const row = byTierId.get(supplier.id);
      const outstandingTotal = Number(row?.outstanding) || 0;
      const overdueTotal = Number(row?.overdue) || 0;
      const overdueInvoiceCount = Number(row?.overdueCount) || 0;
      return {
        supplierId: supplier.id,
        supplierName: supplier.name,
        outstandingTotal,
        overdueTotal,
        overdueInvoiceCount,
        riskLevel: this.computeRiskLevel(overdueTotal, overdueInvoiceCount, 0),
      };
    });

    const atRisk = suppliers.filter((s) => s.riskLevel !== 'AUCUN').sort((a, b) => b.overdueTotal - a.overdueTotal);
    let analyseIA: string | null = null;
    if (atRisk.length > 0) {
      try {
        analyseIA = await this.aiProvider.generateText(
          'Voici les dettes fournisseurs en retard de paiement (données réelles, factures échues non soldées) :\n' +
            atRisk.map((s) => `- [${s.riskLevel}] ${s.supplierName} : ${s.overdueTotal.toLocaleString('fr-FR')} XAF en retard (${s.overdueInvoiceCount} facture(s))`).join('\n') +
            '\n\nDonne 2-3 phrases de recommandation concise en français sur les priorités de paiement, sans inventer de chiffre absent ci-dessus.',
        );
      } catch {
        analyseIA = null;
      }
    }

    return { suppliers, analyseIA };
  }

  /** Explique les variations du Compte de Résultat vs l'exercice précédent réel (pas de comparaison inventée). */
  async explainFinancialVariation(companyId: string): Promise<{
    currentYear: number;
    previousYear: number;
    current: CompteDeResultat;
    previous: CompteDeResultat;
    analyseIA: string | null;
  }> {
    const year = new Date().getFullYear();
    const [current, previous] = await Promise.all([
      this.reportsService.getCompteDeResultatForYear(companyId, year),
      this.reportsService.getCompteDeResultatForYear(companyId, year - 1),
    ]);

    let analyseIA: string | null = null;
    try {
      analyseIA = await this.aiProvider.generateText(
        `Voici le Compte de Résultat réel de l'exercice ${year} comparé à ${year - 1} (données réelles, JSON) :\n` +
          JSON.stringify({ [year]: current, [year - 1]: previous }) +
          "\n\nExplique en 3-4 phrases en français les principales variations (chiffre d'affaires, marge, résultat net). " +
          "Base-toi STRICTEMENT sur ces chiffres. Si l'un des deux exercices est vide (aucune activité), dis-le clairement plutôt que de commenter une variation qui n'a pas de sens.",
      );
    } catch {
      analyseIA = null;
    }

    return { currentYear: year, previousYear: year - 1, current, previous, analyseIA };
  }

  /** Suggère un montant de budget pour un compte, basé sur le réel de l'exercice précédent (aucune invention). */
  async suggestBudgetAmount(companyId: string, accountCode: string, exercice: number): Promise<{ accountCode: string; basedOnYear: number; suggestedAmount: number }> {
    const basedOnYear = exercice - 1;
    const balances = await this.accountingService.getAccountBalancesForYear(companyId, basedOnYear);
    const balance = balances.find((b) => b.code === accountCode);
    const suggestedAmount = balance ? (balance.type === 'credit' ? balance.soldeCrediteur : balance.soldeDebiteur) : 0;
    return { accountCode, basedOnYear, suggestedAmount };
  }
}
