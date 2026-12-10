import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  IncidentSource,
  IncidentStatus,
  IncidentUrgency,
} from '../enums/incident.enums';

@Schema({ _id: true })
export class ManagementNote {
  _id?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  author: string;

  @Prop({ required: true, trim: true })
  content: string;

  @Prop({ trim: true })
  nextSteps?: string;

  @Prop({ type: Date, default: () => new Date() })
  createdAt: Date;
}

export const ManagementNoteSchema =
  SchemaFactory.createForClass(ManagementNote);

export type IncidentDocument = HydratedDocument<Incident>;

@Schema({
  collection: 'incidents',
  timestamps: true,
  versionKey: false,
})
export class Incident {
  @Prop({ required: true, unique: true, index: true })
  code: string;

  @Prop({ required: true, trim: true })
  unit: string;

  @Prop({ required: true, trim: true })
  reporterName: string;

  @Prop({ trim: true })
  reporterPhone?: string;

  @Prop({ trim: true })
  reporterEmail?: string;

  @Prop({ required: true, trim: true })
  reason: string;

  @Prop({
    type: String,
    enum: IncidentUrgency,
    default: IncidentUrgency.MEDIA,
    index: true,
  })
  urgency: IncidentUrgency;

  @Prop({
    type: String,
    enum: IncidentStatus,
    default: IncidentStatus.INICIALIZADO,
    index: true,
  })
  status: IncidentStatus;

  @Prop({
    type: String,
    enum: IncidentSource,
    default: IncidentSource.WEB,
  })
  source: IncidentSource;

  @Prop({ trim: true })
  assignedTo?: string;

  @Prop({ trim: true })
  category?: string;

  @Prop({ type: [ManagementNoteSchema], default: [] })
  notes: ManagementNote[];

  createdAt?: Date;
  updatedAt?: Date;
}

export const IncidentSchema = SchemaFactory.createForClass(Incident);

// Índices compuestos pensados para escalar listados, filtros del tablero e historial por unidad
IncidentSchema.index({ status: 1, createdAt: -1 });
IncidentSchema.index({ urgency: 1, status: 1 });
IncidentSchema.index({ unit: 1, createdAt: -1 });
