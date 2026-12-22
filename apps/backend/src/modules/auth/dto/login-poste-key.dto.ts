import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginPosteKeyDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(4, { message: 'Veuillez saisir une clé de sécurité valide (au moins 4 caractères).' })
  @MaxLength(64)
  securityKey: string;

  @IsOptional()
  @IsString()
  posteId?: string;
}
