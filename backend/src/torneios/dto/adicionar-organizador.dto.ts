import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class AdicionarOrganizadorDto {
  @ApiProperty({ example: 'usuario@email.com' })
  @IsString()
  @IsNotEmpty()
  email!: string;
}