import type { INestApplication } from '@nestjs/common';
import { json } from 'express';

export function configurarJson(app: INestApplication) {
  // O Nest detecta jsonParser pelo nome, mesmo quando restrito a uma única rota.
  app.use('/offline/torneios', json({ limit: '5mb' }));
  app.use(json({ limit: '2mb' }));
}
