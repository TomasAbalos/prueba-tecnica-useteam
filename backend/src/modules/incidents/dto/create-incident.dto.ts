import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IncidentSource, IncidentUrgency } from '../enums/incident.enums';
import {
  normalizeEnumLower,
  trimOptionalString,
  trimString,
} from './dto-transforms.util';

export class CreateIncidentDto {
  @ApiProperty({ example: '5° A', description: 'Unidad o departamento afectado' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  unit: string;

  @ApiProperty({ example: 'Juan Pérez', description: 'Nombre del vecino que reporta' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  reporterName: string;

  @ApiProperty({
    example: 'Filtración de agua en el baño',
    description: 'Descripción del problema reportado',
  })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;

  @ApiProperty({
    enum: IncidentUrgency,
    example: IncidentUrgency.ALTA,
    description: 'Nivel de urgencia (baja, media o alta)',
  })
  @Transform(normalizeEnumLower)
  @IsEnum(IncidentUrgency)
  urgency: IncidentUrgency;

  @ApiPropertyOptional({
    enum: IncidentSource,
    default: IncidentSource.WEB,
    description: 'Origen del alta de la incidencia (web o ana)',
  })
  @Transform(normalizeEnumLower)
  @IsEnum(IncidentSource)
  @IsOptional()
  source?: IncidentSource;

  @ApiPropertyOptional({
    example: '+5491155551234',
    description: 'Teléfono de contacto (preparado para futuras notificaciones por WhatsApp/SMS)',
  })
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(40)
  @IsOptional()
  reporterPhone?: string;

  @ApiPropertyOptional({
    example: 'juan@ejemplo.com',
    description: 'Correo de contacto del vecino',
  })
  @Transform(trimOptionalString)
  @IsEmail()
  @IsOptional()
  reporterEmail?: string;

  @ApiPropertyOptional({
    example: 'Plomería',
    description: 'Categoría opcional de la incidencia',
  })
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(80)
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({
    example: 'Carlos Gómez (Mantenimiento)',
    description: 'Responsable asignado',
  })
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  @IsOptional()
  assignedTo?: string;
}
