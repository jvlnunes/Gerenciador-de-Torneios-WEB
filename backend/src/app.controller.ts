import versaoAndroid from "./android-release.json";
import { Controller, Get, Header } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('app/android')
  @Header('Cache-Control', 'no-store')
  android() {
    return versaoAndroid;
  }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
