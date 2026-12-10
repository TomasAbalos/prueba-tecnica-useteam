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

const normalizeLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class UpdateIncidentDto {
  @ApiPropertyOptional({ example: '5° A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsOptional()
  unit?: string;

  @ApiPropertyOptional({ example: 'Juan Pérez' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  reporterName?: string;

  @ApiPropertyOptional({ example: 'Filtración de agua en el baño principal' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  @IsOptional()
  reason?: string;

  @ApiPropertyOptional({ enum: IncidentUrgency, example: IncidentUrgency.ALTA })
  @Transform(normalizeLower)
  @IsEnum(IncidentUrgency)
  @IsOptional()
  urgency?: IncidentUrgency;

  @ApiPropertyOptional({
    example: '+5491155551234',
    nullable: true,
    description: 'Enviar cadena vacía "" o null para limpiar el campo',
  })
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
  @ValidateIf((_o, value) => value !== '' && value !== null && value !== undefined)
  @IsEmail()
  @IsOptional()
  reporterEmail?: string | null;

  @ApiPropertyOptional({
    example: 'Plomería',
    nullable: true,
    description: 'Enviar cadena vacía "" o null para limpiar el campo',
  })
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
  @ValidateIf((_o, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(120)
  @IsOptional()
  assignedTo?: string | null;
}
