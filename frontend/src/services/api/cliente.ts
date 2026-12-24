import { chaveApp, consultarApp, limparCatalogo } from "./catalogo"
import { sessao, iniciar, sair, servidor } from "../../local/session"
import { AuthUser } from "./interfaces";
import { caminhoPublico, marcarRemotos } from "./publicos"

export const API_URL = (import.meta.env.VITE_API_URL as string) || "http://localhost:3000";
// export const API_URL = (import.meta.env.VITE_API_URL as string) || "http://192.168.18.5:3000";

export const local = import.meta.env.VITE_MODE === "local";
const TOKEN_KEY = "vb_token";
const USER_KEY = "vb_user";

const isBrowser = typeof window !== "undefined";

const ls = {
    get: (k: string) => {
        try {
            return isBrowser ? localStorage.getItem(k) : null;
        } catch {
            return null;
        }
    },
    set: (k: string, v: string) => {
        try {
            if (isBrowser) localStorage.setItem(k, v);
        } catch { }
    },
    del: (k: string) => {
        try {
            if (isBrowser) localStorage.removeItem(k);
        } catch { }
    },
};

/* ── Gestão de Sessão e Estado de Autenticação ─────────────────── */
export const auth = {
    getToken: () => local ? (sessao()?.token ?? null) : ls.get(TOKEN_KEY),

    getUser: (): AuthUser | null => {
        if(local) { const user=sessao()?.user; return user ? {...user,perfil:user.perfil==="ADMIN" ? "ADMIN" : "GERENTE"} : null; }
        try {
            return JSON.parse(ls.get(USER_KEY) ?? "null");
        } catch {
            return null;
        }
    },

    setSession: (token: string, user: AuthUser) => {
        if(local) return iniciar(user,token);
        ls.set(TOKEN_KEY, token);
        ls.set(USER_KEY, JSON.stringify(user));
        if (isBrowser) window.dispatchEvent(new Event("auth-change"));
    },

    clear: () => {
        if(local) return sair();
        limparCatalogo();
        ls.del(TOKEN_KEY);
        ls.del(USER_KEY);
        if (isBrowser) window.dispatchEvent(new Event("auth-change"));
    },
};

/* ── Intercetor HTTP Genérico (Request Helper) ────────────────── */
export async function request<T>(path: string, opts: RequestInit = {}, administracao = false): Promise<T> {
    if (administracao && auth.getUser()?.perfil !== "ADMIN") throw Error("Acesso restrito aos administradores.");
    const documentoPublico = path.match(/(?:\/|torneioId=)pub-([a-f0-9]{32})-/)
    if(documentoPublico) return consultarApp<T>(documentoPublico[1],path,opts,"",request,true)
    const remotoId = path==="/times" && opts.body && String(JSON.parse(String(opts.body)).torneioId).startsWith("web-")
    const remoto = local && (path === "/torneios/publicos" || path.startsWith("/offline/torneios/publicos/") || caminhoPublico(path) !== path || remotoId)
    if (remoto) {
        const rota = caminhoPublico(path)
        const escrita = (opts.method ?? "GET") !== "GET"
        const sess = sessao()
        if (escrita && (sess?.user.perfil !== "ADMIN" || !/^\/(times(?:\/|$)|partidas\/[^/]+\/escalacao$)/.test(rota)))
            throw Error("Torneio público somente para consulta")
        if (!servidor) throw Error("Servidor indisponível")
        const body = opts.body ? JSON.stringify(JSON.parse(String(opts.body)), (k,v) =>
            typeof v==="string" && /^web-[a-f0-9-]{36}$/.test(v) && (k==="id" || k.endsWith("Id") || /^\d+$/.test(k)) ? v.slice(4) : v) : undefined
        const resposta = await fetch(servidor + rota, {...opts, body, cache:"no-store",
            headers: escrita ? {"Content-Type":"application/json", Authorization:"Bearer "+sess?.token} : {} })
        if (!resposta.ok) {
            const erro = await resposta.json().catch(()=>null)
            throw Error(erro?.message || "Não foi possível consultar o torneio público")
        }
        if (resposta.status===204) return undefined as T
        const dados = await resposta.json()
        if (rota.startsWith("/times") && !rota.includes("/jogadores")) {
            const { guardarEquipes } = await import("../../local/equipesSuperliga")
            await guardarEquipes(dados).catch(()=>{})
        }
        return rota.startsWith("/offline/torneios/publicos/") ? dados : marcarRemotos(dados)
    }
    if (local && !administracao && !path.startsWith("/auth/") && !path.startsWith("/usuarios/me"))
        return (await import("../../local/repo")).localRequest<T>(path, opts);
    if(local && !servidor) throw Error("Servidor ainda não configurado. Use o modo visitante.");
    const token = auth.getToken();
    const chave=!local && chaveApp(path,opts)
    if(chave){
        const usuario=auth.getUser()
        if(!usuario||!token)throw Error("Entre para acessar este torneio")
        return consultarApp<T>(chave,path,opts,usuario.id,request)
    }

    const res = await fetch(`${local?servidor:API_URL}${path}`, {
        ...opts,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(opts.headers ?? {}),
        },
    });

    // Tratamento unificado de erros HTTP
    if (!res.ok) {
        const errorText = await res.text().catch(() => "");
        let mensagem = errorText || `HTTP ${res.status}`;

        try {
            const errorJson = JSON.parse(errorText);
            if (errorJson?.message) {
                mensagem = Array.isArray(errorJson.message)
                    ? errorJson.message.join(", ")
                    : errorJson.message;
            }
        } catch {}

        throw new Error(mensagem);
    }

    // O Nest pode enviar 200 sem corpo quando ainda não há regras salvas.
    if (path === "/usuarios/me/ultimas-regras" && (opts.method ?? "GET") === "GET") {
        const corpo = await res.text();
        return corpo.trim() ? JSON.parse(corpo) : null as T;
    }
    if (res.status === 204) return undefined as T;

    return res.json();
}
