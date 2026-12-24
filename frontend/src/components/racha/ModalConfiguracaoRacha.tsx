import { useState } from "react";
import api from "@/services/api";
import type { ConfiguracaoRacha } from "@/services/api/interfaces";
import type {
  CriterioEquilibrio,
  ModoFormacaoTimes,
  ModoGeracaoPartidas,
} from "@/services/api/types";
import { ModalShell } from "@/components/ui/modal-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/services/utils";
import { AlertCircle, Loader2, X } from "lucide-react";

const chip = (ativo: boolean) =>
  cn(
    "flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-all",
    ativo ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
  );

const EQUILIBRIOS: {
  value: CriterioEquilibrio;
  label: string;
  desc: string;
}[] = [
  {
    value: "POSICAO",
    label: "Posição",
    desc: "Ex.: ao menos um levantador em cada time.",
  },
  {
    value: "NOTA",
    label: "Nota",
    desc: "Soma das notas parecida entre os times.",
  },
];

interface Props {
  faseId: string;
  config: ConfiguracaoRacha;
  onClose: () => void;
  onSaved: () => void;
}

export function ModalConfiguracaoRacha({ faseId, config, onClose, onSaved }: Props) {
  const [modoFormacaoTimes, setModoFormacaoTimes] = useState<ModoFormacaoTimes>(
    config.modoFormacaoTimes,
  );
  const [equilibrios, setEquilibrios] = useState<CriterioEquilibrio[]>(config.equilibrios ?? []);
  const [rotuloCategoria, setRotuloCategoria] = useState(config.rotuloCategoria ?? "");
  const [modoGeracaoPartidas, setModoGeracaoPartidas] = useState<ModoGeracaoPartidas>(
    config.modoGeracaoPartidas,
  );
  const [jogadoresPorTime, setJogadoresPorTime] = useState(String(config.jogadoresPorTime));
  const [vitorias, setVitorias] = useState(String(config.vitoriasSeguidasParaSair));
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const toggle = (criterio: CriterioEquilibrio) =>
    setEquilibrios((atual) =>
      atual.includes(criterio) ? atual.filter((item) => item !== criterio) : [...atual, criterio],
    );

  const usaCategoria = modoFormacaoTimes === "SORTEIO" && equilibrios.includes("CATEGORIA");

  const salvar = async () => {
    const jpt = Number(jogadoresPorTime);
    const vit = Number(vitorias);
    if (!Number.isInteger(jpt) || jpt < 1 || jpt > 12) {
      setErro("Informe de 1 a 12 jogadores por time.");
      return;
    }
    if (modoGeracaoPartidas === "AUTOMATICO" && (!Number.isInteger(vit) || vit < 1)) {
      setErro("Vitórias seguidas para sair deve ser um inteiro maior que zero.");
      return;
    }
    if (usaCategoria && !rotuloCategoria.trim()) {
      setErro("Informe o nome do campo de categoria.");
      return;
    }

    setSaving(true);
    setErro(null);
    try {
      await api.fases.atualizarConfiguracaoRacha(faseId, {
        modoFormacaoTimes,
        equilibrios: modoFormacaoTimes === "SORTEIO" ? equilibrios : [],
        rotuloCategoria: usaCategoria ? rotuloCategoria.trim() : null,
        modoGeracaoPartidas,
        jogadoresPorTime: jpt,
        vitoriasSeguidasParaSair: vit,
        configurada: true,
      });
      onSaved();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="bg-black/60 p-4"
      contentClassName="max-h-[90dvh] w-full max-w-xl space-y-6 overflow-y-auto rounded-2xl border bg-background p-6 shadow-2xl"
    >
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Configurar racha</h2>
          <p className="text-sm text-muted-foreground">
            Defina como os times e as partidas serão montados.
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      <section className="space-y-2">
        <p className="text-sm font-semibold">1. Formação dos times</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={chip(modoFormacaoTimes === "MANUAL")}
            onClick={() => setModoFormacaoTimes("MANUAL")}
          >
            <span className="text-sm font-bold">Manual</span>
            <span className="text-xs text-muted-foreground">
              Você escolhe o time de cada jogador.
            </span>
          </button>
          <button
            type="button"
            className={chip(modoFormacaoTimes === "SORTEIO")}
            onClick={() => setModoFormacaoTimes("SORTEIO")}
          >
            <span className="text-sm font-bold">Sorteio</span>
            <span className="text-xs text-muted-foreground">
              O sistema monta os times pelos critérios abaixo.
            </span>
          </button>
        </div>

        {modoFormacaoTimes === "SORTEIO" && (
          <div className="space-y-3 pt-2">
            <p className="text-xs text-muted-foreground">
              Sem critérios, o sorteio é aleatório. Combinados, a prioridade é posição, depois
              categoria e depois nota.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {EQUILIBRIOS.map((criterio) => (
                <button
                  key={criterio.value}
                  type="button"
                  className={chip(equilibrios.includes(criterio.value))}
                  onClick={() => toggle(criterio.value)}
                >
                  <span className="text-sm font-bold">{criterio.label}</span>
                  <span className="text-xs text-muted-foreground">{criterio.desc}</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={usaCategoria} onChange={() => toggle("CATEGORIA")} />
              Categoria especial
            </label>
            {usaCategoria && (
              <div className="space-y-1">
                <label className="text-sm font-medium">Nome da categoria especial</label>
                <Input
                  value={rotuloCategoria}
                  onChange={(e) => setRotuloCategoria(e.target.value)}
                  placeholder="Ex.: Gênero, faixa etária, nível"
                  maxLength={40}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <p className="text-sm font-semibold">2. Jogadores por time</p>
        <Input
          type="number"
          min={1}
          className="w-28"
          max={12}
          value={jogadoresPorTime}
          onChange={(e) => setJogadoresPorTime(e.target.value)}
        />
      </section>

      <section className="space-y-2">
        <p className="text-sm font-semibold">3. Geração de partidas</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={chip(modoGeracaoPartidas === "MANUAL")}
            onClick={() => setModoGeracaoPartidas("MANUAL")}
          >
            <span className="text-sm font-bold">Manual</span>
            <span className="text-xs text-muted-foreground">Você cria cada confronto.</span>
          </button>
          <button
            type="button"
            className={chip(modoGeracaoPartidas === "AUTOMATICO")}
            onClick={() => setModoGeracaoPartidas("AUTOMATICO")}
          >
            <span className="text-sm font-bold">Automático (rei da quadra)</span>
            <span className="text-xs text-muted-foreground">
              Cada partida finalizada gera a próxima.
            </span>
          </button>
        </div>
        {modoGeracaoPartidas === "AUTOMATICO" && (
          <div className="space-y-1 pt-2">
            <label className="text-sm font-medium">Vitórias seguidas para sair</label>
            <Input
              type="number"
              min={1}
              className="w-28"
              value={vitorias}
              onChange={(e) => setVitorias(e.target.value)}
            />
          </div>
        )}
      </section>

      {config.equilibrios.includes("CATEGORIA") && !usaCategoria && (
        <p className="text-sm text-destructive">
          Salvar sem a categoria especial apagará as categorias dos jogadores.
        </p>
      )}
      {erro && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {erro}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
        <Button onClick={salvar} disabled={saving} className="gap-2">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar e continuar
        </Button>
      </div>
    </ModalShell>
  );
}
