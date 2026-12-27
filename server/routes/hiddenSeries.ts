import { getRepository } from '@server/datasource';
import { HiddenSeries } from '@server/entity/HiddenSeries';
import { Router } from 'express';
import { z } from 'zod';

const routes = Router();
const metadata = z
  .object({
    title: z.string().trim().min(1).max(500),
    year: z
      .string()
      .regex(/^[0-9]{4}$/)
      .optional(),
  })
  .strict();

routes.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
routes.get('/', async (req, res) => {
  if (!req.user) return res.sendStatus(401);
  const rows = await getRepository(HiddenSeries).find({
    select: { tmdbId: true, title: true, year: true },
    where: { userId: req.user.id },
    order: { title: 'ASC', year: 'ASC', tmdbId: 'ASC' },
  });
  return res.json(rows);
});
routes.param('tmdbId', (_req, res, next, id) => {
  if (!/^[1-9][0-9]{0,9}$/.test(id) || Number(id) > 2147483647)
    return res.sendStatus(400);
  next();
});
routes.put('/:tmdbId', async (req, res) => {
  if (!req.user) return res.sendStatus(401);
  const parsed = metadata.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  await getRepository(HiddenSeries).upsert(
    {
      userId: req.user.id,
      tmdbId: Number(req.params.tmdbId),
      title: parsed.data.title,
      year: parsed.data.year ?? null,
    },
    ['userId', 'tmdbId']
  );
  return res.sendStatus(204);
});
routes.delete('/:tmdbId', async (req, res) => {
  if (!req.user) return res.sendStatus(401);
  await getRepository(HiddenSeries).delete({
    userId: req.user.id,
    tmdbId: Number(req.params.tmdbId),
  });
  return res.sendStatus(204);
});
export default routes;
