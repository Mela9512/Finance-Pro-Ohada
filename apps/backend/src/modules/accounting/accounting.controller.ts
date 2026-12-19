import { Controller, Get, Post, Body, Query, Res, Param } from '@nestjs/common';
import { Response } from 'express';
import { AccountingService } from './accounting.service';
import { PdfService } from '../../common/services/pdf.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';

@Controller('accounting')
export class AccountingController {
  constructor(
    private readonly accountingService: AccountingService,
    private readonly pdfService: PdfService,
  ) {}

  @Get('accounts')
  getAccounts() {
    return this.accountingService.getAccounts();
  }

  @Get('entries')
  getEntries(@CurrentUser() user: AuthenticatedUser) {
    return this.accountingService.getJournalEntries(user.companyId);
  }

  @Get('journals/pdf')
  async downloadJournalPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Query('journalType') journalType: string | undefined,
    @Res() res: Response,
  ) {
    const normalized = (journalType || 'TOUS').trim().toUpperCase();
    const [entries, company, accounts] = await Promise.all([
      this.accountingService.getJournalEntries(user.companyId, normalized),
      this.accountingService.getCompany(user.companyId),
      this.accountingService.getAccounts(),
    ]);
    const labelsMap = new Map(accounts.map((a) => [a.code, a.label]));
    const buffer = await this.pdfService.generateJournalPdf(normalized, entries, company, labelsMap);
    const slug = normalized === 'TOUS' ? 'livre-journal-complet' : `journal-${normalized.toLowerCase()}`;
    const filename = `${slug}-${new Date().toISOString().substring(0, 10)}.pdf`;
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }

  @Post('entries')
  createEntry(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateJournalEntryDto) {
    return this.accountingService.createJournalEntry(user.companyId, user.userId, body);
  }

  @Roles('ADMIN', 'COMPTABLE')
  @Post('entries/:id/reverse')
  reverseEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body?: { reason?: string },
  ) {
    return this.accountingService.reverseJournalEntry(user.companyId, user.userId, id, body?.reason);
  }

  @Get('grand-livre')
  getGrandLivre(@CurrentUser() user: AuthenticatedUser, @Query('accountCode') accountCode?: string) {
    return this.accountingService.getGrandLivre(user.companyId, accountCode);
  }

  @Get('balance')
  getBalance(@CurrentUser() user: AuthenticatedUser) {
    return this.accountingService.getBalanceGenerale(user.companyId);
  }

  @Post('toggle-exercice')
  toggleExercice(@CurrentUser() user: AuthenticatedUser, @Body() body: { isClosed: boolean }) {
    return this.accountingService.toggleExerciceStatus(user.companyId, body.isClosed);
  }

  @Get('next-entry-number')
  getNextEntryNumber(
    @CurrentUser() user: AuthenticatedUser,
    @Query('journalType') journalType: string,
    @Query('date') date: string,
  ) {
    return this.accountingService.getNextEntryNumber(user.companyId, journalType, date);
  }
}
