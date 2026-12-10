import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateNoteDto {
  @ApiProperty({
    example: 'Administración - María',
    description: 'Quién tomó la incidencia o registró la nota',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  author: string;

  @ApiProperty({
    example: 'Se contactó al plomero de guardia. Confirmó visita para hoy a las 16:00.',
    description: 'Detalle de qué se hizo o novedad de gestión',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1500)
  content: string;

  @ApiPropertyOptional({
    example: 'Verificar reparación mañana y cerrar incidencia con el vecino.',
    description: 'Próximos pasos planificados',
  })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  nextSteps?: string;
}
