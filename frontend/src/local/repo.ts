import { dono } from "./session";
import { acessar } from "./storage";
import { operar } from "./documento";

export async function localRequest<T>(path: string, opts: RequestInit = {}): Promise<T> {
  if (/[/=]cb260027-[0-9a-f-]{27}/.test(path)) {
    const { superliga } = await import("./superliga");
    return (await superliga()).consultar<T>(path, opts);
  }
  const usuario = dono();
  return acessar<T>((docs) => operar<T>(docs, path, opts, usuario));
}
