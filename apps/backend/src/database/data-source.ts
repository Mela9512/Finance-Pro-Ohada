import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';
import { UserEntity } from '../entities/user.entity';
import { UserCompanyEntity } from '../entities/user-company.entity';
import { CompanyEntity } from '../entities/company.entity';
import { AccountEntity } from '../entities/account.entity';
import { JournalEntryEntity } from '../entities/journal-entry.entity';
import { JournalLineEntity } from '../entities/journal-line.entity';
import { CustomerEntity } from '../entities/customer.entity';
import { SupplierEntity } from '../entities/supplier.entity';
import { InvoiceEntity } from '../entities/invoice.entity';
import { InvoiceItemEntity } from '../entities/invoice-item.entity';
import { TreasuryAccountEntity } from '../entities/treasury-account.entity';
import { TreasuryTransactionEntity } from '../entities/treasury-transaction.entity';
import { SequenceEntity } from '../entities/sequence.entity';
import { AuditLogEntity } from '../entities/audit-log.entity';
import { BudgetEntity } from '../entities/budget.entity';
import { PasswordResetTokenEntity } from '../entities/password-reset-token.entity';
import { InviteTokenEntity } from '../entities/invite-token.entity';
import { BankStatementLineEntity } from '../entities/bank-statement-line.entity';
import { BusinessPlanEntity } from '../entities/business-plan.entity';
import { ImmobilisationEntity } from '../entities/immobilisation.entity';
import { StockArticleEntity } from '../entities/stock-article.entity';
import { StockMouvementEntity } from '../entities/stock-mouvement.entity';
import { CommandeEntity } from '../entities/commande.entity';
import { CommandeItemEntity } from '../entities/commande-item.entity';
import { BonLivraisonEntity } from '../entities/bon-livraison.entity';
import { BonLivraisonItemEntity } from '../entities/bon-livraison-item.entity';
import { EmployeeEntity } from '../entities/employee.entity';
import { BulletinPaieEntity } from '../entities/bulletin-paie.entity';
import { DocumentEntity } from '../entities/document.entity';

dotenv.config();

/**
 * Normalise l'URL Supabase vers le Transaction Pooler (port 6543) afin d'éviter
 * l'erreur `EMAXCONNSESSION: max clients reached in session mode (pool_size: 15)`
 * lorsque plusieurs onglets, instances locales ou fonctions Vercel partagent la base.
 */
function resolveDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return rawUrl;
  if (process.env.DATABASE_POOLER_MODE === 'session') return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes('pooler.supabase.com') && (!parsed.port || parsed.port === '5432')) {
      parsed.port = '6543';
      return parsed.toString();
    }
  } catch {
    // URL non standard : on la conserve telle quelle
  }
  return rawUrl;
}

const resolvedDatabaseUrl = resolveDatabaseUrl(process.env.DATABASE_URL);
const isSupabase = resolvedDatabaseUrl?.includes('supabase');
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  url: resolvedDatabaseUrl,
  ssl: isSupabase || process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  extra: {
    // Pool compact adapté au pooler Supabase (évite la saturation des 15 slots session)
    max: Number(process.env.DB_POOL_MAX) || (isServerless ? 2 : 4),
    connectionTimeoutMillis: 20000,
    // Libère rapidement les connexions inactives côté pooler Supabase
    idleTimeoutMillis: 10000,
    allowExitOnIdle: isServerless,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    statement_timeout: 15000,
    query_timeout: 15000,
  },
  entities: [
    UserEntity,
    UserCompanyEntity,
    CompanyEntity,
    AccountEntity,
    JournalEntryEntity,
    JournalLineEntity,
    CustomerEntity,
    SupplierEntity,
    InvoiceEntity,
    InvoiceItemEntity,
    TreasuryAccountEntity,
    TreasuryTransactionEntity,
    SequenceEntity,
    AuditLogEntity,
    BudgetEntity,
    PasswordResetTokenEntity,
    InviteTokenEntity,
    BankStatementLineEntity,
    BusinessPlanEntity,
    ImmobilisationEntity,
    StockArticleEntity,
    StockMouvementEntity,
    CommandeEntity,
    CommandeItemEntity,
    BonLivraisonEntity,
    BonLivraisonItemEntity,
    EmployeeEntity,
    BulletinPaieEntity,
    DocumentEntity,
  ],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: true,
};

const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
