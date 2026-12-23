import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { UserEntity } from '../../entities/user.entity';
import { UserCompanyEntity } from '../../entities/user-company.entity';
import { CompanyEntity } from '../../entities/company.entity';
import { PasswordResetTokenEntity } from '../../entities/password-reset-token.entity';
import { InviteTokenEntity } from '../../entities/invite-token.entity';
import { EmailService } from '../../common/services/email.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { RegisterDto } from './dto/register.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { CreateCompanyDto } from './dto/create-company.dto';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1h

const POSTE_METADATA: Record<string, { label: string; role: 'ADMIN' | 'COMPTABLE' | 'GESTIONNAIRE' }> = {
  dirigeant: { label: 'Dirigeant', role: 'COMPTABLE' },
  comptable: { label: 'Comptable', role: 'COMPTABLE' },
  tresorier: { label: 'Trésorier', role: 'COMPTABLE' },
  fiscaliste: { label: 'Fiscaliste', role: 'COMPTABLE' },
  cabinet: { label: 'Cabinet (externe)', role: 'COMPTABLE' },
  commercial: { label: 'Commercial / Facturation', role: 'GESTIONNAIRE' },
  stocks: { label: 'Achats & Stocks', role: 'GESTIONNAIRE' },
  rh: { label: 'RH (Ressources Humaines)', role: 'GESTIONNAIRE' },
  controleur: { label: 'Contrôleur de Gestion', role: 'COMPTABLE' },
  admin: { label: 'Administrateur', role: 'ADMIN' },
};

