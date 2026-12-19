import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export type ReportPeriodType =
  | 'JOURNALIER'
  | 'HEBDOMADAIRE'
  | 'MENSUEL'
  | 'TRIMESTRIEL'
  | 'SEMESTRIEL'
  | 'ANNUEL';

export class PeriodicReportDto {
  @IsIn(['JOURNALIER', 'HEBDOMADAIRE', 'MENSUEL', 'TRIMESTRIEL', 'SEMESTRIEL', 'ANNUEL'])
  periodType: ReportPeriodType;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  referenceDate?: string; // Format YYYY-MM-DD (défaut : aujourd'hui)

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  focus?: string; // Consigne ou axe spécifique demandé par l'utilisateur
}

