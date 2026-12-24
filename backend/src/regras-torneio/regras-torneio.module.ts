import { AuthModule } from '../auth/auth.module';
import { Module } from '@nestjs/common';
import { RegrasTorneioService } from './regras-torneio.service';
import { RegrasTorneioController } from './regras-torneio.controller';

@Module({
  imports: [AuthModule],
  providers: [RegrasTorneioService],
  controllers: [RegrasTorneioController],
  exports: [RegrasTorneioService],
})
export class RegrasTorneioModule {}