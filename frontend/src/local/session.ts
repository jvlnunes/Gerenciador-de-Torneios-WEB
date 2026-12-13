import type { AuthUser } from "../services/api/interfaces";
import { Capacitor } from "@capacitor/core";
const chave = "volleyhub.offline.sessao";
type Sessao = { user: AuthUser; token: string };
const chaveServidor = "volleyhub.offline.servidor";
export const servidor = (
  (Capacitor.isNativePlatform() && import.meta.env.VITE_ANDROID_API_URL) ||
  import.meta.env.VITE_API_URL ||
  (Capacitor.isNativePlatform()
    ? (localStorage.getItem(chaveServidor) ?? "")
    : "http://localhost:3000")
).replace(/\/+$/, "");
export function configurarServidor(endereco: string) {
  const url = new URL(endereco.trim());
  if (
    servidor ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error("Informe a URL HTTPS da API");
  localStorage.setItem(chaveServidor, url.href);
  location.reload();
}
export function sessao(): Sessao | null {
  if (typeof window === "undefined") return null;
  return JSON.parse(localStorage.getItem(chave) ?? "null");
}
export function dono() {
  return sessao()?.user.id ?? "local";
}
export function iniciar(user: AuthUser, token: string) {
  localStorage.setItem(chave, JSON.stringify({ user, token }));
  window.dispatchEvent(new Event("auth-change"));
}
export function visitante() {
  const key = "volleyhub.offline.visitante";
  const token =
    localStorage.getItem(key) ??
    Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
  localStorage.setItem(key, token);
  iniciar({ id: "local", nome: "Visitante", email: "", perfil: "GERENTE" }, token);
}
export function sair() {
  localStorage.removeItem(chave);
  window.dispatchEvent(new Event("auth-change"));
}
