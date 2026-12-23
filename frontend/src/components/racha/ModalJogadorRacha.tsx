import { useState } from "react";
import api from "@/services/api";
import type { JogadorRacha } from "@/services/api/interfaces";
import { POSICOES_RACHA } from "@/services/api/types";
import { ModalShell } from "@/components/ui/modal-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Estrelas } from "@/components/racha/Estrelas";
import { AlertCircle, Loader2, X } from "lucide-react";

interface Props {
  faseId: string;
  jogador?: JogadorRacha;
  categoriaEspecial: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ModalJogadorRacha({ faseId, jogador, categoriaEspecial, onClose, onSaved }: Props) {
  const [nome, setNome] = useState(jogador?.nome ?? "");
  const [posicao, setPosicao] = useState(jogador?.posicao ?? "");
  const [categoria, setCategoria] = useState(jogador?.categoria ?? "");
  const [ofensiva, setOfensiva] = useState<number | null>(jogador?.notaOfensiva ?? null);
  const [defensiva, setDefensiva] = useState<number | null>(jogador?.notaDefensiva ?? null);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const salvar = async () => {
    if (nome.trim().length < 2) {
      setErro("Informe o nome do jogador.");
      return;
    }
    const dados = {
      nome: nome.trim(),
      posicao: posicao || null,
      categoria: categoriaEspecial ? categoria.trim() || null : null,
      notaOfensiva: ofensiva,
      notaDefensiva: defensiva,
    };
    setSaving(true);
    setErro(null);
    try {
      if (jogador) await api.fases.atualizarJogadorRacha(faseId, jogador.id, dados);
      else await api.fases.adicionarJogadoresRacha(faseId, [dados]);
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
      contentClassName="w-full max-w-md space-y-5 rounded-2xl border bg-background p-6 shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">
          {jogador ? "Editar jogador" : "Novo jogador"}
        </h2>
        <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium">Nome *</label>
        <Input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus maxLength={80} />
      </div>

      <div className={categoriaEspecial ? "grid grid-cols-2 gap-3" : "grid gap-3"}>
        <div className="space-y-1">
          <label className="text-sm font-medium">Posição</label>
          <select
            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
            value={posicao}
            onChange={(e) => setPosicao(e.target.value)}
          >
            <option value="">Sem posição</option>
            {POSICOES_RACHA.map((posicaoItem) => (
              <option key={posicaoItem} value={posicaoItem}>
                {posicaoItem}
              </option>
            ))}
          </select>
        </div>
        {categoriaEspecial && (
          <div className="space-y-1">
            <label className="text-sm font-medium">{categoriaEspecial}</label>
            <Input
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              maxLength={40}
            />
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-xl border p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Defensiva</span>
          <Estrelas valor={defensiva} onChange={setDefensiva} rotulo="Nota defensiva" />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Ofensiva</span>
          <Estrelas valor={ofensiva} onChange={setOfensiva} rotulo="Nota ofensiva" />
        </div>
        <p className="text-xs text-muted-foreground">Clique na estrela atual para zerar a nota.</p>
      </div>

      {erro && (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {erro}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={salvar} disabled={saving} className="gap-2">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
        </Button>
      </div>
    </ModalShell>
  );
}
