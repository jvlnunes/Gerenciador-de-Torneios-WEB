import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  DefaultValuePipe,
  Get,
  Header,
  Headers,
  HttpException,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { IsDefined, IsInt, Max, Min } from 'class-validator';
import { JwtAuthGuard, type AuthenticatedUser } from './auth/jwt-auth.guard';
import { PrismaService } from './prisma/prisma.service';
import { documentoPublico } from './torneios/publicacao';

class Envio {
  @IsInt() @Min(1) @Max(2147483647) revisao!: number;
  @IsDefined() conteudo!: {
    base?: number;
    documento: { torneio: { id: string; nome: string } } | null;
  };
}

@Controller('offline/torneios')
export class OfflineController {
  constructor(private readonly prisma: PrismaService) {}
  private janela = 0;
  private readonly acessos = new Map<string, number>();

  @Get('publicos/:chave')
  @Header('Cache-Control', 'no-store')
  async publico(@Param('chave') chave:string) {
    if(!/^[a-f0-9]{32}$/.test(chave)) throw new NotFoundException();
    const [r]=await this.prisma.$queryRaw<{dados:any;revisao:number}[]>`
      SELECT dados, revisao FROM "TorneioOffline"
      WHERE "dados" #>> '{torneio,visibilidade}'='PUBLICO'
        AND md5("origem" || ':' || "torneioId")=${chave}`;
    if(!r) throw new NotFoundException();
    return {dados:documentoPublico(r.dados),revisao:r.revisao}
  }

