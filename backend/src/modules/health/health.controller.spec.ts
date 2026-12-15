import { ServiceUnavailableException } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('should return ok status when standalone without database connection', async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    const controller = module.get<HealthController>(HealthController);
    const result = controller.check();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('incidencias-backend');
    expect(result.database).toBe('not_configured');
    expect(result.timestamp).toBeDefined();
  });

  it('should report database up when MongoDB connection is ready', async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: getConnectionToken(), useValue: { readyState: 1 } }],
    }).compile();

    const controller = module.get<HealthController>(HealthController);
    const result = controller.check();
    expect(result.status).toBe('ok');
    expect(result.database).toBe('up');
  });

  it('should throw ServiceUnavailableException when MongoDB is disconnected', async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: getConnectionToken(), useValue: { readyState: 0 } }],
    }).compile();

    const controller = module.get<HealthController>(HealthController);
    expect(() => controller.check()).toThrow(ServiceUnavailableException);
  });
});
