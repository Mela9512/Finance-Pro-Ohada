import { IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

export class SuggestEntryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  wording: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;
}
