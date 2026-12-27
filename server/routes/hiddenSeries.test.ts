import type { User } from '@server/entity/User';
import { setupTestDb } from '@server/test/db';
import express from 'express';
import assert from 'node:assert/strict';
import { it } from 'node:test';
import request from 'supertest';
import routes from './hiddenSeries';

setupTestDb();
const asUser = (id?: number) => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    if (id) req.user = { id } as User;
    next();
  });
  app.use(routes);
  return request(app);
};
it('scopes idempotent hide and restore operations to the authenticated account', async () => {
  const owner = asUser(1),
    other = asUser(2);
  const item = { title: 'Test show', year: '1995' };
  await asUser().get('/').expect(401);
  await owner.put('/0').send(item).expect(400);
  await owner
    .put('/42')
    .send({ ...item, userId: 2 })
    .expect(400);
  for (let i = 0; i < 2; i++) await owner.put('/42').send(item).expect(204);
  await other.get('/').expect(200, []);
  await other.delete('/42').expect(204);
  assert.deepEqual((await owner.get('/')).body, [{ ...item, tmdbId: 42 }]);
  await other.put('/42').send(item).expect(204);
  await owner.delete('/42').expect(204);
  await owner.get('/').expect(200, []);
  assert.equal((await other.get('/')).body.length, 1);
});
