import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { CompanyEntity } from '../../entities/company.entity';
import { UserEntity } from '../../entities/user.entity';
import { InviteTokenEntity } from '../../entities/invite-token.entity';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { InviteUserDto } from './dto/invite-user.dto';
import { AuditLogService } from '../../common/services/audit-log.service';
import { EmailService } from '../../common/services/email.service';

const VALID_POSTE_IDS = new Set([
  'dirigeant',
  'comptable',
  'tresorier',
  'fiscaliste',
  'cabinet',
  'commercial',
  'stocks',
  'rh',
  'controleur',
  'admin',
]);

export interface PosteKeyStatus {
  posteId: string;
  isProtected: boolean;
  updatedAt?: string;
}

export interface AdminPosteKeyReveal extends PosteKeyStatus {
  securityKey?: string | null;
}

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(CompanyEntity) private readonly companyRepo: Repository<CompanyEntity>,
    @InjectRepository(UserEntity) private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(InviteTokenEntity) private readonly inviteRepo: Repository<InviteTokenEntity>,
    private readonly auditLogService: AuditLogService,
    private readonly emailService: EmailService,
  ) {}

  getCompany(companyId: string): Promise<CompanyEntity> {
    return this.companyRepo.findOne({ where: { id: companyId } });
  }

  async updateCompany(companyId: string, userId: string, dto: UpdateCompanyDto): Promise<CompanyEntity> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }

    const cleanDto = { ...dto };
    if (cleanDto.rccm === '') delete cleanDto.rccm;
    if (cleanDto.nif === '') delete cleanDto.nif;

    Object.assign(company, cleanDto);
    const updated = await this.companyRepo.save(company);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'COMPANY_UPDATED',
      entityType: 'Company',
      entityId: companyId,
      metadata: cleanDto as Record<string, unknown>,
    });
    return updated;
  }

  async completeOnboarding(companyId: string, userId: string, dto: UpdateCompanyDto): Promise<CompanyEntity> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }

    const cleanDto = { ...dto };
    if (cleanDto.rccm === '') delete cleanDto.rccm;
    if (cleanDto.nif === '') delete cleanDto.nif;

    Object.assign(company, cleanDto, { isOnboarded: true });
    const updated = await this.companyRepo.save(company);

    await this.auditLogService.log({
      companyId,
      userId,
      action: 'ONBOARDING_COMPLETED',
      entityType: 'Company',
      entityId: companyId,
    });
    return updated;
  }

  async setExerciceClosed(companyId: string, userId: string, closed: boolean): Promise<CompanyEntity> {
    await this.companyRepo.update({ id: companyId }, { isExerciceClosed: closed });
    await this.auditLogService.log({
      companyId,
      userId,
      action: closed ? 'EXERCICE_CLOSED' : 'EXERCICE_REOPENED',
      entityType: 'Company',
      entityId: companyId,
    });
    return this.companyRepo.findOne({ where: { id: companyId } });
  }

  getUsers(companyId: string): Promise<UserEntity[]> {
    return this.userRepo.find({ where: { companyId }, order: { createdAt: 'ASC' } });
  }

  async createUser(companyId: string, actorUserId: string, dto: CreateUserDto): Promise<Omit<UserEntity, 'passwordHash'>> {
    const existing = await this.userRepo.findOne({ where: { email: dto.email.toLowerCase() } });
    if (existing) {
      throw new ConflictException('Un utilisateur avec cet email existe déjà');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userRepo.save(
      this.userRepo.create({
        email: dto.email.toLowerCase(),
        passwordHash,
        name: dto.name,
        role: dto.role,
        companyId,
      }),
    );

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user.id,
      metadata: { email: user.email, role: user.role },
    });

    const { passwordHash: _omit, ...safeUser } = user;
    return safeUser;
  }

  async inviteUser(companyId: string, actorUserId: string, dto: InviteUserDto, appUrl: string): Promise<{ message: string }> {
    const existing = await this.userRepo.findOne({ where: { email: dto.email.toLowerCase() } });
    if (existing) {
      if (existing.companyId === companyId) {
        if (existing.id === actorUserId && dto.role !== 'ADMIN') {
          throw new BadRequestException('Vous ne pouvez pas modifier ou rétrograder votre propre rôle d\'administrateur principal.');
        }
        existing.role = dto.role as any;
        await this.userRepo.save(existing);
        return { message: `Le rôle de ${existing.name || existing.email} a été mis à jour avec succès en [ ${dto.role} ].` };
      }
      throw new ConflictException('Un utilisateur avec cet email existe déjà dans un autre compte.');
    }

    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    const rawToken = crypto.randomBytes(32).toString('hex');

    await this.inviteRepo.save(
      this.inviteRepo.create({
        companyId,
        email: dto.email.toLowerCase(),
        role: dto.role,
        tokenHash: hashToken(rawToken),
        invitedBy: actorUserId,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      }),
    );

    const inviteUrl = `${appUrl}/accept-invite?token=${rawToken}`;
    await this.emailService.sendInvite(dto.email, company?.name || 'MELO COMPTA', inviteUrl);

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'USER_INVITED',
      entityType: 'InviteToken',
      metadata: { email: dto.email, role: dto.role },
    });

    return { message: `Invitation envoyée à ${dto.email}` };
  }

  private assertValidPosteId(posteId: string): void {
    if (!VALID_POSTE_IDS.has(posteId)) {
      throw new BadRequestException(`Poste inconnu : ${posteId}`);
    }
  }

  private async loadCompanyWithPosteKeys(companyId: string): Promise<CompanyEntity> {
    const company = await this.companyRepo
      .createQueryBuilder('company')
      .addSelect('company.posteSecurityKeys')
      .where('company.id = :companyId', { companyId })
      .getOne();
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }
    return company;
  }

  async getPosteKeysStatus(companyId: string): Promise<Record<string, PosteKeyStatus>> {
    const company = await this.loadCompanyWithPosteKeys(companyId);
    const keys = company.posteSecurityKeys || {};
    const statusMap: Record<string, PosteKeyStatus> = {};
    for (const posteId of VALID_POSTE_IDS) {
      const entry = keys[posteId];
      statusMap[posteId] = {
        posteId,
        isProtected: Boolean(entry?.hash),
        updatedAt: entry?.updatedAt,
      };
    }
    return statusMap;
  }

  private computePosteKeyDigest(rawKey: string): string {
    const secret = process.env.JWT_SECRET || 'financepro_jwt_secret_key_2026';
    return crypto.createHmac('sha256', secret).update(rawKey.trim()).digest('hex');
  }

  private getEncryptionKey(): Buffer {
    const secret = process.env.JWT_SECRET || 'financepro_jwt_secret_key_2026';
    return crypto.createHash('sha256').update(`poste-keys-enc:${secret}`).digest();
  }

  private encryptPosteKey(rawKey: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.getEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(rawKey, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  private decryptPosteKey(payload?: string): string | null {
    if (!payload) return null;
    try {
      const [ivHex, tagHex, encHex] = payload.split(':');
      if (!ivHex || !tagHex || !encHex) return null;
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.getEncryptionKey(),
        Buffer.from(ivHex, 'hex'),
      );
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encHex, 'hex')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  async getPosteKeysReveal(companyId: string): Promise<Record<string, AdminPosteKeyReveal>> {
    const company = await this.loadCompanyWithPosteKeys(companyId);
    const keys = company.posteSecurityKeys || {};
    const result: Record<string, AdminPosteKeyReveal> = {};
    for (const posteId of VALID_POSTE_IDS) {
      const entry = keys[posteId];
      result[posteId] = {
        posteId,
        isProtected: Boolean(entry?.hash),
        updatedAt: entry?.updatedAt,
        securityKey: entry?.hash ? this.decryptPosteKey(entry.encryptedKey) : null,
      };
    }
    return result;
  }

  async setPosteKey(
    companyId: string,
    actorUserId: string,
    posteId: string,
    rawKey: string,
  ): Promise<AdminPosteKeyReveal> {
    this.assertValidPosteId(posteId);
    const trimmed = (rawKey || '').trim();
    if (trimmed.length < 4) {
      throw new BadRequestException('La clé de sécurité doit contenir au moins 4 caractères.');
    }

    const keyDigest = this.computePosteKeyDigest(trimmed);

    // Garantir l'unicité de la clé afin que la connexion directe par clé sur /login
    // identifie sans ambiguïté l'entreprise et le poste correspondants.
    const allCompanies = await this.companyRepo
      .createQueryBuilder('company')
      .addSelect('company.posteSecurityKeys')
      .getMany();
    for (const c of allCompanies) {
      const entries = c.posteSecurityKeys || {};
      for (const [existingPosteId, entry] of Object.entries(entries)) {
        if (c.id === companyId && existingPosteId === posteId) continue;
        if (!entry?.hash) continue;
        if (entry.keyDigest && entry.keyDigest === keyDigest) {
          throw new ConflictException(
            'Cette clé de sécurité est déjà attribuée à un autre poste. Choisissez-en une autre ou cliquez sur Générer.',
          );
        }
      }
    }

    const company = await this.loadCompanyWithPosteKeys(companyId);
    const hash = await bcrypt.hash(trimmed, 10);
    const encryptedKey = this.encryptPosteKey(trimmed);
    const updatedAt = new Date().toISOString();
    const nextKeys = {
      ...(company.posteSecurityKeys || {}),
      [posteId]: { hash, keyDigest, encryptedKey, updatedAt, updatedBy: actorUserId },
    };

    company.posteSecurityKeys = nextKeys;
    await this.companyRepo.save(company);

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'POSTE_KEY_SET',
      entityType: 'Company',
      entityId: companyId,
      metadata: { posteId },
    });

    return { posteId, isProtected: true, updatedAt, securityKey: trimmed };
  }

  async removePosteKey(
    companyId: string,
    actorUserId: string,
    posteId: string,
  ): Promise<PosteKeyStatus> {
    this.assertValidPosteId(posteId);
    const company = await this.loadCompanyWithPosteKeys(companyId);
    const nextKeys = { ...(company.posteSecurityKeys || {}) };
    delete nextKeys[posteId];

    company.posteSecurityKeys = nextKeys;
    await this.companyRepo.save(company);

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'POSTE_KEY_REMOVED',
      entityType: 'Company',
      entityId: companyId,
      metadata: { posteId },
    });

    return { posteId, isProtected: false };
  }

  async verifyPosteKey(
    companyId: string,
    actorUserId: string,
    posteId: string,
    rawKey: string,
  ): Promise<{ valid: boolean; posteId: string }> {
    this.assertValidPosteId(posteId);
    const company = await this.loadCompanyWithPosteKeys(companyId);
    const entry = company.posteSecurityKeys?.[posteId];

    if (!entry?.hash) {
      return { valid: true, posteId };
    }

    const valid = await bcrypt.compare((rawKey || '').trim(), entry.hash);
    if (!valid) {
      await this.auditLogService.log({
        companyId,
        userId: actorUserId,
        action: 'POSTE_UNLOCK_FAILED',
        entityType: 'Company',
        entityId: companyId,
        metadata: { posteId },
      });
      throw new UnauthorizedException('Clé de sécurité incorrecte pour ce poste.');
    }

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'POSTE_UNLOCKED',
      entityType: 'Company',
      entityId: companyId,
      metadata: { posteId },
    });

    return { valid: true, posteId };
  }

  // ─── Titulaires de postes & état quotidien « Ma Journée » (sync multi-appareils) ──

  async getPosteHolders(companyId: string): Promise<Record<string, string>> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }
    return company.posteHolders || {};
  }

  async setPosteHolder(
    companyId: string,
    actorUserId: string,
    posteId: string,
    holderName: string,
    posteScope?: string,
  ): Promise<Record<string, string>> {
    this.assertValidPosteId(posteId);
    if (posteScope && posteScope !== posteId) {
      throw new ForbiddenException('Vous ne pouvez modifier que le titulaire de votre propre poste.');
    }
    const trimmed = (holderName || '').trim();
    if (!trimmed) {
      throw new BadRequestException('Le nom du titulaire ne peut pas être vide.');
    }

    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }

    const nextHolders = {
      ...(company.posteHolders || {}),
      [posteId]: trimmed,
    };
    company.posteHolders = nextHolders;
    await this.companyRepo.save(company);

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'POSTE_HOLDER_UPDATED',
      entityType: 'Company',
      entityId: companyId,
      metadata: { posteId, holderName: trimmed },
    });

    return nextHolders;
  }

  async setPosteDailyState(
    companyId: string,
    actorUserId: string,
    posteId: string,
    payload: { date: string; dismissedIds: string[]; closedAt?: string | null },
    posteScope?: string,
  ): Promise<Record<string, { date: string; dismissedIds: string[]; closedAt: string | null }>> {
    this.assertValidPosteId(posteId);
    if (posteScope && posteScope !== posteId) {
      throw new ForbiddenException('Vous ne pouvez modifier que l’état quotidien de votre propre poste.');
    }

    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }

    const cleanIds = Array.from(
      new Set(
        (Array.isArray(payload.dismissedIds) ? payload.dismissedIds : [])
          .map((id) => String(id || '').trim())
          .filter(Boolean),
      ),
    ).slice(0, 200);

    const nextDailyState = {
      ...(company.posteDailyState || {}),
      [posteId]: {
        date: payload.date,
        dismissedIds: cleanIds,
        closedAt: payload.closedAt || null,
      },
    };
    company.posteDailyState = nextDailyState;
    await this.companyRepo.save(company);

    return nextDailyState;
  }

  async getWorkspaceSync(companyId: string): Promise<{
    companyUpdatedAt: string;
    company: CompanyEntity;
    posteHolders: Record<string, string>;
    posteDailyState: Record<string, { date: string; dismissedIds: string[]; closedAt: string | null }>;
    posteKeys: Record<string, PosteKeyStatus>;
  }> {
    const company = await this.loadCompanyWithPosteKeys(companyId);
    const keys = company.posteSecurityKeys || {};
    const posteKeys: Record<string, PosteKeyStatus> = {};
    for (const posteId of VALID_POSTE_IDS) {
      const entry = keys[posteId];
      posteKeys[posteId] = {
        posteId,
        isProtected: Boolean(entry?.hash),
        updatedAt: entry?.updatedAt,
      };
    }

    const { posteSecurityKeys: _omit, ...safeCompany } = company as any;
    return {
      companyUpdatedAt: company.updatedAt ? company.updatedAt.toISOString() : new Date().toISOString(),
      company: safeCompany as CompanyEntity, 
      posteHolders: company.posteHolders || {},
      posteDailyState: company.posteDailyState || {},
      posteKeys,
    };
  }

  async updateAcsStatus(
    companyId: string,
    actorUserId: string,
    payload: {
      reference?: string;
      cnpsEmployerNumber?: string;
      issueDate?: string;
      validUntil?: string;
      qrVerificationUrl?: string;
      notes?: string;
    },
  ): Promise<CompanyEntity> {
    const company = await this.companyRepo.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }

    company.acsStatus = {
      reference: payload.reference?.trim() || undefined,
      cnpsEmployerNumber: payload.cnpsEmployerNumber?.trim() || undefined,
      issueDate: payload.issueDate?.trim() || undefined,
      validUntil: payload.validUntil?.trim() || undefined,
      qrVerificationUrl: payload.qrVerificationUrl?.trim() || undefined,
      notes: payload.notes?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.companyRepo.save(company);

    await this.auditLogService.log({
      companyId,
      userId: actorUserId,
      action: 'ACS_STATUS_UPDATED',
      entityType: 'Company',
      entityId: companyId,
      metadata: company.acsStatus as Record<string, unknown>,
    });

    return saved;
  }
}
