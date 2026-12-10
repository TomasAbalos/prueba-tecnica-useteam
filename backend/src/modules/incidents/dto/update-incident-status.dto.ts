import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum } from 'class-validator';
import { IncidentStatus } from '../enums/incident.enums';

export class UpdateIncidentStatusDto {
  @ApiProperty({
    enum: IncidentStatus,
    example: IncidentStatus.EN_CURSO,
    description: 'Nuevo estado de la incidencia (inicializado, en_curso o finalizado)',
  })
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toLowerCase().replace(/\s+/g, '_')
      : value,
  )
  @IsEnum(IncidentStatus)
  status: IncidentStatus;
}
