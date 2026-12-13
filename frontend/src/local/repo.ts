import { dono } from "./session";
import { acessar } from "./storage";
import { operar } from "./documento";

export function localRequest<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const usuario = dono();
  return acessar<T>((docs) => operar<T>(docs, path, opts, usuario));
}
