import { IsDateString, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CreateEmployeeDto {
  @IsOptional()
  @IsString()
  matricule?: string;

  @IsOptional()
  @IsString()
  civilite?: string;

  @IsString()
  @MinLength(1)
  nom: string;

  @IsString()
  @MinLength(1)
  poste: string;

  @IsDateString()
  dateEmbauche: string;

  @IsNumber()
  @Min(0)
  salaireBase: number;

  @IsOptional()
  @IsString()
  numeroCNSS?: string;

  @IsOptional()
  @IsDateString()
  dateNaissance?: string;

  @IsOptional()
  @IsString()
  typeContrat?: string;

  @IsOptional()
  @IsDateString()
  dateFinContrat?: string;

  @IsOptional()
  @IsString()
  horaireUnite?: string;

  @IsOptional()
  @IsString()
  niveau?: string;

  @IsOptional()
  @IsString()
  coefficient?: string;

  @IsOptional()
  @IsString()
  indice?: string;

  @IsOptional()
  @IsString()
  categorie?: string;

  @IsOptional()
  @IsString()
  departement?: string;

  @IsOptional()
  @IsString()
  qualification?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  horaire?: number;

  @IsOptional()
  @IsString()
  conventionCollective?: string;

  @IsOptional()
  @IsString()
  modePaiement?: string;

  @IsOptional()
  @IsString()
  adresse?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  congesAcquis?: number;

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
  reposCompPris?: number;
}