function computePosteKeyDigest(rawKey: string): string {
  const secret = process.env.JWT_SECRET || 'financepro_jwt_secret_key_2026';
  return crypto.createHmac('sha256', secret).update(rawKey.trim()).digest('hex');
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    @InjectRepository(UserCompanyEntity) private readonly userCompanies: Repository<UserCompanyEntity>,
    @InjectRepository(CompanyEntity) private readonly companies: Repository<CompanyEntity>,
    @InjectRepository(PasswordResetTokenEntity) private readonly resetTokens: Repository<PasswordResetTokenEntity>,
    @InjectRepository(InviteTokenEntity) private readonly inviteTokens: Repository<InviteTokenEntity>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly auditLogService: AuditLogService,
  ) {}

  private async ensureUserCompanyMembership(user: UserEntity): Promise<void> {
    if (!user.companyId) return;
    const existing = await this.userCompanies.findOne({
      where: { userId: user.id, companyId: user.companyId },
    });
    if (!existing) {
      await this.userCompanies.save(
        this.userCompanies.create({
          userId: user.id,
          companyId: user.companyId,
          role: user.role,
        }),
      );
    }
  }

  private async getUserCompanies(user: UserEntity): Promise<CompanyEntity[]> {
    await this.ensureUserCompanyMembership(user);
    const memberships = await this.userCompanies.find({
      where: { userId: user.id },
      order: { createdAt: 'ASC' },
    });
    if (memberships.length === 0) return [];
    const ids = memberships.map((m) => m.companyId);
    const rows = await this.companies.find({ where: { id: In(ids) } });
    const byId = new Map(rows.map((c) => [c.id, c]));
    return ids.map((id) => byId.get(id)).filter((c): c is CompanyEntity => Boolean(c));
  }

  private async issueSession(user: UserEntity, company: CompanyEntity | null) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });
    const companies = await this.getUserCompanies(user);
    return {
      accessToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.companyId },
      company,
      companies,
    };
  }

  async login(email: string, password: string) {
    const user = await this.users.findOne({ where: { email: email.trim().toLowerCase() } });
    if (!user) {
      throw new UnauthorizedException('Identifiants incorrects');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Identifiants incorrects');
    }

    const company = await this.companies.findOne({ where: { id: user.companyId } });
    await this.auditLogService.log({
      companyId: user.companyId,
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
    });
    return this.issueSession(user, company);
  }

  async loginWithPosteKey(securityKey: string, requestedPosteId?: string) {
    const trimmed = (securityKey || '').trim();
    if (trimmed.length < 4) {
      throw new UnauthorizedException('Clé de sécurité de poste invalide');
    }

    const digest = computePosteKeyDigest(trimmed);
    const allCompanies = await this.companies
      .createQueryBuilder('company')
      .addSelect('company.posteSecurityKeys')
      .getMany();

    let matchedCompany: CompanyEntity | null = null;
    let matchedPosteId: string | null = null;

    // 1. Recherche rapide par digest HMAC, toujours confirmée par bcrypt.compare
    for (const company of allCompanies) {
      const keys = company.posteSecurityKeys || {};
      for (const [posteId, entry] of Object.entries(keys)) {
        if (requestedPosteId && posteId !== requestedPosteId) continue;
        if (!entry?.hash) continue;
        if (entry.keyDigest === digest) {
          const ok = await bcrypt.compare(trimmed, entry.hash);
          if (ok) {
            matchedCompany = company;
            matchedPosteId = posteId;
            break;
          }
        }
      }
      if (matchedCompany) break;
    }

    // 2. Fallback bcrypt pour d'éventuelles clés créées avant l'ajout de keyDigest
    if (!matchedCompany) {
      for (const company of allCompanies) {
        const keys = company.posteSecurityKeys || {};
        for (const [posteId, entry] of Object.entries(keys)) {
          if (requestedPosteId && posteId !== requestedPosteId) continue;
          if (!entry?.hash || entry.keyDigest) continue;
          const ok = await bcrypt.compare(trimmed, entry.hash);
          if (ok) {
            matchedCompany = company;
            matchedPosteId = posteId;
            break;
          }
        }
        if (matchedCompany) break;
      }
    }

    if (!matchedCompany || !matchedPosteId) {
      throw new UnauthorizedException('Clé de sécurité incorrecte ou non reconnue');
    }

    // Retrouver un compte d'ancrage dans l'entreprise pour la traçabilité d'audit
    const membership = await this.userCompanies.findOne({
      where: { companyId: matchedCompany.id },
      order: { createdAt: 'ASC' },
    });
    const anchorUser =
      (membership ? await this.users.findOne({ where: { id: membership.userId } }) : null) ||
      (await this.users.findOne({ where: { companyId: matchedCompany.id }, order: { createdAt: 'ASC' } }));

    if (!anchorUser) {
      throw new UnauthorizedException("Aucun compte associé à cette entreprise");
    }

    const meta = POSTE_METADATA[matchedPosteId] || { label: matchedPosteId, role: 'COMPTABLE' as const };
    const accessToken = await this.jwtService.signAsync({
      sub: anchorUser.id,
      email: anchorUser.email,
      role: meta.role,
      companyId: matchedCompany.id,
      posteScope: matchedPosteId,
    });

    await this.auditLogService.log({
      companyId: matchedCompany.id,
      userId: anchorUser.id,
      action: 'POSTE_KEY_LOGIN',
      entityType: 'Company',
      entityId: matchedCompany.id,
      metadata: { posteId: matchedPosteId, role: meta.role },
    });

    const { posteSecurityKeys: _omitKeys, ...safeCompany } = matchedCompany as any;

    return {
      accessToken,
      posteId: matchedPosteId,
      user: {
        id: anchorUser.id,
        email: anchorUser.email,
        name: matchedCompany.posteHolders?.[matchedPosteId]?.trim() || `Poste ${meta.label}`,
        role: meta.role,
        companyId: matchedCompany.id,
        posteScope: matchedPosteId,
      },
      company: safeCompany as CompanyEntity,
      companies: [safeCompany as CompanyEntity],
    };
  }

  async register(dto: RegisterDto) {
    const existing = await this.users.findOne({ where: { email: dto.email.toLowerCase() } });
    if (existing) {
      throw new ConflictException('Un compte existe déjà avec cet email');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const { user, company } = await this.dataSource.transaction(async (manager) => {
      const company = await manager.save(
        CompanyEntity,
        manager.create(CompanyEntity, { name: dto.companyName }),
      );
      const user = await manager.save(
        UserEntity,
        manager.create(UserEntity, {
          email: dto.email.toLowerCase(),
          passwordHash,
          name: dto.name,
          role: 'ADMIN',
          companyId: company.id,
        }),
      );
      await manager.save(
        UserCompanyEntity,
        manager.create(UserCompanyEntity, {
          userId: user.id,
          companyId: company.id,
          role: 'ADMIN',
        }),
      );
      return { user, company };
    });

    await this.auditLogService.log({
      companyId: company.id,
      userId: user.id,
      action: 'COMPANY_REGISTERED',
      entityType: 'Company',
      entityId: company.id,
      metadata: { companyName: company.name, adminEmail: user.email },
    });

    return this.issueSession(user, company);
  }

  async getProfile(userId: string, scope?: { posteScope?: string; role?: string; companyId?: string }) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }

    if (scope?.posteScope) {
      const scopedCompanyId = scope.companyId || user.companyId;
      const scopedCompany = scopedCompanyId
        ? await this.companies.findOne({ where: { id: scopedCompanyId } })
        : null;
      const meta = POSTE_METADATA[scope.posteScope] || { label: scope.posteScope, role: 'COMPTABLE' as const };
      return {
        user: {
          id: user.id,
          email: user.email,
          name: scopedCompany?.posteHolders?.[scope.posteScope]?.trim() || `Poste ${meta.label}`,
          role: (scope.role || meta.role) as any,
          companyId: scopedCompanyId,
          posteScope: scope.posteScope,
        },
        company: scopedCompany,
        companies: scopedCompany ? [scopedCompany] : [],
      };
    }

    const companies = await this.getUserCompanies(user);
    const company =
      (user.companyId ? companies.find((c) => c.id === user.companyId) : null) ||
      (user.companyId ? await this.companies.findOne({ where: { id: user.companyId } }) : null);
    return {
      user: { id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.companyId },
      company,
      companies,
    };
  }

  async createCompany(userId: string, dto: CreateCompanyDto) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }

    await this.ensureUserCompanyMembership(user);

    const cleanName = dto.name.trim();
    const { company } = await this.dataSource.transaction(async (manager) => {
      const company = await manager.save(
        CompanyEntity,
        manager.create(CompanyEntity, {
          name: cleanName,
          legalName: cleanName,
          legalForm: dto.legalForm || undefined,
          country: dto.country || '',
          currency: dto.currency || 'XAF',
          isOnboarded: true,
        }),
      );
      await manager.save(
        UserCompanyEntity,
        manager.create(UserCompanyEntity, {
          userId: user.id,
          companyId: company.id,
          role: 'ADMIN',
        }),
      );
      user.companyId = company.id;
      user.role = 'ADMIN';
      await manager.save(UserEntity, user);
      return { company };
    });

    await this.auditLogService.log({
      companyId: company.id,
      userId: user.id,
      action: 'COMPANY_CREATED',
      entityType: 'Company',
      entityId: company.id,
      metadata: { companyName: company.name },
    });

    return this.issueSession(user, company);
  }

  async switchCompany(userId: string, companyId: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }

    await this.ensureUserCompanyMembership(user);
    const membership = await this.userCompanies.findOne({
      where: { userId: user.id, companyId },
    });
    if (!membership) {
      throw new ForbiddenException("Vous n'avez pas accès à cette entreprise");
    }

    const company = await this.companies.findOne({ where: { id: companyId } });
    if (!company) {
      throw new NotFoundException('Entreprise introuvable');
    }

    user.companyId = company.id;
    user.role = membership.role;
    await this.users.save(user);

    await this.auditLogService.log({
      companyId: company.id,
      userId: user.id,
      action: 'COMPANY_SWITCHED',
      entityType: 'Company',
      entityId: company.id,
      metadata: { companyName: company.name },
    });

    return this.issueSession(user, company);
  }

  async removeCompany(userId: string, companyId: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }

    await this.ensureUserCompanyMembership(user);
    const memberships = await this.userCompanies.find({
      where: { userId: user.id },
      order: { createdAt: 'ASC' },
    });

    const target = memberships.find((m) => m.companyId === companyId);
    if (!target) {
      throw new NotFoundException('Entreprise introuvable dans votre portefeuille');
    }
    if (memberships.length <= 1) {
      throw new BadRequestException('Vous devez conserver au moins une entreprise active.');
    }

    await this.userCompanies.delete({ id: target.id });
    const remaining = memberships.filter((m) => m.companyId !== companyId);

    if (user.companyId === companyId) {
      user.companyId = remaining[0].companyId;
      user.role = remaining[0].role;
      await this.users.save(user);
    }

    const activeCompany = await this.companies.findOne({ where: { id: user.companyId } });
    return this.issueSession(user, activeCompany);
  }

  async forgotPassword(email: string, appUrl: string): Promise<void> {
    const user = await this.users.findOne({ where: { email: email.toLowerCase() } });
    if (!user) {
      // Ne pas révéler si l'email existe ou non
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    await this.resetTokens.save(
      this.resetTokens.create({
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      }),
    );

    const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;
    await this.emailService.sendPasswordReset(user.email, resetUrl);
  }

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const resetToken = await this.resetTokens.findOne({ where: { tokenHash } });
    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Lien de réinitialisation invalide ou expiré');
    }

    const user = await this.users.findOne({ where: { id: resetToken.userId } });
    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(user);

    resetToken.usedAt = new Date();
    await this.resetTokens.save(resetToken);

    await this.auditLogService.log({
      companyId: user.companyId,
      userId: user.id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: user.id,
    });
  }

  async validateInvite(rawToken: string) {
    const tokenHash = hashToken(rawToken);
    const invite = await this.inviteTokens.findOne({ where: { tokenHash } });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      throw new UnauthorizedException('Invitation invalide ou expirée');
    }
    const company = await this.companies.findOne({ where: { id: invite.companyId } });
    return { email: invite.email, role: invite.role, companyName: company?.name };
  }

  async acceptInvite(dto: AcceptInviteDto) {
    const tokenHash = hashToken(dto.token);
    const invite = await this.inviteTokens.findOne({ where: { tokenHash } });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      throw new UnauthorizedException('Invitation invalide ou expirée');
    }

    const existing = await this.users.findOne({ where: { email: invite.email.toLowerCase() } });
    if (existing) {
      throw new ConflictException('Un compte existe déjà avec cet email');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.users.save(
      this.users.create({
        email: invite.email.toLowerCase(),
        passwordHash,
        name: dto.name,
        role: invite.role,
        companyId: invite.companyId,
      }),
    );

    await this.userCompanies.save(
      this.userCompanies.create({
        userId: user.id,
        companyId: invite.companyId,
        role: invite.role,
      }),
    );

    invite.acceptedAt = new Date();
    await this.inviteTokens.save(invite);

    const company = await this.companies.findOne({ where: { id: invite.companyId } });
    await this.auditLogService.log({
      companyId: invite.companyId,
      userId: user.id,
      action: 'INVITE_ACCEPTED',
      entityType: 'User',
      entityId: user.id,
      metadata: { role: invite.role },
    });
    return this.issueSession(user, company);
  }
}