  @Get('catalogo')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard)
  async catalogo(@Req() req: { user: AuthenticatedUser }) {
    const { id, perfil } = req.user;
    if (!id) throw new UnauthorizedException();
    return this.prisma.$queryRaw`
      SELECT md5("origem" || ':' || "torneioId") AS chave,
        "usuarioId" IS NULL AS visitante, "usuarioId" = ${id} AS proprio,
        "dados"->'torneio' AS torneio
      FROM "TorneioOffline"
      WHERE "dados" IS NOT NULL AND (${perfil === 'ADMIN'} OR "usuarioId" = ${id})
        AND ("usuarioId" = ${id} OR ("dados" #>> '{torneio,tipo}') IS DISTINCT FROM 'RACHA')
      ORDER BY "atualizadoEm" DESC, "origem", "torneioId"`;
  }

  @Get('documento/:chave')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard)
  async documento(
    @Req() req: { user: AuthenticatedUser },
    @Param('chave') chave: string,
  ) {
    const { id, perfil } = req.user;
    if (!id) throw new UnauthorizedException();
    if (!/^[a-f0-9]{32}$/.test(chave)) throw new NotFoundException();
    const [registro] = await this.prisma.$queryRaw<
      { dados: unknown; revisao: number }[]
    >`
      SELECT "dados", "revisao" FROM "TorneioOffline"
      WHERE "dados" IS NOT NULL AND (${perfil === 'ADMIN'} OR "usuarioId" = ${id})
        AND ("usuarioId" = ${id} OR ("dados" #>> '{torneio,tipo}') IS DISTINCT FROM 'RACHA')
        AND md5("origem" || ':' || "torneioId") = ${chave}`;
    if (!registro) throw new NotFoundException('Torneio não encontrado');
    return registro;
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard)
  async listar(
    @Req() req: { user: AuthenticatedUser },
    @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
  ) {
    const { id, perfil } = req.user;
    if (!id) throw new UnauthorizedException();
    if (pagina < 1 || pagina > 100000)
      throw new BadRequestException('Página inválida');
    // A propriedade vem das colunas autenticadas, nunca do JSON enviado pelo aparelho.
    const rows = await this.prisma.$queryRaw<
      {
        chave: string;
        visitante: boolean;
        revisao: number;
        atualizadoEm: Date;
        nome: string;
        times: number;
        jogadores: number;
        eventos: number;
        partidas: unknown;
      }[]
    >`
      SELECT md5("origem" || ':' || "torneioId") AS chave,
        "usuarioId" IS NULL AS visitante, "revisao", "atualizadoEm",
        left("dados" #>> '{torneio,nome}', 160) AS nome,
        CASE WHEN jsonb_typeof("dados"->'times')='array' THEN jsonb_array_length("dados"->'times') ELSE 0 END AS times,
        CASE WHEN jsonb_typeof("dados"->'jogadores')='array' THEN jsonb_array_length("dados"->'jogadores') ELSE 0 END AS jogadores,
        CASE WHEN jsonb_typeof("dados"->'eventos')='array' THEN jsonb_array_length("dados"->'eventos') ELSE 0 END AS eventos,
        "dados"->'partidas' AS partidas
      FROM "TorneioOffline"
      WHERE "dados" IS NOT NULL AND (${perfil === 'ADMIN'} OR "usuarioId" = ${id})
      ORDER BY "atualizadoEm" DESC, "origem", "torneioId"
      LIMIT 21 OFFSET ${(pagina - 1) * 20}`;
    return {
      temMais: rows.length > 20,
      itens: rows.slice(0, 20).map(({ partidas, ...resumo }) => ({
        ...resumo,
        partidas: Array.isArray(partidas)
          ? partidas
              .filter((p) => p && typeof p === 'object')
              .map((p) => ({
                casa:
                  typeof p.nomeTimeCasa === 'string'
                    ? p.nomeTimeCasa.slice(0, 100)
                    : 'Casa',
                visitante:
                  typeof p.nomeTimeVisitante === 'string'
                    ? p.nomeTimeVisitante.slice(0, 100)
                    : 'Visitante',
                setsCasa: Number.isInteger(p.setsCasa) ? p.setsCasa : 0,
                setsVisitante: Number.isInteger(p.setsVisitante)
                  ? p.setsVisitante
                  : 0,
                pontosCasa: Number.isInteger(p.setAtualCasa)
                  ? p.setAtualCasa
                  : 0,
                pontosVisitante: Number.isInteger(p.setAtualVisitante)
                  ? p.setAtualVisitante
                  : 0,
                status: [
                  'AGENDADA',
                  'AQUECIMENTO',
                  'AO_VIVO',
                  'FINALIZADA',
                ].includes(p.status)
                  ? p.status
                  : 'AGENDADA',
              }))
          : [],
      })),
    };
  }

  @Put('documento/:chave')
  @UseGuards(JwtAuthGuard)
  async editar(
    @Req() req: { user: AuthenticatedUser },
    @Param('chave') chave: string,
    @Body() body: Envio,
  ) {
    const { id, perfil } = req.user;
    if (!id) throw new UnauthorizedException();
    const doc = body.conteudo.documento;
    if (
      doc !== null &&
      (!doc?.torneio?.id ||
        typeof doc.torneio.nome !== 'string' ||
        !doc.torneio.nome.trim())
    )
      throw new BadRequestException();
    const dados = doc === null ? null : JSON.stringify(doc);
    const [row] = await this.prisma.$queryRaw<{ revisao: number }[]>`
      UPDATE "TorneioOffline" SET "dados"=${dados}::jsonb,"revisao"="revisao"+1,
        "edicaoWeb"=true,"atualizadoEm"=CURRENT_TIMESTAMP
      WHERE md5("origem" || ':' || "torneioId")=${chave}
        AND "dados" IS NOT NULL AND ((${perfil === 'ADMIN'} AND ("dados" #>> '{torneio,tipo}') IS DISTINCT FROM 'RACHA') OR "usuarioId"=${id})
        AND "revisao"=${body.revisao} AND (${doc === null} OR "torneioId"=${doc?.torneio.id ?? ''})
      RETURNING "revisao"`;
    if (!row)
      throw new ConflictException(
        'O torneio mudou. Recarregue a página antes de editar.',
      );
    return row;
  }

  private origemVisitante(auth: string) {
    if (!/^Bearer [a-f0-9]{64}$/.test(auth ?? ''))
      throw new UnauthorizedException();
    return (
      'visitante:' + createHash('sha256').update(auth.slice(7)).digest('hex')
    );
  }
  @Get('visitante/:id')
  @Header('Cache-Control', 'private, no-store')
  baixarVisitante(
    @Headers('authorization') auth: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('base', new DefaultValuePipe(0), ParseIntPipe) base: number,
  ) {
    return this.baixar(this.origemVisitante(auth), id, base);
  }
  @Get('conta/:id')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard)
  baixarConta(
    @Req() req: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
    @Query('base', new DefaultValuePipe(0), ParseIntPipe) base: number,
  ) {
    if (!req.user.id) throw new UnauthorizedException();
    return this.baixar('conta:' + req.user.id, id, base);
  }
  private async baixar(origem: string, id: string, base: number) {
    const [row] = await this.prisma.$queryRaw<
      { revisao: number; dados: unknown }[]
    >`
      SELECT "revisao", CASE WHEN "revisao"<>${base} THEN "dados" END AS dados
      FROM "TorneioOffline" WHERE "origem"=${origem} AND "torneioId"=${id}`;
    if (!row) throw new NotFoundException();
    return row;
  }
  @Put('visitante/:id')
  visitante(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('authorization') auth: string,
    @Body() body: Envio,
    @Ip() ip: string,
  ) {
    const origem = this.origemVisitante(auth);
    const minuto = Math.floor(Date.now() / 60000);
    if (minuto !== this.janela) {
      this.acessos.clear();
      this.janela = minuto;
    }
    const n = (this.acessos.get(ip) ?? 0) + 1;
    this.acessos.set(ip, n);
    if (n > 60) throw new HttpException('Aguarde antes de reenviar', 429);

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
    const base = body.conteudo.base;
    if (
      base !== undefined &&
      (!Number.isInteger(base) || base < 0 || base >= body.revisao)
    )
      throw new BadRequestException('Revisão inválida');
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
 WHERE ("TorneioOffline"."revisao"<EXCLUDED."revisao" AND
  (("TorneioOffline"."edicaoWeb"=false AND ${base === undefined}) OR "TorneioOffline"."revisao"=${base ?? -1}))
 OR ("TorneioOffline"."revisao"=EXCLUDED."revisao" AND "TorneioOffline"."dados" IS NOT DISTINCT FROM EXCLUDED."dados")
 RETURNING "revisao"`;
    if (!rows.length) throw new ConflictException('Revisão desatualizada');
    return rows[0];
  }
}
