import { request, auth } from "./cliente";
import { AuthUser } from "./interfaces";

export const authApi = {
  login: async (login: string, senha: string) => {
    const data = await request<{ token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        ...(login.includes("@") ? { email: login } : { username: login }),
        password: senha,
      }),
    });

    auth.setSession(data.token, data.user);
    return data;
  },

  register: async (username: string, email: string, senha: string) => {
    return request<AuthUser>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email: email.trim() || undefined, password: senha }),
    });
  },

  logout: () => {
    auth.clear();
  },
};
