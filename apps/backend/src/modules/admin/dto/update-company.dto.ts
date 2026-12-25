import { IsOptional, IsString, IsBoolean, IsNumber, IsArray, ValidateNested, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

class CompanyBrandingDto {
  @IsOptional()
  @IsString()
  primaryColor?: string;

  @IsOptional()
  @IsString()
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  accentColor?: string;

  @IsOptional()
  @IsString()
  slogan?: string;

  @IsOptional()
  @IsString()
  fontStyle?: 'MODERNE' | 'CLASSIQUE' | 'TECHNIQUE';

  @IsOptional()
  @IsString()
  headerLayout?: 'GAUCHE' | 'CENTRE' | 'BANDEAU';

  @IsOptional()
  @IsString()
  documentPrefix?: string;

  @IsOptional()
  @IsString()
  footerMentions?: string;

  @IsOptional()
  @IsString()
  invoicePaymentTerms?: string;

  @IsOptional()
  @IsBoolean()
  showLogoOnDocuments?: boolean;

  @IsOptional()
  @IsBoolean()
  showStampOnDocuments?: boolean;

  @IsOptional()
  @IsString()
  stampImage?: string;

  @IsOptional()
  @IsString()
  signatureImage?: string;

  @IsOptional()
  @IsString()
  signatoryName?: string;

  @IsOptional()
  @IsString()
  signatoryTitle?: string;
}

class PayrollTaxBracketDto {
  @IsNumber()
  min: number;

  @IsOptional()
  @IsNumber()
  max?: number | null;

  @IsNumber()
  rate: number;
}

class PayrollContributionDto {
  @IsString()
  label: string;

  @IsNumber()
  rate: number;

  @IsOptional()
  @IsNumber()
  ceiling?: number;
}

export class UpdateCompanyDto {
  // ─── Informations générales ────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  logo?: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CompanyBrandingDto)
  branding?: CompanyBrandingDto;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  country?: string;

  // ─── Identification légale ─────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  legalName?: string;

  @IsOptional()
  @IsString()
  legalForm?: string;

  @IsOptional()
  @IsString()
  rccm?: string;

  @IsOptional()
  @IsString()
  nif?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  capital?: number;

  @IsOptional()
  @IsString()
  sector?: string;

  @IsOptional()
  @IsString()
  incorporationDate?: string;

  // ─── Coordonnées ──────────────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  website?: string;

  // ─── Paramètres comptables ────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  fiscalYearStart?: string;

  @IsOptional()
  @IsString()
  fiscalYearEnd?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  fiscalYear?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  accountLength?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  decimals?: number;

  // ─── Fiscalité ────────────────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  taxRegime?: string;

  @IsOptional()
  @IsString()
  taxCenter?: string;

  @IsOptional()
  @IsString()
  taxNumber?: string;

  @IsOptional()
  @IsBoolean()
  vatEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  vatRate?: number;

  @IsOptional()
  @IsBoolean()
  withholdingTax?: boolean;

  @IsOptional()
  @IsBoolean()
  corporateTax?: boolean;

  // ─── Banque & Trésorerie ──────────────────────────────────────────────────
  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @IsString()
  bankAccount?: string;

  @IsOptional()
  @IsString()
  bankCode?: string;

  @IsOptional()
  @IsString()
  cashName?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  paymentMethods?: string[];

  @IsOptional()
  @IsString()
  bankCurrency?: string;

  // ─── Organisation ─────────────────────────────────────────────────────────
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  departments?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  directions?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  branches?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  costCenters?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  profitCenters?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  projects?: string[];

  // ─── Modules ──────────────────────────────────────────────────────────────
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  enabledModules?: string[];

  // ─── Paramètres de paie ───────────────────────────────────────────────────
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  payrollSmig?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PayrollTaxBracketDto)
  payrollTaxBrackets?: PayrollTaxBracketDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PayrollContributionDto)
  payrollEmployeeContributions?: PayrollContributionDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PayrollContributionDto)
  payrollEmployerContributions?: PayrollContributionDto[];
}
