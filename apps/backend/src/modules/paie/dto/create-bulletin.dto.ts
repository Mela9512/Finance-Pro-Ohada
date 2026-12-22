import { IsArray, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateBulletinDto {
  @IsString()
  employeeId: string;

  @IsInt()
  @Min(2020)
  periodYear: number;

  @IsInt()
  @Min(1)
  @Max(12)
  periodMonth: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  primesImposables?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  primesNonImposables?: number;

  // ─── Rubriques détaillées du bulletin de paie (Gains) ─────────────────────
  @IsOptional()
  @IsNumber()
  @Min(0)
  nombreJours?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  heuresTravaillees?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  heuresSup?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  avantagesEnNature?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  primeAnciennete?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  primeAncienneteTaux?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  heuresSupplementairesForfait?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  indemniteRepresentation?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  indemniteTransport?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  indemniteLogement?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  primeRisque?: number;

  // ─── Retenues fiscales / parafiscales complémentaires ─────────────────────
  @IsOptional()
  @IsNumber()
  @Min(0)
  taxeDeveloppementLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  redevanceAudioVisuelle?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cacIrpp?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  creditFoncierSalarial?: number;

  // ─── Retenues sur Net (1010, 1014, 1015) ──────────────────────────────────
  @IsOptional()
  @IsNumber()
  @Min(0)
  avanceSalaire?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  indemniteCompensatricePreavis?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  acompteSalaire?: number;

  // ─── Paiement, congés & commentaires ──────────────────────────────────────
  @IsOptional()
  @IsString()
  datePaiement?: string;

  @IsOptional()
  @IsString()
  modePaiement?: string;

  @IsOptional()
  @IsString()
  commentaire?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  congesAcquis?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  congesReste?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  congesPris?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  reposCompAcquis?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  reposCompReste?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  reposCompPris?: number;

  @IsOptional()
  @IsArray()
  datesConges?: Array<{ du?: string; au?: string }>;
}
