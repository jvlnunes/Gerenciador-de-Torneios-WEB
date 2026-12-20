import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Get,
  PayloadTooLargeException,
  Query,
  ServiceUnavailableException,
  UseGuards,
  Post,
  Body,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

const HOSTS_IMAGEM_PERMITIDOS = new Set([
  'images.pexels.com',
  'images.unsplash.com',
]);
const LIMITE_BYTES = 5 * 1024 * 1024;
const TIPOS_IMAGEM_PERMITIDOS = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function validarUrlImagemPermitida(valor: string): URL | null {
  if (valor.length > 2048) return null;

  try {
    const url = new URL(valor);
    if (
      url.protocol !== 'https:' ||
      !HOSTS_IMAGEM_PERMITIDOS.has(url.hostname.toLowerCase()) ||
      (url.port !== '' && url.port !== '443') ||
      url.username !== '' ||
      url.password !== ''
    ) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function registro(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null
    ? (valor as Record<string, unknown>)
    : null;
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

@ApiTags('imagens')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('imagens')
export class ImagensController {
  @Get('buscar')
  @ApiOperation({ summary: 'Busca imagens em provedores externos permitidos' })
  @ApiQuery({ name: 'q', required: true })
  async buscar(@Query('q') termo?: string) {
    const consulta = termo?.trim();
    if (!consulta || consulta.length > 100) {
      throw new BadRequestException(
        'Informe um termo de busca com até 100 caracteres',
      );
    }

    const chave = process.env.BRAVE_API_KEY;
    if (!chave) {
      throw new ServiceUnavailableException(
        'A busca de imagens não está configurada no servidor',
      );
    }

    const parametros = new URLSearchParams({ q: consulta, count: '20' });
    let resposta: Response;
    try {
      resposta = await fetch(
        `https://api.search.brave.com/res/v1/images/search?${parametros}`,
        {
          headers: {
            Accept: 'application/json',
            'X-Subscription-Token': chave,
          },
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch {
      throw new BadGatewayException(
        'Não foi possível consultar o provedor de busca de imagens',
      );
    }

    if (!resposta.ok) {
      throw new BadGatewayException(
        'O provedor de busca de imagens recusou a solicitação',
      );
    }

    let payload: unknown;
    try {
      payload = await resposta.json();
    } catch {
      throw new BadGatewayException(
        'O provedor retornou uma resposta inválida',
      );
    }

    const dados = registro(payload);
    const resultados: unknown[] = Array.isArray(dados?.results)
      ? dados.results
      : [];
    return resultados.flatMap((item) => {
      const resultado = registro(item);
      const properties = registro(resultado?.properties);
      const thumbnail = registro(resultado?.thumbnail);
      const url = validarUrlImagemPermitida(texto(properties?.url));
      const thumbnailUrl = validarUrlImagemPermitida(texto(thumbnail?.src));
      if (!url) return [];

      return [
        {
          id: url.href,
          url: url.href,
          thumbnailUrl: thumbnailUrl?.href ?? url.href,
          title: texto(resultado?.title) || 'Imagem',
          source: texto(resultado?.source),
        },
      ];
    });
  }

  @Post('importar')
  @ApiOperation({ summary: 'Importa uma imagem de um CDN permitido' })
  async importar(@Body('url') valor?: string) {
    if (typeof valor !== 'string' || !valor) {
      throw new BadRequestException('Informe a URL da imagem');
    }
    const url = validarUrlImagemPermitida(valor);
    if (!url)
      throw new BadRequestException('A origem da imagem não é permitida');

    let resposta: Response;
    try {
      resposta = await fetch(url, {
        redirect: 'error',
        headers: { Accept: 'image/jpeg,image/png,image/webp' },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new BadGatewayException(
        'Não foi possível baixar a imagem selecionada',
      );
    }
    if (!resposta.ok)
      throw new BadGatewayException('O CDN não conseguiu fornecer a imagem');

    const tipo =
      resposta.headers
        .get('content-type')
        ?.split(';')[0]
        .trim()
        .toLowerCase() ?? '';
    if (!TIPOS_IMAGEM_PERMITIDOS.has(tipo)) {
      throw new BadRequestException(
        'O arquivo recebido não é uma imagem compatível',
      );
    }

    const tamanhoInformado = Number(resposta.headers.get('content-length'));
    if (Number.isFinite(tamanhoInformado) && tamanhoInformado > LIMITE_BYTES) {
      throw new PayloadTooLargeException('A imagem excede o limite de 5 MB');
    }
    if (!resposta.body)
      throw new BadGatewayException('O CDN retornou uma imagem vazia');

    const leitor = resposta.body.getReader();
    const partes: Uint8Array[] = [];
    let tamanho = 0;
    try {
      while (true) {
        const { done, value } = await leitor.read();
        if (done) break;
        tamanho += value.byteLength;
        if (tamanho > LIMITE_BYTES) {
          await leitor.cancel();
          throw new PayloadTooLargeException(
            'A imagem excede o limite de 5 MB',
          );
        }
        partes.push(value);
      }
    } catch (error) {
      if (error instanceof PayloadTooLargeException) throw error;
      throw new BadGatewayException(
        'A conexão foi interrompida durante o download',
      );
    }
    if (tamanho === 0)
      throw new BadGatewayException('O CDN retornou uma imagem vazia');

    const imagem = Buffer.concat(partes.map((parte) => Buffer.from(parte)));
    return {
      dataUrl: `data:${tipo};base64,${imagem.toString('base64')}`,
      mimeType: tipo,
    };
  }
}
