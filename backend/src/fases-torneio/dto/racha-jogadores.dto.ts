import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PartialType } from '@nestjs/swagger';

export const POSICOES_RACHA = ['Levantador', 'Ponteiro', 'Oposto', 'Central', 'Líbero'] as const;

export class JogadorRachaDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nome!: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  notaOfensiva?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  notaDefensiva?: number | null;

  @IsOptional()
  @IsIn(POSICOES_RACHA)
  posicao?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  categoria?: string | null;
}

export class AdicionarJogadoresRachaDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => JogadorRachaDto)
  jogadores!: JogadorRachaDto[];
}

export class AtualizarJogadorRachaDto extends PartialType(JogadorRachaDto) {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  timeId?: string | null;
}
