import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MinLength,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

export const formatoUsername = /^[a-z0-9._-]{3,32}$/i;
export const erroUsername =
  'Use de 3 a 32 letras sem acento, números, pontos, hífens ou sublinhados.';

export class RegisterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(formatoUsername, { message: erroUsername })
  username?: string;

  // Compatibilidade com os clientes anteriores à versão 1.5.
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  nome?: string;

  @ApiPropertyOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() || undefined : value,
  )
  @IsOptional()
  @IsEmail({}, { message: 'Informe um e-mail válido ou deixe em branco.' })
  email?: string;

  @ApiProperty({ minLength: 6 })
  @IsString({ message: 'Informe a senha.' })
  @MinLength(6, { message: 'A senha precisa ter pelo menos 6 caracteres.' })
  password: string;
}
