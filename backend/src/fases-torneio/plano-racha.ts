import { gerarCoringas, montarTimes, type CriterioEquilibrio } from './sorteio-racha';

type Entrada = {
  id: string;
  nome: string;
  posicao?: string | null;
  categoria?: string | null;
  notaOfensiva?: number | null;
  notaDefensiva?: number | null;
  coringa?: boolean;
  timeId?: string | null;
};
type Config = {
  modoFormacaoTimes: string;
  jogadoresPorTime: number;
  equilibrios: CriterioEquilibrio[];
  rotuloCategoria?: string | null;
};

// A mesma semente e o mesmo elenco devem reproduzir a composição aprovada.
function aleatorio(semente: number) {
  return () => {
    let n = (semente += 0x6d2b79f5);
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function planejar(config: Config, elenco: Entrada[], quantidade: number,
  semente = Math.floor(Math.random() * 4294967296)) {
  if (config.modoFormacaoTimes !== 'SORTEIO') throw Error('Selecione a formação por sorteio.');
  if (config.equilibrios.includes('CATEGORIA') && !config.rotuloCategoria?.trim())
    throw Error('Defina o nome da categoria especial.');
  const tamanho = config.jogadoresPorTime;
  if (!Number.isInteger(quantidade) || quantidade < 2 || quantidade > 32)
    throw Error('Informe entre 2 e 32 times.');
  if (!Number.isInteger(tamanho) || tamanho < 1 || tamanho > 12) throw Error('Tamanho de equipe inválido.');
  const reais = elenco.filter(j => !j.coringa && !j.timeId)
    .sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map(j => ({id:j.id, nome:j.nome, posicao:j.posicao ?? null, categoria:j.categoria ?? null,
      notaOfensiva:j.notaOfensiva ?? null, notaDefensiva:j.notaDefensiva ?? null, coringa:false}));
  if (!reais.length) throw Error('Cadastre jogadores disponíveis para sortear.');
  const proximo = aleatorio(semente);
  const extras = gerarCoringas(reais, Math.max(0, quantidade*tamanho-reais.length), 0, proximo)
    .map((j,i) => ({...j, id:'coringa:'+i, categoria:null}));
  const todos = [...reais,...extras];
  const resultado = montarTimes(todos.map(j=>({...j, forca:(j.notaOfensiva??0)+(j.notaDefensiva??0)})),
    quantidade,tamanho,config.equilibrios,proximo);
  const mapa = new Map(todos.map(({id,nome,posicao,coringa})=>[id,{id,nome,posicao,coringa}]));
  const pessoa = (id:string) => mapa.get(id)!;
  const plano = {
    semente,
    times: resultado.times.map((ids,i)=>({nome:'Time '+(i+1),jogadores:ids.map(pessoa)})),
    banco: resultado.banco.map(pessoa),
    coringas: extras.length,
  };
  return {plano,extras};
}
export type PlanoSorteio = ReturnType<typeof planejar>['plano'];

export function validarPlano(config:Config, elenco:Entrada[], recebido:PlanoSorteio) {
  const erro = 'O elenco ou o sorteio mudou. Gere uma nova prévia.';
  if (!Number.isInteger(recebido?.semente) || !Array.isArray(recebido.times)) throw Error(erro);
  const atual = planejar(config,elenco,recebido.times.length,recebido.semente);
  if (JSON.stringify(atual.plano)!==JSON.stringify(recebido)) throw Error(erro);
  return atual;
}
