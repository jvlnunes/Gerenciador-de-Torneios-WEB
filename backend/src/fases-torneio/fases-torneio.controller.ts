import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FasesTorneioService } from './fases-torneio.service';
import { JwtAuthGuard, JwtOpcionalGuard, AuthenticatedUser } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

import { CriarFaseDto } from './dto/criar-fase.dto';
import { AtualizarConfiguracaoRachaDto } from './dto/atualizar-configuracao-racha.dto';
import { SortearTimesDto, ConfirmarSorteioDto } from './dto/sortear-times.dto';
import {
  AdicionarJogadoresRachaDto,
  AtualizarJogadorRachaDto,
} from './dto/racha-jogadores.dto';

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

/* ── Fases de um torneio ────────────────────────────────────── */
@ApiTags('fases-torneio')
@Controller('torneios/:torneioId/fases')
export class FasesTorneioController {
  constructor(private readonly service: FasesTorneioService) {}

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Post()
  @ApiOperation({ summary: 'Cria uma fase no torneio (RACHA só pode ser fase única)' })
  criar(
    @Param('torneioId') torneioId: string,
    @Body() dados: CriarFaseDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.criarFase(torneioId, dados, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Post(':faseId/suico')
  sortearSuico(@Param('torneioId') torneioId: string, @Param('faseId') faseId: string,
    @Body('rodada') rodada: number, @Req() req: AuthenticatedRequest) {
    return this.service.sortearSuico(torneioId, faseId, rodada, req.user);
  }

  @Get()
  @ApiOperation({ summary: 'Lista as fases do torneio' })
  listar(@Param('torneioId') torneioId: string) {
    return this.service.listarFases(torneioId);
  }
}

/* ── Uma fase específica (config, pool, sorteio, fila) ───────── */
@ApiTags('fases-torneio')
@Controller('fases')
export class FaseController {
  constructor(private readonly service: FasesTorneioService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Busca uma fase por ID' })
  buscar(@Param('id') id: string) {
    return this.service.buscarFase(id);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Delete(':id')
  @ApiOperation({ summary: 'Remove uma fase' })
  remover(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.removerFase(id, req.user);
  }

  /* Configuração Racha */
  @Get(':id/configuracao-racha')
  @ApiOperation({ summary: 'Busca a configuração da fase RACHA (cria com defaults se não existir)' })
  buscarConfiguracaoRacha(@Param('id') id: string) {
    return this.service.buscarConfiguracaoRacha(id);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Put(':id/configuracao-racha')
  @ApiOperation({ summary: 'Atualiza a configuração da fase RACHA' })
  atualizarConfiguracaoRacha(
    @Param('id') id: string,
    @Body() dados: AtualizarConfiguracaoRachaDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.atualizarConfiguracaoRacha(id, dados, req.user);
  }

  @Get(':id/racha')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtOpcionalGuard)
  buscarEstadoRacha(@Param('id') id: string, @Req() req: Request & { user?: AuthenticatedUser }) {
    return this.service.buscarEstadoRacha(id, req.user);
  }

  @Get(':id/jogadores')
  @ApiOperation({ summary: 'Lista os jogadores do racha' })
  listarJogadoresRacha(@Param('id') id: string) {
    return this.service.listarJogadoresRacha(id);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Post(':id/jogadores')
  @ApiOperation({ summary: 'Adiciona jogadores ao racha' })
  adicionarJogadoresRacha(
    @Param('id') id: string,
    @Body() dados: AdicionarJogadoresRachaDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.adicionarJogadoresRacha(id, dados, req.user);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Put(':id/jogadores/:jogadorId')
  @ApiOperation({ summary: 'Atualiza um jogador do racha' })
  atualizarJogadorRacha(
    @Param('id') id: string,
    @Param('jogadorId') jogadorId: string,
    @Body() dados: AtualizarJogadorRachaDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.atualizarJogadorRacha(id, jogadorId, dados, req.user);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Delete(':id/jogadores/:jogadorId')
  @ApiOperation({ summary: 'Remove um jogador do racha' })
  removerJogadorRacha(
    @Param('id') id: string,
    @Param('jogadorId') jogadorId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.removerJogadorRacha(id, jogadorId, req.user);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Post(':id/sorteio/previa')
  previa(@Param('id') id:string,@Body() dados:SortearTimesDto,@Req() req:AuthenticatedRequest){
    return this.service.previaSorteio(id,dados,req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN','GERENTE')
  @Post(':id/sorteio/confirmar')
  confirmar(@Param('id') id:string,@Body() dados:ConfirmarSorteioDto,@Req() req:AuthenticatedRequest){
    return this.service.confirmarSorteio(id,dados.plano,req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN','GERENTE')
  @Delete(':id/sorteio')
  desfazer(@Param('id') id:string,@Req() req:AuthenticatedRequest){
    return this.service.desfazerSorteio(id,req.user);
  }

  /* Fila "rei da quadra" */
  @Get(':id/fila-racha')
  @ApiOperation({ summary: 'Busca o estado atual da fila do racha' })
  buscarFila(@Param('id') id: string) {
    return this.service.buscarFilaRacha(id);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Post(':id/fila-racha/iniciar')
  @ApiOperation({ summary: 'Inicia a fila do racha (sorteia ordem e cria a 1ª partida)' })
  iniciarFila(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.iniciarFilaRacha(id, req.user);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'GERENTE')
  @Post(':id/fila-racha/avancar')
  @ApiOperation({ summary: 'Avança a fila após o fim de uma partida, gerando o próximo confronto' })
  avancarFila(
    @Param('id') id: string,
    @Body() dados: { timeVencedorId: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.avancarFilaRacha(id, dados, req.user);
  }
}
