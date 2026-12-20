import { validarUrlImagemPermitida } from './imagens.controller';

describe('validarUrlImagemPermitida', () => {
  it('accepts HTTPS URLs from the approved image CDNs', () => {
    expect(
      validarUrlImagemPermitida(
        'https://images.pexels.com/photos/123/image.jpg',
      ),
    ).not.toBeNull();
    expect(
      validarUrlImagemPermitida('https://images.unsplash.com/photo-123'),
    ).not.toBeNull();
  });

  it('rejects arbitrary hosts and unsafe URL forms', () => {
    expect(
      validarUrlImagemPermitida('http://images.pexels.com/image.jpg'),
    ).toBeNull();
    expect(
      validarUrlImagemPermitida(
        'https://images.pexels.com.attacker.test/image.jpg',
      ),
    ).toBeNull();
    expect(validarUrlImagemPermitida('https://127.0.0.1/image.jpg')).toBeNull();
    expect(
      validarUrlImagemPermitida('https://user@images.pexels.com/image.jpg'),
    ).toBeNull();
    expect(
      validarUrlImagemPermitida('https://images.pexels.com:8443/image.jpg'),
    ).toBeNull();
  });
});
