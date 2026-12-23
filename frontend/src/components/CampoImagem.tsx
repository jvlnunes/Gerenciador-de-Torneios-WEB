import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/services/utils";
import { comprimirImagem } from "@/services/imagem";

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
              disabled={loading}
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
            {value && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={loading}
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
        </div>
      )}
      {erro && <p className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}
