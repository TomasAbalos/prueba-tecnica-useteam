import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum } from 'class-validator';
import { IncidentStatus } from '../enums/incident.enums';
import { normalizeStatusSlug } from './dto-transforms.util';

export class UpdateIncidentStatusDto {
  @ApiProperty({
    enum: IncidentStatus,
    example: IncidentStatus.EN_CURSO,
    description: 'Nuevo estado de la incidencia (inicializado, en_curso o finalizado)',
  })
  @Transform(normalizeStatusSlug)
  @IsEnum(IncidentStatus)
  status: IncidentStatus;
}
