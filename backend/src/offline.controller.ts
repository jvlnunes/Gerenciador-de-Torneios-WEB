import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Headers,
  HttpException,
  Ip,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { IsDefined, IsInt, Max, Min } from 'class-validator';
import { JwtAuthGuard, type AuthenticatedUser } from './auth/jwt-auth.guard';
import { PrismaService } from './prisma/prisma.service';

class Envio {
  @IsInt() @Min(1) @Max(2147483647) revisao!: number;
  @IsDefined() conteudo!: {
    documento: { torneio: { id: string; nome: string } } | null;
  };
}

@Controller('offline/torneios')
export class OfflineController {
  constructor(private readonly prisma: PrismaService) {}
  private janela = 0;
  private readonly acessos = new Map<string, number>();

  @Put('visitante/:id')
  visitante(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('authorization') auth: string,
    @Body() body: Envio,
    @Ip() ip: string,
  ) {
    if (!/^Bearer [a-f0-9]{64}$/.test(auth ?? ''))
      throw new UnauthorizedException();
    const minuto = Math.floor(Date.now() / 60000);
    if (minuto !== this.janela) {
      this.acessos.clear();
      this.janela = minuto;
    }
    const n = (this.acessos.get(ip) ?? 0) + 1;
    this.acessos.set(ip, n);
    if (n > 60) throw new HttpException('Aguarde antes de reenviar', 429);
    const origem =
      'visitante:' + createHash('sha256').update(auth.slice(7)).digest('hex');
    return this.gravar(origem, null, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Put('conta/:id')
  conta(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: { user: AuthenticatedUser },
    @Body() body: Envio,
  ) {
    if (!req.user?.id) throw new UnauthorizedException();
    return this.gravar('conta:' + req.user.id, req.user.id, id, body);
  }

  private async gravar(
    origem: string,
    usuario: string | null,
    id: string,
    body: Envio,
  ) {
    const doc = body.conteudo.documento;
    if (
      doc !== null &&
      (doc?.torneio?.id !== id ||
        typeof doc.torneio.nome !== 'string' ||
        !doc.torneio.nome.trim())
    )
      throw new BadRequestException('Torneio inválido');
    const dados = doc === null ? null : JSON.stringify(doc);
    // A revisão permanece após a exclusão para impedir que um envio atrasado restaure dados.
    const rows = await this.prisma.$queryRaw<{ revisao: number }[]>`
 INSERT INTO "TorneioOffline" ("origem","usuarioId","torneioId","revisao","dados")
 VALUES (${origem},${usuario},${id},${body.revisao},${dados}::jsonb)
 ON CONFLICT ("origem","torneioId") DO UPDATE SET
 "revisao"=EXCLUDED."revisao","dados"=EXCLUDED."dados","atualizadoEm"=CURRENT_TIMESTAMP
 WHERE "TorneioOffline"."revisao"<EXCLUDED."revisao"
 OR ("TorneioOffline"."revisao"=EXCLUDED."revisao" AND "TorneioOffline"."dados" IS NOT DISTINCT FROM EXCLUDED."dados")
 RETURNING "revisao"`;
    if (!rows.length) throw new ConflictException('Revisão desatualizada');
    return rows[0];
  }
}
