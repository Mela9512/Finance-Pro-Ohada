import { IsArray, IsOptional, IsString, MinLength, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class SetPosteKeyDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(4, { message: 'La clé de sécurité doit contenir au moins 4 caractères.' })
  @MaxLength(64, { message: 'La clé de sécurité ne peut pas dépasser 64 caractères.' })
  securityKey: string;
}

export class VerifyPosteKeyDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Veuillez saisir la clé de sécurité du poste.' })
  @MaxLength(64)
  securityKey: string;
}

export class UpdatePosteHolderDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Le nom du titulaire ne peut pas être vide.' })
  @MaxLength(100, { message: 'Le nom du titulaire ne peut pas dépasser 100 caractères.' })
  holderName: string;
}

export class UpdatePosteDailyStateDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  date: string;

  @IsArray()
  @IsString({ each: true })
  dismissedIds: string[];

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || null : value))
  @IsString()
  @MaxLength(20)
  closedAt?: string | null;
}
