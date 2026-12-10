import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';
import { dataSourceOptions } from './database/data-source';

import { AccountEntity } from './entities/account.entity';
import { CompanyEntity } from './entities/company.entity';
import { UserEntity } from './entities/user.entity';
import { UserCompanyEntity } from './entities/user-company.entity';
import { JournalEntryEntity } from './entities/journal-entry.entity';
import { JournalLineEntity } from './entities/journal-line.entity';
import { CustomerEntity } from './entities/customer.entity';
import { SupplierEntity } from './entities/supplier.entity';
import { InvoiceEntity } from './entities/invoice.entity';
import { InvoiceItemEntity } from './entities/invoice-item.entity';
import { TreasuryAccountEntity } from './entities/treasury-account.entity';
import { TreasuryTransactionEntity } from './entities/treasury-transaction.entity';
import { SequenceEntity } from './entities/sequence.entity';
import { AuditLogEntity } from './entities/audit-log.entity';
import { BudgetEntity } from './entities/budget.entity';
import { InviteTokenEntity } from './entities/invite-token.entity';
import { BankStatementLineEntity } from './entities/bank-statement-line.entity';
import { BusinessPlanEntity } from './entities/business-plan.entity';
import { ImmobilisationEntity } from './entities/immobilisation.entity';
import { StockArticleEntity } from './entities/stock-article.entity';
import { StockMouvementEntity } from './entities/stock-mouvement.entity';
import { CommandeEntity } from './entities/commande.entity';
import { CommandeItemEntity } from './entities/commande-item.entity';
import { BonLivraisonEntity } from './entities/bon-livraison.entity';
import { BonLivraisonItemEntity } from './entities/bon-livraison-item.entity';
import { EmployeeEntity } from './entities/employee.entity';
import { BulletinPaieEntity } from './entities/bulletin-paie.entity';
import { DocumentEntity } from './entities/document.entity';
import { DocumentsModule } from './modules/documents/documents.module';

import { SequenceService } from './common/services/sequence.service';
import { AuditLogService } from './common/services/audit-log.service';
import { EmailService } from './common/services/email.service';
import { PdfService } from './common/services/pdf.service';

import { DashboardController } from './modules/dashboard/dashboard.controller';
import { DashboardService } from './modules/dashboard/dashboard.service';
import { AccountingController } from './modules/accounting/accounting.controller';
import { AccountingService } from './modules/accounting/accounting.service';
import { TreasuryController } from './modules/treasury/treasury.controller';
import { TreasuryService } from './modules/treasury/treasury.service';
import { ClientsController } from './modules/clients/clients.controller';
import { ClientsService } from './modules/clients/clients.service';
import { SuppliersController } from './modules/suppliers/suppliers.controller';
import { SuppliersService } from './modules/suppliers/suppliers.service';
import { InvoicingController } from './modules/invoicing/invoicing.controller';
import { InvoicingService } from './modules/invoicing/invoicing.service';
import { ReportsController } from './modules/reports/reports.controller';
import { ReportsService } from './modules/reports/reports.service';
import { AdminController } from './modules/admin/admin.controller';
import { AdminService } from './modules/admin/admin.service';
import { BudgetController } from './modules/budget/budget.controller';
import { BudgetService } from './modules/budget/budget.service';
import { AiController } from './modules/ai/ai.controller';
import { AiService } from './modules/ai/ai.service';
import { GeminiProvider } from './modules/ai/gemini-provider.service';
import { AI_PROVIDER } from './modules/ai/ai-provider.interface';
import { BusinessPlanController } from './modules/business-plan/business-plan.controller';
import { BusinessPlanService } from './modules/business-plan/business-plan.service';
import { AuditController } from './modules/audit/audit.controller';
import { ImmobilisationsController } from './modules/immobilisations/immobilisations.controller';
import { ImmobilisationsService } from './modules/immobilisations/immobilisations.service';
import { StocksController } from './modules/stocks/stocks.controller';
import { StocksService } from './modules/stocks/stocks.service';
import { CommandesController } from './modules/commandes/commandes.controller';
import { CommandesService } from './modules/commandes/commandes.service';
import { PaieController } from './modules/paie/paie.controller';
import { PaieService } from './modules/paie/paie.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 30 }]),
    TypeOrmModule.forRoot(dataSourceOptions),
    TypeOrmModule.forFeature([
      AccountEntity,
      CompanyEntity,
      UserEntity,
      UserCompanyEntity,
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
    ]),
    AuthModule,
    DocumentsModule,
  ],
  controllers: [
    DashboardController,
    AccountingController,
    TreasuryController,
    ClientsController,
    SuppliersController,
    InvoicingController,
    ReportsController,
    AdminController,
    BudgetController,
    AiController,
    BusinessPlanController,
    AuditController,
    ImmobilisationsController,
    StocksController,
    CommandesController,
    PaieController,
  ],
  providers: [
    SequenceService,
    AuditLogService,
    EmailService,
    PdfService,
    DashboardService,
    AccountingService,
    TreasuryService,
    ClientsService,
    SuppliersService,
    InvoicingService,
    ReportsService,
    AdminService,
    BudgetService,
    AiService,
    BusinessPlanService,
    ImmobilisationsService,
    StocksService,
    CommandesService,
    PaieService,
    { provide: AI_PROVIDER, useClass: GeminiProvider },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
