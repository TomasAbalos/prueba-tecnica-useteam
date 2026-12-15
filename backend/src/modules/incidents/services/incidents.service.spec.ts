import { NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import {
  IncidentSource,
  IncidentStatus,
  IncidentUrgency,
} from '../enums/incident.enums';
import {
  INCIDENT_EVENTS,
  IncidentCreatedEvent,
  IncidentNoteAddedEvent,
  IncidentStatusChangedEvent,
  IncidentUpdatedEvent,
} from '../events/incident.events';
import { IncidentsRepository } from '../repositories/incidents.repository';
import { IncidentDocument } from '../schemas/incident.schema';
import { IncidentsService } from './incidents.service';

describe('IncidentsService', () => {
  let service: IncidentsService;
  let repository: jest.Mocked<IncidentsRepository>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  const baseIncident = {
    _id: new Types.ObjectId('507f1f77bcf86cd799439011'),
    code: 'INC-0001',
    unit: '5° A',
    reporterName: 'Juan Pérez',
    reason: 'Filtración de agua en el baño',
    urgency: IncidentUrgency.ALTA,
    status: IncidentStatus.INICIALIZADO,
    source: IncidentSource.WEB,
    notes: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as IncidentDocument;

  beforeEach(async () => {
    const repositoryMock: Partial<jest.Mocked<IncidentsRepository>> = {
      getNextSequence: jest.fn(),
      create: jest.fn(),
      findAll: jest.fn(),
      findByIdentifier: jest.fn(),
      updateFields: jest.fn(),
      updateStatus: jest.fn(),
      addNote: jest.fn(),
    };

    const eventEmitterMock: Partial<jest.Mocked<EventEmitter2>> = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IncidentsService,
        { provide: IncidentsRepository, useValue: repositoryMock },
        { provide: EventEmitter2, useValue: eventEmitterMock },
      ],
    }).compile();

    service = module.get<IncidentsService>(IncidentsService);
    repository = module.get(IncidentsRepository);
    eventEmitter = module.get(EventEmitter2);
  });

  describe('create', () => {
    it('should generate sequential INC code, persist incident, and emit created event', async () => {
      repository.getNextSequence.mockResolvedValue(42);
      const created = { ...baseIncident, code: 'INC-0042', source: IncidentSource.ANA } as IncidentDocument;
      repository.create.mockResolvedValue(created);

      const result = await service.create({
        unit: '5° A',
        reporterName: 'Juan Pérez',
        reason: 'Filtración de agua en el baño',
        urgency: IncidentUrgency.ALTA,
        source: IncidentSource.ANA,
      });

      expect(result.code).toBe('INC-0042');
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'INC-0042',
          status: IncidentStatus.INICIALIZADO,
          source: IncidentSource.ANA,
          notes: [],
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        INCIDENT_EVENTS.CREATED,
        expect.any(IncidentCreatedEvent),
      );
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException when incident does not exist', async () => {
      repository.findByIdentifier.mockResolvedValue(null);

      await expect(service.findOne('INC-9999')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update defined fields and emit updated event', async () => {
      const updated = { ...baseIncident, assignedTo: 'Carlos' } as IncidentDocument;
      repository.findByIdentifier.mockResolvedValue(baseIncident);
      repository.updateFields.mockResolvedValue(updated);

      const result = await service.update('INC-0001', {
        assignedTo: 'Carlos',
        reporterPhone: undefined,
      });

      expect(result.assignedTo).toBe('Carlos');
      expect(repository.updateFields).toHaveBeenCalledWith(
        baseIncident._id,
        { assignedTo: 'Carlos' },
        [],
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        INCIDENT_EVENTS.UPDATED,
        expect.any(IncidentUpdatedEvent),
      );
    });

    it('should unset clearable optional fields when sent as empty string or null', async () => {
      const updated = { ...baseIncident } as IncidentDocument;
      repository.findByIdentifier.mockResolvedValue(baseIncident);
      repository.updateFields.mockResolvedValue(updated);

      await service.update('INC-0001', {
        category: '',
        reporterEmail: '   ',
        reporterPhone: null,
        assignedTo: '  Pedro  ',
      });

      expect(repository.updateFields).toHaveBeenCalledWith(
        baseIncident._id,
        { assignedTo: 'Pedro' },
        ['category', 'reporterEmail', 'reporterPhone'],
      );
    });

    it('should skip database update and event emission when no fields are provided', async () => {
      repository.findByIdentifier.mockResolvedValue(baseIncident);

      const result = await service.update('INC-0001', {});

      expect(result).toBe(baseIncident);
      expect(repository.updateFields).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    it('should update status and emit status_changed event with previous and new status', async () => {
      const updated = {
        ...baseIncident,
        status: IncidentStatus.EN_CURSO,
      } as IncidentDocument;
      repository.findByIdentifier.mockResolvedValue(baseIncident);
      repository.updateStatus.mockResolvedValue(updated);

      const result = await service.updateStatus('INC-0001', {
        status: IncidentStatus.EN_CURSO,
      });

      expect(result.status).toBe(IncidentStatus.EN_CURSO);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        INCIDENT_EVENTS.STATUS_CHANGED,
        expect.objectContaining({
          previousStatus: IncidentStatus.INICIALIZADO,
          newStatus: IncidentStatus.EN_CURSO,
        }),
      );
      expect(eventEmitter.emit.mock.calls[0][1]).toBeInstanceOf(
        IncidentStatusChangedEvent,
      );
    });

    it('should not emit event or hit database if status is unchanged', async () => {
      repository.findByIdentifier.mockResolvedValue(baseIncident);

      const result = await service.updateStatus('INC-0001', {
        status: IncidentStatus.INICIALIZADO,
      });

      expect(result).toBe(baseIncident);
      expect(repository.updateStatus).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('addNote', () => {
    it('should append trimmed note and emit note_added event', async () => {
      const savedNote = {
        author: 'María',
        content: 'Se llamó al plomero',
        nextSteps: 'Confirmar visita',
        createdAt: new Date(),
      };
      const updated = {
        ...baseIncident,
        notes: [savedNote],
      } as IncidentDocument;

      repository.findByIdentifier.mockResolvedValue(baseIncident);
      repository.addNote.mockResolvedValue(updated);

      const result = await service.addNote('INC-0001', {
        author: '  María  ',
        content: '  Se llamó al plomero  ',
        nextSteps: '  Confirmar visita ',
      });

      expect(result.notes).toHaveLength(1);
      expect(repository.addNote).toHaveBeenCalledWith(
        baseIncident._id,
        expect.objectContaining({
          author: 'María',
          content: 'Se llamó al plomero',
          nextSteps: 'Confirmar visita',
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        INCIDENT_EVENTS.NOTE_ADDED,
        expect.any(IncidentNoteAddedEvent),
      );
    });
  });
});
