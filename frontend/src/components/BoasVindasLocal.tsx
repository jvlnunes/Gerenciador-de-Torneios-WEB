import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { visitante } from "@/local/session";

const RECURSOS = [
  "Escalacao arrastando jogadores na quadra",
  "Placar, sets e substituicoes ao vivo",
  "Classificacao e estatisticas automaticas",
  "Funciona sem internet",
];

export function BoasVindasLocal() {
  const navigate = useNavigate();
  return (
    <div className="flex h-full overflow-y-auto flex-col items-center justify-center gap-6 bg-background p-6 text-center">
      <img src="/volleyhub-icon.png" alt="" className="h-20 w-20 rounded-2xl" />
      <div>
        <h1 className="font-display text-4xl font-black text-foreground">
          <span className="text-primary">Volley</span>
          <span className="text-accent">hub</span>
        </h1>
        <p className="mt-2 text-muted-foreground">
          Gerencie torneios de volei e registre cada ponto em tempo real.
        </p>
      </div>
      <ul className="w-full max-w-sm space-y-2 text-left text-sm text-foreground">
        {RECURSOS.map((r) => (
          <li key={r} className="rounded-lg border border-border bg-card px-4 py-2.5">{r}</li>
        ))}
      </ul>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Button className="h-12" onClick={() => navigate("/login")}>Entrar</Button>
        <Button
          variant="outline"
          className="h-12"
          onClick={() => {
            visitante();
            navigate("/torneios", { replace: true });
          }}
        >
          Continuar como convidado
        </Button>
      </div>
    </div>
  );
}
