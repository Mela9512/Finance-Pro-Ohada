import { Body, Controller, Delete, Get, Param, Post, Put, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { PaieService } from './paie.service';
import { PdfService } from '../../common/services/pdf.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { CreateBulletinDto } from './dto/create-bulletin.dto';

@Controller('paie')
export class PaieController {
  constructor(
    private readonly service: PaieService,
    private readonly pdfService: PdfService,
  ) {}

  @Get('employees')
  getEmployees(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getEmployees(user.companyId);
  }

  @Get('employees/next-matricule')
  getNextMatricule(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getNextMatricule(user.companyId);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('employees')
  createEmployee(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateEmployeeDto) {
    return this.service.createEmployee(user.companyId, user.userId, dto);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Put('employees/:id')
  updateEmployee(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: Partial<CreateEmployeeDto>,
  ) {
    return this.service.updateEmployee(user.companyId, user.userId, id, dto);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('employees/:id/document/pdf')
  async generateEmployeeRhDocumentPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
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
    @Res() res: Response,
  ) {
    const docType =
      body?.type === 'certificat-travail' ||
      body?.type === 'attestation-salaire' ||
      body?.type === 'attestation-travail' ||
      body?.type === 'solde-tout-compte'
        ? body.type
        : 'attestation-travail';
    const data = await this.service.getEmployeeForRhDocument(user.companyId, id);
    const buffer = await this.pdfService.generateRhDocumentPdf({
      type: docType,
      employee: data.employee,
      company: data.company,
      latestBulletin: data.latestBulletin,
      options: body || {},
    });
    const safeName = (data.employee.nom || 'salarie')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_');
    const filename = `${docType}-${safeName}.pdf`;
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }

  @Get('bulletins')
  getBulletins(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getBulletins(user.companyId);
  }

  @Get('bulletins/justificatif-paiement/pdf')
  async getPaymentProofPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Query('year') yearStr: string | undefined,
    @Query('month') monthStr: string | undefined,
    @Res() res: Response,
  ) {
    const year = yearStr ? Number(yearStr) : undefined;
    const month = monthStr ? Number(monthStr) : undefined;
    const data = await this.service.getPaymentProofData(
      user.companyId,
      Number.isFinite(year) ? year : undefined,
      Number.isFinite(month) ? month : undefined,
    );
    const buffer = await this.pdfService.generatePayrollPaymentProofPdf(data);
    const suffix = year && month ? `${year}-${String(month).padStart(2, '0')}` : year ? `${year}` : 'global';
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="justificatif-paiement-salaires-${suffix}.pdf"`,
    });
    res.send(buffer);
  }

  @Get('bulletins/:id/pdf')
  async getBulletinPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.service.getBulletinForPdf(user.companyId, id);
    const buffer = await this.pdfService.generatePayslipPdf(data);
    const safeName = (data.bulletin.employeeName || 'salarie')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_');
    const filename = `bulletin-paie-${safeName}-${data.bulletin.periodYear}-${String(data.bulletin.periodMonth).padStart(2, '0')}.pdf`;
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('bulletins')
  createBulletin(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBulletinDto) {
    return this.service.createBulletin(user.companyId, user.userId, dto);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('bulletins/:id/valider')
  validateBulletin(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.validateBulletin(user.companyId, user.userId, id, user.email);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Post('bulletins/:id/payer')
  markBulletinPaid(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body?: { paymentMethod?: string },
  ) {
    return this.service.markBulletinPaid(user.companyId, user.userId, id, user.email, body?.paymentMethod);
  }

  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  @Delete('bulletins/:id')
  deleteDraftBulletin(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.deleteDraftBulletin(user.companyId, user.userId, id);
  }
}
