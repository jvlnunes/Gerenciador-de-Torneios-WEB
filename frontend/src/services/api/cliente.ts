import { chaveApp, consultarApp, limparCatalogo } from "./catalogo"
import { sessao, iniciar, sair, servidor } from "../../local/session"
import { AuthUser } from "./interfaces";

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
    getToken: () => local ? null : ls.get(TOKEN_KEY),

    getUser: (): AuthUser | null => {
        if(local) { const user=sessao()?.user; return user ? {...user,perfil:"GERENTE"} : null; }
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
export async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
    if (local && !path.startsWith("/auth/")) return (await import("../../local/repo")).localRequest<T>(path, opts);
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

    if (res.status === 204) return undefined as T;

    return res.json();
}