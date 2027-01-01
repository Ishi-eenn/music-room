import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { Database } from '../src/database/database.js';

const password = 'correct horse battery';

describe('メール/パスワード認証 (e2e)', () => {
  let app: INestApplication<App>;
  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);
  const me = (token: string) =>
    request(app.getHttpServer()).get('/me').auth(token, { type: 'bearer' });

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    await app.get(Database).db.execute(sql`TRUNCATE users CASCADE`);
  });
  afterEach(() => app?.close());

  it('登録し、ログインして、自分の情報を取得できる', async () => {
    await post('/auth/register', {
      email: 'Taro@Example.com',
      password,
    }).expect(201);
    const login = await post('/auth/login', {
      email: 'taro@example.com',
      password,
    }).expect(200);
    const res = await me(login.body.accessToken).expect(200);
    expect(Object.keys(res.body).sort()).toEqual(['createdAt', 'email', 'id']);
    expect(res.body.email).toBe('taro@example.com');
  });

  it('トークンがない、または不正なら401を返す', async () => {
    await request(app.getHttpServer()).get('/me').expect(401);
    await me('invalid').expect(401);
  });

  it('不正な入力を拒否する', async () => {
    await post('/auth/register', { email: 'x', password }).expect(400);
    await post('/auth/register', {
      email: 'a@example.com',
      password: 'short',
    }).expect(400);
  });

  it('同じメールで同時に登録しても、成功するのは1件だけ', async () => {
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        post('/auth/register', { email: 'a@example.com', password }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });

  it('未登録とパスワード違いを、応答から区別できない', async () => {
    await post('/auth/register', { email: 'a@example.com', password });
    const wrong = await post('/auth/login', {
      email: 'a@example.com',
      password: 'wrong',
    }).expect(401);
    const unknown = await post('/auth/login', {
      email: 'b@example.com',
      password: 'wrong',
    }).expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('総当たりを止め、他のアカウントは巻き込まない', async () => {
    await post('/auth/register', { email: 'a@example.com', password });
    await post('/auth/register', { email: 'b@example.com', password });
    for (let i = 0; i < 5; i++) {
      await post('/auth/login', {
        email: 'a@example.com',
        password: 'wrong',
      }).expect(401);
    }
    // 大文字にしても上限を回避できない
    await post('/auth/login', { email: 'A@example.com', password }).expect(429);
    await post('/auth/login', { email: 'b@example.com', password }).expect(200);
  });

  it('使用済みの更新トークンが使われたら、後継のトークンも失効させる', async () => {
    const { body: first } = await post('/auth/register', {
      email: 'a@example.com',
      password,
    });
    const { body: second } = await post('/auth/refresh', {
      refreshToken: first.refreshToken,
    }).expect(200);
    await me(second.accessToken).expect(200);
    await post('/auth/refresh', { refreshToken: first.refreshToken }).expect(
      401,
    );
    await post('/auth/refresh', { refreshToken: second.refreshToken }).expect(
      401,
    );
  });

  it('同じ更新トークンを同時に使っても、成功は多くて1件', async () => {
    const { body } = await post('/auth/register', {
      email: 'a@example.com',
      password,
    });
    const results = await Promise.all(
      [1, 2, 3, 4].map(() =>
        post('/auth/refresh', { refreshToken: body.refreshToken }),
      ),
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 200).length).toBeLessThanOrEqual(1);
    expect(statuses.every((s) => s === 200 || s === 401)).toBe(true);
  });

  it('ログアウト後は更新できない', async () => {
    const { body } = await post('/auth/register', {
      email: 'a@example.com',
      password,
    });
    await post('/auth/logout', { refreshToken: body.refreshToken }).expect(204);
    await post('/auth/refresh', { refreshToken: body.refreshToken }).expect(
      401,
    );
  });

  it('パスワードと更新トークンを平文で保存しない', async () => {
    const { body } = await post('/auth/register', {
      email: 'a@example.com',
      password,
    });
    const { db } = app.get(Database);
    const users = await db.execute(sql`SELECT * FROM users`);
    const tokens = await db.execute(sql`SELECT * FROM refresh_tokens`);
    expect(tokens.rows).toHaveLength(1);
    expect(JSON.stringify(users.rows)).not.toContain(password);
    expect(JSON.stringify(tokens.rows)).not.toContain(body.refreshToken);
  });
});
