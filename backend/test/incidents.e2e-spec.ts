import { INestApplication, ValidationPipe } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MongooseModule } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import * as request from 'supertest';
import { GlobalExceptionFilter } from '../src/common/filters/http-exception.filter';
import { EventsModule } from '../src/modules/events/events.module';
import { HealthModule } from '../src/modules/health/health.module';
import { IncidentsModule } from '../src/modules/incidents/incidents.module';

describe('Incidents API (e2e)', () => {
  let app: INestApplication;
  let mongoServer: MongoMemoryServer;

  jest.setTimeout(120_000);

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        EventEmitterModule.forRoot(),
        MongooseModule.forRoot(uri),
        HealthModule,
        EventsModule,
        IncidentsModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());

    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('GET /api/v1/health should return service status ok and database up', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('up');
  });

  it('POST /api/v1/incidents should create INC-0001 and reject invalid or whitespace-only payloads', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .send({
        unit: '  5° A  ',
        reporterName: '  Juan Pérez  ',
        reason: 'Filtración de agua en el baño',
        urgency: 'alta',
        reporterEmail: '',
      })
      .expect(201);

    expect(created.body.code).toBe('INC-0001');
    expect(created.body.unit).toBe('5° A');
    expect(created.body.reporterName).toBe('Juan Pérez');
    expect(created.body.status).toBe('inicializado');
    expect(created.body.source).toBe('web');
    expect(created.body.reporterEmail).toBeUndefined();

    await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .send({
        unit: '   ',
        reporterName: 'Juan Pérez',
        reason: 'Solo espacios en unidad',
        urgency: 'alta',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .send({
        unit: '5° A',
        reporterName: 'Juan Pérez',
        reason: 'Sin urgencia válida',
        urgency: 'extrema',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .send({
        unit: '5° A',
        reporterName: 'Juan Pérez',
        reason: 'Con campo no permitido',
        urgency: 'baja',
        extraField: 'hack',
      })
      .expect(400);
  });

  it('POST /api/v1/incidents should create INC-0002 from Ana with normalized urgency', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/incidents')
      .send({
        unit: '2° B',
        reporterName: 'Laura Gómez',
        reason: 'Luz quemada en el palier',
        urgency: 'Media',
        source: 'Ana',
      })
      .expect(201);

    expect(created.body.code).toBe('INC-0002');
    expect(created.body.urgency).toBe('media');
    expect(created.body.source).toBe('ana');
  });

  it('GET /api/v1/incidents should list and filter incidents', async () => {
    const all = await request(app.getHttpServer())
      .get('/api/v1/incidents')
      .expect(200);

    expect(all.body.data).toHaveLength(2);
    expect(all.body.meta.total).toBe(2);

    const filtered = await request(app.getHttpServer())
      .get('/api/v1/incidents?urgency=alta&search=5° A')
      .expect(200);

    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].code).toBe('INC-0001');

    const bySource = await request(app.getHttpServer())
      .get('/api/v1/incidents?source=ana')
      .expect(200);

    expect(bySource.body.data).toHaveLength(1);
    expect(bySource.body.data[0].code).toBe('INC-0002');
  });

  it('GET /api/v1/incidents/:id should support voice-normalized lookup and 404', async () => {
    const byNumber = await request(app.getHttpServer())
      .get('/api/v1/incidents/2')
      .expect(200);

    expect(byNumber.body.code).toBe('INC-0002');

    await request(app.getHttpServer())
      .get('/api/v1/incidents/INC-9999')
      .expect(404);

    // Cadena de 12 caracteres no hex (evita falso positivo de BSON ObjectId.isValid)
    await request(app.getHttpServer())
      .get('/api/v1/incidents/invalid-code')
      .expect(404);
  });

  it('PATCH /status, PATCH /:id and POST /:id/notes should persist changes in MongoDB', async () => {
    const statusRes = await request(app.getHttpServer())
      .patch('/api/v1/incidents/INC-0001/status')
      .send({ status: 'en_curso' })
      .expect(200);

    expect(statusRes.body.status).toBe('en_curso');

    const updateRes = await request(app.getHttpServer())
      .patch('/api/v1/incidents/INC-0001')
      .send({
        assignedTo: 'Carlos (Plomería)',
        reporterPhone: '+5491155551234',
        reporterEmail: 'juan@ejemplo.com',
        category: 'Plomería',
      })
      .expect(200);

    expect(updateRes.body.assignedTo).toBe('Carlos (Plomería)');
    expect(updateRes.body.reporterPhone).toBe('+5491155551234');
    expect(updateRes.body.reporterEmail).toBe('juan@ejemplo.com');
    expect(updateRes.body.category).toBe('Plomería');

    // Verificar que enviar "" o espacios borra realmente campos opcionales en MongoDB
    const clearRes = await request(app.getHttpServer())
      .patch('/api/v1/incidents/INC-0001')
      .send({
        reporterEmail: '   ',
        category: '',
      })
      .expect(200);

    expect(clearRes.body.reporterEmail).toBeUndefined();
    expect(clearRes.body.category).toBeUndefined();
    expect(clearRes.body.assignedTo).toBe('Carlos (Plomería)');

    // Verificar que campos obligatorios con solo espacios devuelven 400 (no 500)
    await request(app.getHttpServer())
      .patch('/api/v1/incidents/INC-0001')
      .send({ unit: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/incidents/INC-0001/notes')
      .send({ author: '   ', content: '   ' })
      .expect(400);

    const noteRes = await request(app.getHttpServer())
      .post('/api/v1/incidents/INC-0001/notes')
      .send({
        author: 'María (Admin)',
        content: 'Plomero confirmado para hoy 16 hs',
        nextSteps: 'Revisar luego de la reparación',
      })
      .expect(201);

    expect(noteRes.body.notes).toHaveLength(1);
    expect(noteRes.body.notes[0].author).toBe('María (Admin)');
    expect(noteRes.body.notes[0].nextSteps).toBe(
      'Revisar luego de la reparación',
    );
  });
});
