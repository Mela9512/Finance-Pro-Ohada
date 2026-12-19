import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InvoiceEntity } from '../../entities/invoice.entity';
import { InvoiceItemEntity } from '../../entities/invoice-item.entity';
import { JournalEntryEntity } from '../../entities/journal-entry.entity';
import { CompanyEntity } from '../../entities/company.entity';
import { SequenceService } from '../../common/services/sequence.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';

@Injectable()
export class InvoicingService {
  constructor(
    @InjectRepository(InvoiceEntity) private readonly invoiceRepo: Repository<InvoiceEntity>,
    @InjectRepository(InvoiceItemEntity) private readonly itemRepo: Repository<InvoiceItemEntity>,
    @InjectRepository(JournalEntryEntity) private readonly entryRepo: Repository<JournalEntryEntity>,
    @InjectRepository(CompanyEntity) private readonly companyRepo: Repository<CompanyEntity>,
    private readonly sequenceService: SequenceService,
    private readonly auditLogService: AuditLogService,
  ) {}

  getInvoices(companyId: string): Promise<InvoiceEntity[]> {
    return this.invoiceRepo.find({ where: { companyId }, relations: ['items'], order: { createdAt: 'DESC' } });
  }

  async getInvoiceForPdf(companyId: string, id: string): Promise<{ invoice: InvoiceEntity; company: CompanyEntity }> {
    const invoice = await this.invoiceRepo.findOne({ where: { id, companyId }, relations: ['items'] });
    if (!invoice) {
      throw new NotFoundException('Facture introuvable');
    }
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    return { invoice, company };
  }

  async createInvoice(companyId: string, dto: CreateInvoiceDto): Promise<InvoiceEntity> {
    const year = new Date(dto.date).getFullYear();
    const seqNumber = await this.sequenceService.next(companyId, `INVOICE-${year}`);
    const invoiceNumber = `FAC-${year}-${String(seqNumber).padStart(3, '0')}`;

    const invoice = this.invoiceRepo.create({
      ...dto,
      invoiceNumber,
      status: 'BROUILLON',
      amountPaid: 0,
      companyId,
      items: dto.items.map((i) => this.itemRepo.create(i)),
    });

    return this.invoiceRepo.save(invoice);
  }

  async validateInvoice(companyId: string, userId: string, id: string): Promise<InvoiceEntity> {
    const invoice = await this.invoiceRepo.findOne({ where: { id, companyId }, relations: ['items'] });
    if (!invoice) {
      throw new NotFoundException('Facture introuvable');
    }

    invoice.status = 'VALIDE';
    await this.invoiceRepo.save(invoice);

    const isAchat = invoice.type === 'ACHAT';
    const isAvoir = invoice.type === 'AVOIR';
    const journalType = isAchat ? 'ACHATS' : 'VENTES';
    const prefix = isAchat ? 'AC' : 'VT';

    const isoMatch = (invoice.date || '').match(/^(\d{4})-/);
    const year = isoMatch ? Number(isoMatch[1]) : new Date().getFullYear();
    const seqNumber = await this.sequenceService.next(companyId, `${journalType}-${year}`);
    const entryNumber = `${prefix}-${year}-${String(seqNumber).padStart(4, '0')}`;

    const ht = Number(invoice.subtotalHT) || 0;
    const tva = Number(invoice.totalTVA) || 0;
    const air = Number(invoice.totalAIR) || 0;
    const ttc = Number(invoice.totalTTC) || Math.round((ht + tva) * 100) / 100;
    const netTier = Math.round((ttc - air) * 100) / 100;

    const lines: Array<{ accountCode: string; accountLabel: string; debit: number; credit: number }> = [];

    if (isAchat) {
      lines.push({ accountCode: '601', accountLabel: 'Achats de marchandises / charges HT', debit: ht, credit: 0 });
      if (tva > 0) {
        lines.push({ accountCode: '445', accountLabel: 'État, TVA récupérable sur achats', debit: tva, credit: 0 });
      }
      lines.push({ accountCode: '401', accountLabel: `Fournisseur — ${invoice.tierName}`, debit: 0, credit: netTier });
      if (air > 0) {
        lines.push({ accountCode: '447', accountLabel: 'État, Retenue à la source (AIR)', debit: 0, credit: air });
      }
    } else if (isAvoir) {
      lines.push({ accountCode: '701', accountLabel: 'Ventes de marchandises (Avoir HT)', debit: ht, credit: 0 });
      if (tva > 0) {
        lines.push({ accountCode: '443', accountLabel: 'État, TVA facturée sur ventes (Avoir)', debit: tva, credit: 0 });
      }
      lines.push({ accountCode: '411', accountLabel: `Client — ${invoice.tierName}`, debit: 0, credit: ttc });
    } else {
      lines.push({ accountCode: '411', accountLabel: `Client — ${invoice.tierName}`, debit: netTier, credit: 0 });
      if (air > 0) {
        lines.push({ accountCode: '447', accountLabel: 'État, Acompte / Retenue AIR précomptée', debit: air, credit: 0 });
      }
      lines.push({ accountCode: '701', accountLabel: 'Ventes de marchandises / prestations HT', debit: 0, credit: ht });
      if (tva > 0) {
        lines.push({ accountCode: '443', accountLabel: 'État, TVA facturée sur ventes', debit: 0, credit: tva });
      }
    }

    const entry = this.entryRepo.create({
      entryNumber,
      date: invoice.date,
      journalType,
      wording: `Facture ${invoice.invoiceNumber} - ${invoice.tierName}`,
      pieceNumber: invoice.invoiceNumber,
      isValidated: true,
      createdBy: userId,
      companyId,
      lines: lines as any,
    });
    await this.entryRepo.save(entry);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'INVOICE_VALIDATED',
      entityType: 'Invoice',
      entityId: invoice.id,
      metadata: { invoiceNumber: invoice.invoiceNumber },
    });

    return invoice;
  }
}
