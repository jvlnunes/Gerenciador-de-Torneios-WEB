import { useRef, useState } from "react";
import { ImagePlus, Loader2, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/services/utils";
import { comprimirImagem } from "@/services/imagem";
import api from "@/services/api";
import type { ImagemEncontrada } from "@/services/api/imagens";

interface Props {
  label: string;
  hint?: string;
  value?: string | null;
  onChange: (value: string) => void;
  formato: "quadrado" | "banner";
  disabled?: boolean;
}

const MEDIDAS = {
  quadrado: { w: 256, h: 256, mime: "image/webp" as const },
  banner: { w: 1200, h: 400, mime: "image/jpeg" as const },
};

export function CampoImagem({ label, hint, value, onChange, formato, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mostrarBusca, setMostrarBusca] = useState(false);
  const [termoBusca, setTermoBusca] = useState("");
  const [resultados, setResultados] = useState<ImagemEncontrada[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [importando, setImportando] = useState<string | null>(null);
  const medidas = MEDIDAS[formato];

  const escolher = async (file?: File) => {
    if (!file) return;
    setLoading(true);
    setErro(null);
    try {
      const imagem = await comprimirImagem(file, medidas.w, medidas.h, medidas.mime);
      if (imagem.length > 700_000) {
        throw new Error("A imagem comprimida excede o limite de tamanho. Escolha outra imagem.");
      }
      onChange(imagem);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const buscar = async () => {
    if (!termoBusca.trim()) {
      setErro("Digite o que deseja buscar.");
      return;
    }
    setBuscando(true);
    setErro(null);
    try {
      setResultados(await api.imagens.buscar(termoBusca.trim()));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBuscando(false);
    }
  };

  const importar = async (imagem: ImagemEncontrada) => {
    setImportando(imagem.id);
    setErro(null);
    try {
      const resultado = await api.imagens.importar(imagem.url);
      const blob = await (await fetch(resultado.dataUrl)).blob();
      const arquivo = new File([blob], "imagem-importada", { type: resultado.mimeType });
      const imagemComprimida = await comprimirImagem(arquivo, medidas.w, medidas.h, medidas.mime);
      if (imagemComprimida.length > 700_000) {
        throw new Error("A imagem comprimida excede o limite de tamanho.");
      }
      onChange(imagemComprimida);
      setMostrarBusca(false);
      setResultados([]);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setImportando(null);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold">{label}</Label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}

      <div
        className={cn(
          "grid place-items-center overflow-hidden rounded-xl border border-border bg-muted/30",
          formato === "quadrado" ? "h-24 w-24" : "aspect-[3/1] w-full",
        )}
      >
        {value ? (
          <img src={value} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="px-2 text-center text-[11px] text-muted-foreground">Sem imagem</span>
        )}
      </div>

      {!disabled && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void escolher(e.target.files?.[0])}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading || buscando || importando !== null}
              onClick={() => inputRef.current?.click()}
              className="gap-1.5"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              {value ? "Trocar" : "Enviar imagem"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading || buscando || importando !== null}
              onClick={() => {
                setMostrarBusca((aberto) => !aberto);
                setErro(null);
              }}
              className="gap-1.5"
            >
              <Search className="h-3.5 w-3.5" /> Buscar na web
            </Button>
            {value && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading || buscando || importando !== null}
                onClick={() => {
                  setErro(null);
                  onChange("");
                }}
                className="gap-1.5 text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remover
              </Button>
            )}
          </div>
          {mostrarBusca && (
            <div className="space-y-3 rounded-xl border border-border p-3">
              <div className="flex gap-2">
                <input
                  type="search"
                  value={termoBusca}
                  onChange={(event) => setTermoBusca(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void buscar();
                    }
                  }}
                  placeholder="Ex.: quadra de vôlei"
                  aria-label="Buscar imagens"
                  className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                  disabled={buscando || importando !== null}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={buscando || importando !== null}
                  onClick={() => void buscar()}
                  className="gap-1.5"
                >
                  {buscando ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Buscar
                </Button>
              </div>
              {resultados.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {resultados.map((imagem) => (
                    <button
                      key={imagem.id}
                      type="button"
                      onClick={() => void importar(imagem)}
                      disabled={buscando || importando !== null}
                      title={`Importar: ${imagem.title}`}
                      className="relative aspect-video overflow-hidden rounded-md border border-border disabled:opacity-60"
                    >
                      <img
                        src={imagem.thumbnailUrl}
                        alt={imagem.title}
                        className="h-full w-full object-cover"
                      />
                      {imagem.source && (
                        <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-left text-[10px] text-white">
                          {imagem.source}
                        </span>
                      )}
                      {importando === imagem.id && (
                        <span className="absolute inset-0 grid place-items-center bg-background/70">
                          <Loader2 className="h-5 w-5 animate-spin" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Confirme a licença de uso antes de importar. Os resultados vêm de fontes permitidas.
              </p>
            </div>
          )}
        </div>
      )}
      {erro && <p className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}
