import { OfflineController } from './offline.controller';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { TorneiosModule } from './torneios/torneios.module';
import { PartidasModule } from './partidas/partidas.module';
import { TimesModule } from './times/times.module';
import { JogadoresModule } from './jogadores/jogadores.module';
import { RegrasTorneioModule } from './regras-torneio/regras-torneio.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { FasesTorneioModule } from './fases-torneio/fases-torneio.module';
import { ImagensModule } from './imagens/imagens.module';

@Module({
  imports: [
    AuthModule,
    PrismaModule,
    TorneiosModule,
    PartidasModule,
    TimesModule,
    JogadoresModule,
    RegrasTorneioModule,
    UsuariosModule,
    FasesTorneioModule,
    ImagensModule,
  ],
  controllers: [AppController, OfflineController],
  providers: [AppService],
})
export class AppModule {}
