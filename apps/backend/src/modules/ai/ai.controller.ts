import { Controller, Get, Post, Body, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { AiService } from './ai.service';
import { AccountingService } from '../accounting/accounting.service';
import { PdfService } from '../../common/services/pdf.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { InvoiceOcrDto } from './dto/invoice-ocr.dto';
import { ChatDto } from './dto/chat.dto';
import { SuggestCompanyProfileDto } from './dto/suggest-company-profile.dto';
import { SuggestEntryDto } from './dto/suggest-entry.dto';
import { PeriodicReportDto } from './dto/periodic-report.dto';
import { ExportAiReportDto } from './dto/export-ai-report.dto';

@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly accountingService: AccountingService,
    private readonly pdfService: PdfService,
  ) {}

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('invoice-ocr')
  extractInvoice(@Body() body: InvoiceOcrDto) {
    return this.aiService.extractInvoiceFromFile(body.fileBase64, body.mimeType);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Get('suggest-account')
  suggestAccount(@CurrentUser() user: AuthenticatedUser, @Query('wording') wording: string) {
    return this.aiService.suggestAccountCode(user.companyId, wording || '');
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('suggest-entry')
  suggestEntry(@CurrentUser() user: AuthenticatedUser, @Body() body: SuggestEntryDto) {
    return this.aiService.suggestEntryPattern(user.companyId, body.wording, body.amount);
  }

  @Roles('ADMIN', 'COMPTABLE')
  @Get('anomalies')
  getAnomalies(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.detectAnomalies(user.companyId);
  }

  @Post('chat')
  async chat(@CurrentUser() user: AuthenticatedUser, @Body() body: ChatDto) {
    const answer = await this.aiService.chat(
      user.companyId,
      body.question,
      body.currentScreen,
      body.history,
      body.attachment,
    );
    return { answer };
  }

  @Post('periodic-report')
  generatePeriodicReport(@CurrentUser() user: AuthenticatedUser, @Body() body: PeriodicReportDto) {
    return this.aiService.generatePeriodicReport(
      user.companyId,
      body.periodType,
      body.referenceDate,
      body.focus,
    );
  }

  @Post('export-report/pdf')
  async exportReportPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ExportAiReportDto,
    @Res() res: Response,
  ) {
    const company = await this.accountingService.getCompany(user.companyId);
    const buffer = await this.pdfService.generateAiReportPdf(body, company);
    const safeSlug = (body.title || 'rapport-ia')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'rapport-ia';
    const filename = `${safeSlug}-${new Date().toISOString().substring(0, 10)}.pdf`;
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }

  @Get('cashflow-forecast')
  getCashflowForecast(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getCashflowForecast(user.companyId);
  }

  @Get('clients-risk')
  getClientsRisk(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getClientsRiskAnalysis(user.companyId);
  }

  @Get('suppliers-overdue')
  getSuppliersOverdue(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getSuppliersOverdueAnalysis(user.companyId);
  }

  @Get('explain-variation')
  getExplainVariation(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.explainFinancialVariation(user.companyId);
  }

  @Get('suggest-budget')
  suggestBudget(
    @CurrentUser() user: AuthenticatedUser,
    @Query('accountCode') accountCode: string,
    @Query('exercice') exercice: string,
  ) {
    return this.aiService.suggestBudgetAmount(user.companyId, accountCode, Number(exercice));
  }

  @Post('suggest-company-profile')
  suggestCompanyProfile(@Body() body: SuggestCompanyProfileDto) {
    return this.aiService.suggestCompanyProfile(
      body.companyName,
      body.sector,
      body.legalFormOptions,
      body.taxRegimeOptions,
      body.moduleOptions,
    );
  }
}
