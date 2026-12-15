import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IncidentUrgency } from '../enums/incident.enums';
import {
  normalizeEnumLower,
  trimClearableString,
  trimString,
} from './dto-transforms.util';

export class UpdateIncidentDto {
  @ApiPropertyOptional({ example: '5° A' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsOptional()
  unit?: string;

  @ApiPropertyOptional({ example: 'Juan Pérez' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  reporterName?: string;

  @ApiPropertyOptional({ example: 'Filtración de agua en el baño principal' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  @IsOptional()
  reason?: string;

  @ApiPropertyOptional({ enum: IncidentUrgency, example: IncidentUrgency.ALTA })
  @Transform(normalizeEnumLower)
  @IsEnum(IncidentUrgency)
  @IsOptional()
  urgency?: IncidentUrgency;

  @ApiPropertyOptional({
    example: '+5491155551234',
    nullable: true,
    description: 'Enviar cadena vacía "" o null para limpiar el campo',
  })
  @Transform(trimClearableString)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(40)
  @IsOptional()
  reporterPhone?: string | null;

  @ApiPropertyOptional({
    example: 'juan@ejemplo.com',
    nullable: true,
    description: 'Enviar cadena vacía "" o null para limpiar el campo',
  })
  @Transform(trimClearableString)
  @ValidateIf((_o, value) => value !== '' && value !== null && value !== undefined)
  @IsEmail()
  @IsOptional()
  reporterEmail?: string | null;

  @ApiPropertyOptional({
    example: 'Plomería',
    nullable: true,
    description: 'Enviar cadena vacía "" o null para limpiar el campo',
  })
  @Transform(trimClearableString)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(80)
  @IsOptional()
  category?: string | null;

  @ApiPropertyOptional({
    example: 'Carlos Gómez (Mantenimiento)',
    nullable: true,
    description: 'Enviar cadena vacía "" o null para limpiar el campo',
  })
  @Transform(trimClearableString)
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(120)
  @IsOptional()
  assignedTo?: string | null;
}
