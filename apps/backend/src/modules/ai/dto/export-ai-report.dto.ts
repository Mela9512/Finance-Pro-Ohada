import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ExportAiReportDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subtitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  periodLabel?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100000)
  contentMarkdown: string;
}

