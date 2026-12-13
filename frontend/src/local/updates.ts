import { servidor } from "./session";

export type Versao = { versionCode: number; versionName: string };
export function atualizacao(dados: Versao, instalada: number) {
  if (
    !Number.isSafeInteger(dados?.versionCode) ||
    dados.versionCode <= 0 ||
    typeof dados.versionName !== "string" ||
    !/^\d+\.\d+(?:\.\d+)?$/.test(dados.versionName)
  )
    throw Error("Versão inválida");
  if (dados.versionCode <= instalada) return null;
  return {
    nome: dados.versionName,
    url:
      "https://main.dardmtemzj1d9.amplifyapp.com/downloads/VolleyHub-" + dados.versionName + ".apk",
  };
}
let ultima: Promise<ReturnType<typeof atualizacao>> | undefined;
let expira = 0;
export function verificarVersao(forcar = false) {
  if (!ultima || forcar || Date.now() > expira) {
    expira = Date.now() + 60 * 60 * 1000;
    ultima = fetch(servidor + "/app/android", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    })
      .then(async (res) => {
        if (!res.ok) throw Error("Servidor indisponível");
        return atualizacao(await res.json(), Number(import.meta.env.VITE_ANDROID_CODE));
      })
      .catch((e) => {
        expira = Date.now() + 60000;
        throw e;
      });
  }
  return ultima;
}
