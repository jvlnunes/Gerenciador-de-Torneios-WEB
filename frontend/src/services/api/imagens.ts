import { request } from "./cliente";

export interface ImagemEncontrada {
  id: string;
  url: string;
  thumbnailUrl: string;
  title: string;
  source: string;
}

interface ImagemImportada {
  dataUrl: string;
  mimeType: string;
}

export const imagensApi = {
  buscar: (termo: string): Promise<ImagemEncontrada[]> =>
    request<ImagemEncontrada[]>(`/imagens/buscar?q=${encodeURIComponent(termo)}`),

  importar: (url: string): Promise<ImagemImportada> =>
    request<ImagemImportada>("/imagens/importar", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
};
