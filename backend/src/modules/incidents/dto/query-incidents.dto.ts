import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  IncidentSource,
  IncidentStatus,
  IncidentUrgency,
} from '../enums/incident.enums';
import {
  normalizeEnumLower,
  normalizeStatusSlug,
  trimOptionalString,
} from './dto-transforms.util';

export class QueryIncidentsDto {
  @ApiPropertyOptional({ enum: IncidentStatus })
  @Transform(normalizeStatusSlug)
  @IsEnum(IncidentStatus)
  @IsOptional()
  status?: IncidentStatus;

  @ApiPropertyOptional({ enum: IncidentUrgency })
  @Transform(normalizeEnumLower)
  @IsEnum(IncidentUrgency)
  @IsOptional()
  urgency?: IncidentUrgency;

  @ApiPropertyOptional({ enum: IncidentSource })
  @Transform(normalizeEnumLower)
  @IsEnum(IncidentSource)
  @IsOptional()
  source?: IncidentSource;

  @ApiPropertyOptional({
    description: 'Búsqueda por código, unidad, vecino, motivo o responsable',
    example: '5° A',
  })
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(100)
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  page: number = 1;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 200 })
  @IsInt()
  @Min(1)
  @Max(200)
  @IsOptional()
  limit: number = 100;
}
