import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Database } from '../database/database.js';
import { HealthController } from './health.controller.js';

describe('GET /health', () => {
  const ping = vi.fn<() => Promise<void>>();
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: Database, useValue: { ping } }],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(() => app.close());

  it('DBに接続できれば200を返す', async () => {
    ping.mockResolvedValueOnce();
    await request(app.getHttpServer())
      .get('/health')
      .expect(200, { status: 'ok' });
  });

  it('DBに接続できなければ503を返し、内部情報を漏らさない', async () => {
    ping.mockRejectedValueOnce(new Error('internal-host refused'));
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.text).not.toContain('internal-host');
  });
});
