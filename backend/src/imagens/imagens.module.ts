import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ImagensController } from './imagens.controller';

@Module({
  imports: [AuthModule],
  controllers: [ImagensController],
})
export class ImagensModule {}
