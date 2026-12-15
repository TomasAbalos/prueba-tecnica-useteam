import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CreateIncidentDto } from '../dto/create-incident.dto';
import { CreateNoteDto } from '../dto/create-note.dto';
import { QueryIncidentsDto } from '../dto/query-incidents.dto';
import { UpdateIncidentStatusDto } from '../dto/update-incident-status.dto';
import { UpdateIncidentDto } from '../dto/update-incident.dto';
import { IncidentSource, IncidentStatus } from '../enums/incident.enums';
import {
  INCIDENT_EVENTS,
  IncidentCreatedEvent,
  IncidentNoteAddedEvent,
  IncidentStatusChangedEvent,
  IncidentUpdatedEvent,
} from '../events/incident.events';
import {
  IncidentsRepository,
  PaginatedIncidents,
} from '../repositories/incidents.repository';
import { IncidentDocument, ManagementNote } from '../schemas/incident.schema';
import { formatIncidentCode } from '../utils/incident-code.util';

@Injectable()
export class IncidentsService {
  constructor(
    private readonly incidentsRepository: IncidentsRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateIncidentDto): Promise<IncidentDocument> {
    const sequence = await this.incidentsRepository.getNextSequence();
    const code = formatIncidentCode(sequence);

    const created = await this.incidentsRepository.create({
      unit: dto.unit.trim(),
      reporterName: dto.reporterName.trim(),
      reason: dto.reason.trim(),
      urgency: dto.urgency,
      code,
      status: IncidentStatus.INICIALIZADO,
      source: dto.source ?? IncidentSource.WEB,
      reporterPhone: dto.reporterPhone?.trim() || undefined,
      reporterEmail: dto.reporterEmail?.trim() || undefined,
      category: dto.category?.trim() || undefined,
      assignedTo: dto.assignedTo?.trim() || undefined,
      notes: [],
    });

    this.eventEmitter.emit(
      INCIDENT_EVENTS.CREATED,
      new IncidentCreatedEvent(created),
    );

    return created;
  }

  async findAll(query: QueryIncidentsDto): Promise<PaginatedIncidents> {
    return this.incidentsRepository.findAll(query);
  }

  async findOne(identifier: string): Promise<IncidentDocument> {
    const incident =
      await this.incidentsRepository.findByIdentifier(identifier);

    if (!incident) {
      throw new NotFoundException(
        `No se encontró la incidencia "${identifier}"`,
      );
    }

    return incident;
  }

  private static readonly CLEARABLE_OPTIONAL_FIELDS = new Set<string>([
    'assignedTo',
    'category',
    'reporterPhone',
    'reporterEmail',
  ]);

  async update(
    identifier: string,
    dto: UpdateIncidentDto,
  ): Promise<IncidentDocument> {
    const existing = await this.findOne(identifier);

    const setFields: Record<string, unknown> = {};
    const unsetFields: string[] = [];

    for (const [key, rawValue] of Object.entries(dto)) {
      if (rawValue === undefined) {
        continue;
      }

      if (IncidentsService.CLEARABLE_OPTIONAL_FIELDS.has(key)) {
        const trimmed =
          typeof rawValue === 'string' ? rawValue.trim() : rawValue;
        if (trimmed === null || trimmed === '') {
          unsetFields.push(key);
        } else {
          setFields[key] = trimmed;
        }
      } else {
        setFields[key] =
          typeof rawValue === 'string' ? rawValue.trim() : rawValue;
      }
    }

    if (Object.keys(setFields).length === 0 && unsetFields.length === 0) {
      return existing;
    }

    const updated = await this.incidentsRepository.updateFields(
      existing._id,
      setFields,
      unsetFields,
    );

    if (!updated) {
      throw new NotFoundException(
        `No se encontró la incidencia "${identifier}"`,
      );
    }

    this.eventEmitter.emit(
      INCIDENT_EVENTS.UPDATED,
      new IncidentUpdatedEvent(updated),
    );

    return updated;
  }

  async updateStatus(
    identifier: string,
    dto: UpdateIncidentStatusDto,
  ): Promise<IncidentDocument> {
    const existing = await this.findOne(identifier);
    const previousStatus = existing.status;

    if (previousStatus === dto.status) {
      return existing;
    }

    const updated = await this.incidentsRepository.updateStatus(
      existing._id,
      dto.status,
    );

    if (!updated) {
      throw new NotFoundException(
        `No se encontró la incidencia "${identifier}"`,
      );
    }

    this.eventEmitter.emit(
      INCIDENT_EVENTS.STATUS_CHANGED,
      new IncidentStatusChangedEvent(updated, previousStatus, dto.status),
    );

    return updated;
  }

  async addNote(
    identifier: string,
    dto: CreateNoteDto,
  ): Promise<IncidentDocument> {
    const existing = await this.findOne(identifier);

    const note: ManagementNote = {
      author: dto.author.trim(),
      content: dto.content.trim(),
      nextSteps: dto.nextSteps?.trim() || undefined,
      createdAt: new Date(),
    };

    const updated = await this.incidentsRepository.addNote(existing._id, note);

    if (!updated) {
      throw new NotFoundException(
        `No se encontró la incidencia "${identifier}"`,
      );
    }

    const savedNote = updated.notes[updated.notes.length - 1] ?? note;

    this.eventEmitter.emit(
      INCIDENT_EVENTS.NOTE_ADDED,
      new IncidentNoteAddedEvent(updated, savedNote),
    );

    return updated;
  }
}
