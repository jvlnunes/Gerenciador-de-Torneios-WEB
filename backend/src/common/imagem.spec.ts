import { IMAGEM } from './imagem';

describe('IMAGEM', () => {
  it.each([
    'https://cdn.exemplo.com/logo.png',
    'http://localhost:3000/banner.jpg',
    'data:image/png;base64,AAAA',
    'data:image/jpeg;base64,AAAA',
    'data:image/webp;base64,AAAA',
  ])('aceita imagem válida: %s', (value) => {
    expect(IMAGEM.test(value)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'data:image/svg+xml;base64,AAAA',
    'data:image/webp;base64,',
    'data:image/png;base64,not base64',
  ])('rejeita imagem inválida: %s', (value) => {
    expect(IMAGEM.test(value)).toBe(false);
  });
});
