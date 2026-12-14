import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { ModalShell } from "@/components/ui/modal-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/services/utils";
import api from "@/services/api";
import type { Jogador } from "@/services/api/interfaces";

const POSICOES = [
  { id: "Levantador", icon: "🙌" },
  { id: "Ponteiro", icon: "⚡" },
  { id: "Oposto", icon: "🎯" },
  { id: "Central", icon: "🧱" },
  { id: "Libero", icon: "🛡️" },
  { id: "Outro", icon: "❔" },
];

interface Props {
  teamId: string;
  jogador?: Jogador;
  sugestaoNumero: number;
  onSaved: (jogador: Jogador, novo: boolean) => void;
  onClose: () => void;
  onDelete?: () => void;
}

export function ModalJogador({
  teamId,
  jogador,
  sugestaoNumero,
  onSaved,
  onClose,
  onDelete,
}: Props) {
  const [nome, setNome] = useState(jogador?.nome ?? "");
  const [numero, setNumero] = useState(String(jogador?.numeroCamisa ?? sugestaoNumero));
  const [posicao, setPosicao] = useState<string | undefined>(jogador?.posicao);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const salvar = async () => {
    if (nome.trim().length < 2) {
      setError("Informe o nome do jogador");
      return;
    }
    setSaving(true);
    setError(null);
    const dados = {
      nome: nome.trim(),
      numeroCamisa: numero ? Number(numero) : undefined,
      posicao,
    };
    try {
      const salvo = jogador
        ? await api.times.atualizarJogador(teamId, jogador.id, dados)
        : await api.times.adicionarJogador(teamId, dados);
      onSaved(salvo, !jogador);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      align="end"
      backdropClassName="bg-black/60 sm:items-center"
      contentClassName="sm:max-w-md bg-background sm:rounded-2xl rounded-t-3xl max-h-[90dvh] overflow-y-auto p-5 space-y-5 shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-foreground">
          {jogador ? "Editar jogador" : "Novo jogador"}
        </h2>
        <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Nome</label>
          <Input
            autoFocus
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome do jogador"
            className="h-11"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-foreground">Nº</label>
          <Input
            type="number"
            inputMode="numeric"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            className="h-11 text-center"
          />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-foreground">Posicao principal</p>
        <div className="grid grid-cols-3 gap-2">
          {POSICOES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPosicao(p.id)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl border-2 py-3 transition-all",
                posicao === p.id
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              <span className="text-2xl">{p.icon}</span>
              <span className="text-xs font-semibold text-foreground">{p.id}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {jogador && onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="w-full py-2 text-sm font-semibold text-destructive hover:underline"
        >
          Excluir jogador
        </button>
      )}

      <div className="flex gap-3">
        <Button variant="outline" onClick={onClose} className="h-11 flex-1">
          Cancelar
        </Button>
        <Button onClick={salvar} disabled={saving} className="h-11 flex-1 gap-2 font-semibold">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Salvar
        </Button>
      </div>
    </ModalShell>
  );
}
