import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SYSCOHADA_PLAN_COMPTABLE } from '@financepro/shared';
import { AccountEntity } from '../../entities/account.entity';
import { JournalEntryEntity } from '../../entities/journal-entry.entity';
import { JournalLineEntity } from '../../entities/journal-line.entity';
import { CompanyEntity } from '../../entities/company.entity';
import { SequenceService } from '../../common/services/sequence.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';

export interface AccountBalance {
  code: string;
  label: string;
  category: string;
  type: string;
  classNum: number;
  soldeDebiteur: number;
  soldeCrediteur: number;
}

const JOURNAL_PREFIX: Record<string, string> = {
  ACHATS: 'AC',
  VENTES: 'VT',
  BANQUE: 'BQ',
  CAISSE: 'CA',
  OD: 'OD',
  SALAIRES: 'SA',
};

function normalizeEntryDate(dateStr?: string): string {
  const today = new Date().toISOString().substring(0, 10);
  if (!dateStr) return today;
  const trimmed = dateStr.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const frMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (frMatch) {
    const d = Number(frMatch[1]);
    const m = Number(frMatch[2]);
    const rawY = Number(frMatch[3]);
    const y = rawY < 100 ? 2000 + rawY : rawY;
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 1990 && parsed.getFullYear() <= 2100) {
    return parsed.toISOString().substring(0, 10);
  }
  return today;
}

function parseEntryYear(dateStr?: string): number {
  const safeIso = normalizeEntryDate(dateStr);
  return Number(safeIso.slice(0, 4)) || new Date().getFullYear();
}

@Injectable()
export class AccountingService {
  private planSynced = false;

  constructor(
    @InjectRepository(AccountEntity) private readonly accountRepo: Repository<AccountEntity>,
    @InjectRepository(JournalEntryEntity) private readonly entryRepo: Repository<JournalEntryEntity>,
    @InjectRepository(JournalLineEntity) private readonly lineRepo: Repository<JournalLineEntity>,
    @InjectRepository(CompanyEntity) private readonly companyRepo: Repository<CompanyEntity>,
    private readonly sequenceService: SequenceService,
    private readonly auditLogService: AuditLogService,
  ) {}

  private async ensureSyscohadaPlanSynced(): Promise<void> {
    if (this.planSynced) return;
    const count = await this.accountRepo.count();
    if (count < SYSCOHADA_PLAN_COMPTABLE.length) {
      const chunkSize = 200;
      for (let i = 0; i < SYSCOHADA_PLAN_COMPTABLE.length; i += chunkSize) {
        const chunk = SYSCOHADA_PLAN_COMPTABLE.slice(i, i + chunkSize).map((acc) => ({
          code: acc.code,
          label: acc.label,
          category: acc.category,
          type: acc.type,
          classNum: acc.classNum,
          isActive: true,
        }));
        await this.accountRepo.upsert(chunk, ['code']);
      }
    }
    this.planSynced = true;
  }

  async getAccounts(): Promise<AccountEntity[]> {
    await this.ensureSyscohadaPlanSynced();
    return this.accountRepo.find({ order: { code: 'ASC' } });
  }

  getJournalEntries(companyId: string, journalType?: string): Promise<JournalEntryEntity[]> {
    const normalized = journalType?.trim().toUpperCase();
    const where: any = { companyId };
    if (normalized && normalized !== 'TOUS' && normalized !== 'ALL') {
      where.journalType = normalized;
    }
    return this.entryRepo.find({
      where,
      relations: ['lines'],
      order: { createdAt: 'DESC' },
    });
  }

