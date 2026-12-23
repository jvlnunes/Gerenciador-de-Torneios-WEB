import { Star } from "lucide-react";
import { cn } from "@/services/utils";

interface Props {
  valor: number | null | undefined;
  onChange?: (valor: number | null) => void;
  rotulo: string;
  tamanho?: "sm" | "md";
}

export function Estrelas({ valor, onChange, rotulo, tamanho = "md" }: Props) {
  const atual = valor ?? 0;
  const icone = tamanho === "sm" ? "h-3.5 w-3.5" : "h-7 w-7";
  const cor = (n: number) =>
    n <= atual
      ? "fill-amber-400 text-amber-400"
      : "text-muted-foreground/40";

  if (!onChange) {
    return (
      <span
        aria-label={`${rotulo}: ${atual} de 5`}
        className="inline-flex items-center gap-0.5"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={cn(icone, cor(n))} />
        ))}
      </span>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className="inline-flex items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={atual === n}
          aria-label={`${n} de 5`}
          onClick={() => onChange(atual === n ? null : n)}
          className="rounded p-0.5 transition-transform hover:scale-110"
        >
          <Star className={cn(icone, cor(n))} />
        </button>
      ))}
    </div>
  );
}
