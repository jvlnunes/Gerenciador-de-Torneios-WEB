import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import {
  ModoFormacaoTimes,
  CriterioEquilibrio,
  ModoGeracaoPartidas,
} from '@prisma/client';

export class AtualizarConfiguracaoRachaDto {
  @ApiPropertyOptional({ enum: ModoFormacaoTimes })
  @IsOptional()
  @IsEnum(ModoFormacaoTimes)
  modoFormacaoTimes?: ModoFormacaoTimes;

  @ApiPropertyOptional({ enum: CriterioEquilibrio, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(CriterioEquilibrio, { each: true })
  equilibrios?: CriterioEquilibrio[];

  @ApiPropertyOptional({ example: 'Gênero' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  rotuloCategoria?: string | null;

  @ApiPropertyOptional({ enum: ModoGeracaoPartidas })
  @IsOptional()
  @IsEnum(ModoGeracaoPartidas)
  modoGeracaoPartidas?: ModoGeracaoPartidas;

  @ApiPropertyOptional({ example: 4, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  jogadoresPorTime?: number;

  @ApiPropertyOptional({ example: 2, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  vitoriasSeguidasParaSair?: number;

  @ApiPropertyOptional({ description: 'Exibir estrelas na lista dos organizadores' })
  @IsOptional()
  @IsBoolean()
  mostrarNotas?: boolean;

  @ApiPropertyOptional({ description: 'Marca a configuração inicial como concluída' })
  @IsOptional()
  @IsBoolean()
  configurada?: boolean;
}