  async getCompany(companyId: string): Promise<CompanyEntity> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    return company || ({ id: companyId, name: 'Entreprise', currency: 'FCFA' } as CompanyEntity);
  }

  async createJournalEntry(
    companyId: string,
    userId: string,
    dto: CreateJournalEntryDto,
  ): Promise<JournalEntryEntity> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (company?.isExerciceClosed) {
      throw new BadRequestException("L'exercice comptable est clôturé, aucune nouvelle écriture n'est autorisée.");
    }

    if (!dto.lines || dto.lines.length < 2) {
      throw new BadRequestException('Une écriture SYSCOHADA doit comporter au moins 2 lignes (partie double).');
    }

    for (const line of dto.lines) {
      const debit = Number(line.debit) || 0;
      const credit = Number(line.credit) || 0;
      if (debit < 0 || credit < 0) {
        throw new BadRequestException('Les montants Débit et Crédit doivent être positifs ou nuls.');
      }
      if (debit > 0 && credit > 0) {
        throw new BadRequestException(
          `Ligne invalide (${line.accountCode}) : un compte ne peut pas être simultanément débité et crédité sur la même ligne.`,
        );
      }
      if (dto.journalType === 'CAISSE' && line.accountCode?.startsWith('541')) {
        throw new BadRequestException(
          'Norme SYSCOHADA : les opérations en espèces doivent utiliser un compte de caisse 571 (et non 541, réservé aux instruments de trésorerie).',
        );
      }
    }

    const totalDebit = dto.lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
    const totalCredit = dto.lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new BadRequestException(
        `L'écriture doit être équilibrée et non nulle (Débit: ${totalDebit} XAF, Crédit: ${totalCredit} XAF)`,
      );
    }

    const safeDate = normalizeEntryDate(dto.date);
    const year = parseEntryYear(safeDate);
    let seqNumber = await this.sequenceService.next(companyId, `${dto.journalType}-${year}`);
    const prefix = JOURNAL_PREFIX[dto.journalType] || 'OD';
    let entryNumber = `${prefix}-${year}-${String(seqNumber).padStart(4, '0')}`;

    // Sécurisation anti-collision : Vérification d'existence préalable
    let existing = await this.entryRepo.findOne({ where: { companyId, entryNumber } });
    let attempts = 0;
    while (existing && attempts < 50) {
      attempts++;
      seqNumber += 1;
      entryNumber = `${prefix}-${year}-${String(seqNumber).padStart(4, '0')}`;
      existing = await this.entryRepo.findOne({ where: { companyId, entryNumber } });
    }

    const entry = this.entryRepo.create({
      entryNumber,
      date: safeDate,
      journalType: dto.journalType,
      wording: dto.wording,
      pieceNumber: dto.pieceNumber,
      isValidated: true,
      createdBy: userId,
      companyId,
      lines: dto.lines.map((l) => this.lineRepo.create(l)),
    });

    const saved = await this.entryRepo.save(entry);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'JOURNAL_ENTRY_CREATED',
      entityType: 'JournalEntry',
      entityId: saved.id,
      metadata: { entryNumber: saved.entryNumber },
    });

    return saved;
  }

  async getAccountBalances(companyId: string): Promise<AccountBalance[]> {
    const rows = await this.lineRepo
      .createQueryBuilder('line')
      .innerJoin('line.entry', 'entry')
      .select('line.accountCode', 'code')
      .addSelect('SUM(line.debit)', 'debit')
      .addSelect('SUM(line.credit)', 'credit')
      .where('entry.companyId = :companyId', { companyId })
      .groupBy('line.accountCode')
      .getRawMany<{ code: string; debit: string; credit: string }>();

    const accounts = await this.accountRepo.find();
    const accountMap = new Map(accounts.map((a) => [a.code, a]));

    return rows.map((row) => {
      const debit = Number(row.debit) || 0;
      const credit = Number(row.credit) || 0;
      const account = accountMap.get(row.code);
      const solde = debit - credit;
      return {
        code: row.code,
        label: account?.label || row.code,
        category: account?.category || 'tiers',
        type: account?.type || 'debit',
        classNum: account?.classNum || Number(row.code[0]) || 0,
        soldeDebiteur: solde > 0 ? solde : 0,
        soldeCrediteur: solde < 0 ? Math.abs(solde) : 0,
      };
    });
  }

  async getAccountBalancesForYear(companyId: string, year: number): Promise<AccountBalance[]> {
    const rows = await this.lineRepo
      .createQueryBuilder('line')
      .innerJoin('line.entry', 'entry')
      .select('line.accountCode', 'code')
      .addSelect('SUM(line.debit)', 'debit')
      .addSelect('SUM(line.credit)', 'credit')
      .where('entry.companyId = :companyId', { companyId })
      .andWhere('entry.date LIKE :year', { year: `${year}%` })
      .groupBy('line.accountCode')
      .getRawMany<{ code: string; debit: string; credit: string }>();

    const accounts = await this.accountRepo.find();
    const accountMap = new Map(accounts.map((a) => [a.code, a]));

    return rows.map((row) => {
      const debit = Number(row.debit) || 0;
      const credit = Number(row.credit) || 0;
      const account = accountMap.get(row.code);
      const solde = debit - credit;
      return {
        code: row.code,
        label: account?.label || row.code,
        category: account?.category || 'tiers',
        type: account?.type || 'debit',
        classNum: account?.classNum || Number(row.code[0]) || 0,
        soldeDebiteur: solde > 0 ? solde : 0,
        soldeCrediteur: solde < 0 ? Math.abs(solde) : 0,
      };
    });
  }

  async getAccountBalancesForPeriod(companyId: string, dateFrom: string, dateTo: string): Promise<AccountBalance[]> {
    const rows = await this.lineRepo
      .createQueryBuilder('line')
      .innerJoin('line.entry', 'entry')
      .select('line.accountCode', 'code')
      .addSelect('SUM(line.debit)', 'debit')
      .addSelect('SUM(line.credit)', 'credit')
      .where('entry.companyId = :companyId', { companyId })
      .andWhere('entry.date >= :dateFrom', { dateFrom })
      .andWhere('entry.date <= :dateTo', { dateTo })
      .groupBy('line.accountCode')
      .getRawMany<{ code: string; debit: string; credit: string }>();

    const accounts = await this.accountRepo.find();
    const accountMap = new Map(accounts.map((a) => [a.code, a]));

    return rows.map((row) => {
      const debit = Number(row.debit) || 0;
      const credit = Number(row.credit) || 0;
      const account = accountMap.get(row.code);
      const solde = debit - credit;
      return {
        code: row.code,
        label: account?.label || row.code,
        category: account?.category || 'tiers',
        type: account?.type || 'debit',
        classNum: account?.classNum || Number(row.code[0]) || 0,
        soldeDebiteur: solde > 0 ? solde : 0,
        soldeCrediteur: solde < 0 ? Math.abs(solde) : 0,
      };
    });
  }

  async getGrandLivre(companyId: string, accountCode?: string) {
    const qb = this.lineRepo
      .createQueryBuilder('line')
      .innerJoin('line.entry', 'entry')
      .select([
        'entry.date AS date',
        'entry.pieceNumber AS "pieceNumber"',
        'entry.journalType AS "journalType"',
        'line.accountCode AS "accountCode"',
        'line.accountLabel AS "accountLabel"',
        'entry.wording AS wording',
        'line.debit AS debit',
        'line.credit AS credit',
      ])
      .where('entry.companyId = :companyId', { companyId })
      .orderBy('entry.date', 'ASC');

    if (accountCode) {
      qb.andWhere('line.accountCode LIKE :code', { code: `${accountCode}%` });
    }

    return qb.getRawMany();
  }

  async getBalanceGenerale(companyId: string) {
    const balances = await this.getAccountBalances(companyId);
    return balances.map((b) => ({
      code: b.code,
      label: b.label,
      debit: b.soldeDebiteur,
      credit: b.soldeCrediteur,
      soldeDebiteur: b.soldeDebiteur,
      soldeCrediteur: b.soldeCrediteur,
    }));
  }

  async toggleExerciceStatus(companyId: string, isClosed: boolean): Promise<CompanyEntity> {
    await this.companyRepo.update({ id: companyId }, { isExerciceClosed: isClosed });
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) throw new BadRequestException('Entreprise non trouvée');
    return company;
  }

  /**
   * Contrepassation (Extourne) conforme SYSCOHADA :
   * ne supprime jamais une écriture validée, mais génère l'écriture inverse (Débit ↔ Crédit)
   * avec piste d'audit dédiée.
   */
  async reverseJournalEntry(
    companyId: string,
    userId: string,
    entryId: string,
    reason?: string,
  ): Promise<JournalEntryEntity> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (company?.isExerciceClosed) {
      throw new BadRequestException("L'exercice comptable est clôturé, impossible d'extourner une écriture.");
    }

    const original = await this.entryRepo.findOne({
      where: { id: entryId, companyId },
      relations: ['lines'],
    });
    if (!original) {
      throw new NotFoundException('Écriture comptable introuvable.');
    }
    if (!original.lines || original.lines.length < 2) {
      throw new BadRequestException("Impossible d'extourner une écriture sans lignes valides.");
    }

    const reversalDate = new Date().toISOString().substring(0, 10);
    const year = parseEntryYear(reversalDate);
    const journalType = original.journalType || 'OD';
    const prefix = JOURNAL_PREFIX[journalType] || 'OD';
    let seqNumber = await this.sequenceService.next(companyId, `${journalType}-${year}`);
    let entryNumber = `${prefix}-${year}-${String(seqNumber).padStart(4, '0')}`;

    let existing = await this.entryRepo.findOne({ where: { companyId, entryNumber } });
    let attempts = 0;
    while (existing && attempts < 50) {
      attempts++;
      seqNumber += 1;
      entryNumber = `${prefix}-${year}-${String(seqNumber).padStart(4, '0')}`;
      existing = await this.entryRepo.findOne({ where: { companyId, entryNumber } });
    }

    const cleanReason = reason?.trim() ? ` — ${reason.trim()}` : '';
    const reversal = this.entryRepo.create({
      entryNumber,
      date: reversalDate,
      journalType,
      wording: `Extourne ${original.entryNumber} : ${original.wording}${cleanReason}`.slice(0, 240),
      pieceNumber: `EXT-${original.entryNumber}`.slice(0, 60),
      isValidated: true,
      createdBy: userId,
      companyId,
      lines: original.lines.map((l) =>
        this.lineRepo.create({
          accountCode: l.accountCode,
          accountLabel: l.accountLabel,
          debit: Number(l.credit) || 0,
          credit: Number(l.debit) || 0,
          description: l.description ? `Extourne — ${l.description}` : `Extourne ${original.entryNumber}`,
          reference: `EXT-${original.entryNumber}`,
        }),
      ),
    });

    const saved = await this.entryRepo.save(reversal);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'JOURNAL_ENTRY_REVERSED',
      entityType: 'JournalEntry',
      entityId: saved.id,
      metadata: {
        reversedEntryId: original.id,
        reversedEntryNumber: original.entryNumber,
        newEntryNumber: saved.entryNumber,
        reason: reason?.trim() || null,
      },
    });

    return saved;
  }

  async getNextEntryNumber(companyId: string, journalType: string, dateStr: string): Promise<{ entryNumber: string }> {
    const year = parseEntryYear(dateStr);
    const key = `${journalType}-${year}`;
    const nextSeq = await this.sequenceService.peek(companyId, key);
    const prefix = JOURNAL_PREFIX[journalType] || 'JR';
    const entryNumber = `${prefix}-${year}-${String(nextSeq).padStart(4, '0')}`;
    return { entryNumber };
  }
}
