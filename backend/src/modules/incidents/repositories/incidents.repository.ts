import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { QueryIncidentsDto } from '../dto/query-incidents.dto';
import { IncidentStatus } from '../enums/incident.enums';
import { Counter, CounterDocument } from '../schemas/counter.schema';
import {
  Incident,
  IncidentDocument,
  ManagementNote,
} from '../schemas/incident.schema';
import { normalizeIncidentCode } from '../utils/incident-code.util';

export interface PaginatedIncidents {
  data: IncidentDocument[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const OBJECT_ID_HEX_REGEX = /^[a-fA-F0-9]{24}$/;

@Injectable()
export class IncidentsRepository {
  private static readonly INCIDENT_COUNTER_NAME = 'incident_code';

  constructor(
    @InjectModel(Incident.name)
    private readonly incidentModel: Model<IncidentDocument>,
    @InjectModel(Counter.name)
    private readonly counterModel: Model<CounterDocument>,
  ) {}

  async getNextSequence(): Promise<number> {
    const counter = await this.counterModel
      .findOneAndUpdate(
        { name: IncidentsRepository.INCIDENT_COUNTER_NAME },
        { $inc: { seq: 1 } },
        { new: true, upsert: true },
      )
      .exec();

    return counter.seq;
  }

  async create(payload: Partial<Incident>): Promise<IncidentDocument> {
    const created = new this.incidentModel(payload);
    return created.save();
  }

  async findAll(query: QueryIncidentsDto): Promise<PaginatedIncidents> {
    const filter: FilterQuery<IncidentDocument> = {};

    if (query.status) {
      filter.status = query.status;
    }

    if (query.urgency) {
      filter.urgency = query.urgency;
    }

    if (query.source) {
      filter.source = query.source;
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      const regex = new RegExp(escapeRegex(term), 'i');
      const normalizedCode = normalizeIncidentCode(term);

      const orConditions: FilterQuery<IncidentDocument>[] = [
        { code: regex },
        { unit: regex },
        { reporterName: regex },
        { reason: regex },
        { assignedTo: regex },
      ];

      if (normalizedCode) {
        orConditions.push({ code: normalizedCode });
      }

      filter.$or = orConditions;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 100;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.incidentModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.incidentModel.countDocuments(filter).exec(),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findByIdentifier(identifier: string): Promise<IncidentDocument | null> {
    const trimmed = identifier.trim();
    if (!trimmed) {
      return null;
    }

    const normalizedCode = normalizeIncidentCode(trimmed);

    if (normalizedCode) {
      const byCode = await this.incidentModel
        .findOne({ code: normalizedCode })
        .exec();
      if (byCode) {
        return byCode;
      }
    }

    if (OBJECT_ID_HEX_REGEX.test(trimmed)) {
      return this.incidentModel.findById(trimmed).exec();
    }

    return null;
  }

  async updateFields(
    id: Types.ObjectId,
    fields: Partial<Incident>,
    unsetFields: string[] = [],
  ): Promise<IncidentDocument | null> {
    const updateOps: Record<string, unknown> = {};

    if (Object.keys(fields).length > 0) {
      updateOps.$set = fields;
    }

    if (unsetFields.length > 0) {
      updateOps.$unset = Object.fromEntries(
        unsetFields.map((field) => [field, 1]),
      );
    }

    if (Object.keys(updateOps).length === 0) {
      return this.incidentModel.findById(id).exec();
    }

    return this.incidentModel
      .findByIdAndUpdate(id, updateOps, { new: true, runValidators: true })
      .exec();
  }

  async updateStatus(
    id: Types.ObjectId,
    status: IncidentStatus,
  ): Promise<IncidentDocument | null> {
    return this.incidentModel
      .findByIdAndUpdate(
        id,
        { $set: { status } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  async addNote(
    id: Types.ObjectId,
    note: ManagementNote,
  ): Promise<IncidentDocument | null> {
    return this.incidentModel
      .findByIdAndUpdate(
        id,
        { $push: { notes: note } },
        { new: true, runValidators: true },
      )
      .exec();
  }
}
