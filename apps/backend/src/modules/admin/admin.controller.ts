import { Controller, Get, Post, Put, Delete, Body, Param, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AdminService } from './admin.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { InviteUserDto } from './dto/invite-user.dto';
import { SetPosteKeyDto, UpdatePosteDailyStateDto, UpdatePosteHolderDto, VerifyPosteKeyDto } from './dto/poste-key.dto';

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('company')
  getCompany(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getCompany(user.companyId);
  }

  @Get('users')
  @Roles('ADMIN')
  getUsers(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getUsers(user.companyId);
  }

  @Put('company')
  @Roles('ADMIN')
  updateCompany(@CurrentUser() user: AuthenticatedUser, @Body() body: UpdateCompanyDto) {
    return this.adminService.updateCompany(user.companyId, user.userId, body);
  }

  @Post('onboarding')
  @Roles('ADMIN')
  completeOnboarding(@CurrentUser() user: AuthenticatedUser, @Body() body: UpdateCompanyDto) {
    return this.adminService.completeOnboarding(user.companyId, user.userId, body);
  }

  @Post('close-exercice')
  @Roles('ADMIN')
  closeExercice(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.setExerciceClosed(user.companyId, user.userId, true);
  }

  @Post('reopen-exercice')
  @Roles('ADMIN')
  reopenExercice(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.setExerciceClosed(user.companyId, user.userId, false);
  }

  @Post('users')
  @Roles('ADMIN')
  createUser(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateUserDto) {
    return this.adminService.createUser(user.companyId, user.userId, body);
  }

  @Post('invite')
  @Roles('ADMIN')
  inviteUser(@CurrentUser() user: AuthenticatedUser, @Body() body: InviteUserDto, @Req() req: Request) {
    const appUrl = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;
    return this.adminService.inviteUser(user.companyId, user.userId, body, appUrl);
  }

  // ─── Clés de sécurité par poste de travail ────────────────────────────────
  @Get('poste-keys')
  getPosteKeys(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getPosteKeysStatus(user.companyId);
  }

  @Get('poste-keys/reveal')
  @Roles('ADMIN')
  revealPosteKeys(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getPosteKeysReveal(user.companyId);
  }

  @Put('poste-keys/:posteId')
  @Roles('ADMIN')
  setPosteKey(
    @CurrentUser() user: AuthenticatedUser,
    @Param('posteId') posteId: string,
    @Body() body: SetPosteKeyDto,
  ) {
    return this.adminService.setPosteKey(user.companyId, user.userId, posteId, body.securityKey);
  }

  @Delete('poste-keys/:posteId')
  @Roles('ADMIN')
  removePosteKey(@CurrentUser() user: AuthenticatedUser, @Param('posteId') posteId: string) {
    return this.adminService.removePosteKey(user.companyId, user.userId, posteId);
  }

  @Post('poste-keys/:posteId/verify')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  verifyPosteKey(
    @CurrentUser() user: AuthenticatedUser,
    @Param('posteId') posteId: string,
    @Body() body: VerifyPosteKeyDto,
  ) {
    return this.adminService.verifyPosteKey(user.companyId, user.userId, posteId, body.securityKey);
  }

  // ─── Synchronisation multi-appareils (titulaires de postes & état Ma Journée) ──
  @Get('workspace-sync')
  getWorkspaceSync(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getWorkspaceSync(user.companyId);
  }

  @Get('poste-holders')
  getPosteHolders(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getPosteHolders(user.companyId);
  }

  @Put('poste-holders/:posteId')
  setPosteHolder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('posteId') posteId: string,
    @Body() body: UpdatePosteHolderDto,
  ) {
    return this.adminService.setPosteHolder(
      user.companyId,
      user.userId,
      posteId,
      body.holderName,
      user.posteScope,
    );
  }

  @Put('poste-daily-state/:posteId')
  setPosteDailyState(
    @CurrentUser() user: AuthenticatedUser,
    @Param('posteId') posteId: string,
    @Body() body: UpdatePosteDailyStateDto,
  ) {
    return this.adminService.setPosteDailyState(
      user.companyId,
      user.userId,
      posteId,
      body,
      user.posteScope,
    );
  }

  // ─── Suivi Attestation de Conformité Sociale (ACS — CNPS) ─────────────────
  @Put('acs')
  @Roles('ADMIN', 'COMPTABLE', 'GESTIONNAIRE')
  updateAcsStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      reference?: string;
      cnpsEmployerNumber?: string;
      issueDate?: string;
      validUntil?: string;
      qrVerificationUrl?: string;
      notes?: string;
    },
  ) {
    return this.adminService.updateAcsStatus(user.companyId, user.userId, body || {});
  }
}
