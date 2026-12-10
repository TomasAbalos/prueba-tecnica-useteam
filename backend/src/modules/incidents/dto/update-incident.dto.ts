import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IncidentUrgency } from '../enums/incident.enums';

const normalizeLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class UpdateIncidentDto {
  @ApiPropertyOptional({ example: '5° A' })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  unit?: string;

  @ApiPropertyOptional({ example: 'Juan Pérez' })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  reporterName?: string;

  @ApiPropertyOptional({ example: 'Filtración de agua en el baño principal' })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  reason?: string;

  @ApiPropertyOptional({ enum: IncidentUrgency, example: IncidentUrgency.ALTA })
  @Transform(normalizeLower)
  @IsEnum(IncidentUrgency)
  @IsOptional()
  urgency?: IncidentUrgency;

  @ApiPropertyOptional({ example: '+5491155551234' })
  @IsString()
  @MaxLength(40)
  @IsOptional()
  reporterPhone?: string;

  @ApiPropertyOptional({ example: 'juan@ejemplo.com' })
  @IsEmail()
  @IsOptional()
  reporterEmail?: string;

  @ApiPropertyOptional({ example: 'Plomería' })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({ example: 'Carlos Gómez (Mantenimiento)' })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  assignedTo?: string;
}
