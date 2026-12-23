import { Module } from '@nestjs/common';
import { PartidasService } from './partidas.service';
import { AuthModule } from '../auth/auth.module';
import { PartidasController } from './partidas.controller';
import { FasesTorneioModule } from '../fases-torneio/fases-torneio.module';

@Module({
  imports: [AuthModule, FasesTorneioModule],
  providers: [PartidasService],
  controllers: [PartidasController],
})
export class PartidasModule {}
