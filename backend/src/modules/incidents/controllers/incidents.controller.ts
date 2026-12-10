import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateIncidentDto } from '../dto/create-incident.dto';
import { CreateNoteDto } from '../dto/create-note.dto';
import { QueryIncidentsDto } from '../dto/query-incidents.dto';
import { UpdateIncidentStatusDto } from '../dto/update-incident-status.dto';
import { UpdateIncidentDto } from '../dto/update-incident.dto';
import { IncidentsService } from '../services/incidents.service';

@ApiTags('Incidencias')
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Crear una nueva incidencia en estado Inicializado',
  })
  @ApiResponse({ status: 201, description: 'Incidencia creada exitosamente' })
  @ApiResponse({ status: 400, description: 'Datos inválidos' })
  create(@Body() dto: CreateIncidentDto) {
    return this.incidentsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar incidencias con filtros y paginación opcionales',
  })
  @ApiResponse({ status: 200, description: 'Listado paginado de incidencias' })
  findAll(@Query() query: QueryIncidentsDto) {
    return this.incidentsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Consultar el detalle de una incidencia por código (ej. INC-0042 o 42) o _id',
  })
  @ApiParam({ name: 'id', example: 'INC-0001' })
  @ApiResponse({ status: 200, description: 'Detalle de la incidencia' })
  @ApiResponse({ status: 404, description: 'Incidencia no encontrada' })
  findOne(@Param('id') id: string) {
    return this.incidentsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar datos extra de una incidencia' })
  @ApiParam({ name: 'id', example: 'INC-0001' })
  @ApiResponse({ status: 200, description: 'Incidencia actualizada' })
  @ApiResponse({ status: 404, description: 'Incidencia no encontrada' })
  update(@Param('id') id: string, @Body() dto: UpdateIncidentDto) {
    return this.incidentsService.update(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary:
      'Cambiar el estado de una incidencia (inicializado, en_curso o finalizado)',
  })
  @ApiParam({ name: 'id', example: 'INC-0001' })
  @ApiResponse({ status: 200, description: 'Estado actualizado' })
  @ApiResponse({ status: 404, description: 'Incidencia no encontrada' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateIncidentStatusDto,
  ) {
    return this.incidentsService.updateStatus(id, dto);
  }

  @Post(':id/notes')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Agregar una nota de gestión a una incidencia' })
  @ApiParam({ name: 'id', example: 'INC-0001' })
  @ApiResponse({ status: 201, description: 'Nota agregada exitosamente' })
  @ApiResponse({ status: 404, description: 'Incidencia no encontrada' })
  addNote(@Param('id') id: string, @Body() dto: CreateNoteDto) {
    return this.incidentsService.addNote(id, dto);
  }
}
