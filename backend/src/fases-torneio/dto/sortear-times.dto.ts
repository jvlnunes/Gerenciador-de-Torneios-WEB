import { IsInt, IsObject, Max, Min } from 'class-validator';
import type { PlanoSorteio } from '../plano-racha';

export class SortearTimesDto {
  @IsInt() @Min(2) @Max(32)
  quantidadeTimes!: number;
}

export class ConfirmarSorteioDto {
  @IsObject()
  plano!: PlanoSorteio;
}
