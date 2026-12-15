"""Executar na VM, com o Funnel desligado e a API ativa."""
import json
import os
import secrets
import subprocess
import urllib.request
from pathlib import Path


def chamar(rota, dados, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(
        "http://127.0.0.1:3000" + rota, json.dumps(dados).encode(),
        headers, method="PUT" if token else "POST")
    with urllib.request.urlopen(req, timeout=15) as resposta:
        return json.load(resposta)


def main():
    os.chdir(Path(__file__).resolve().parent)
    os.umask(0o077)
    arquivo = Path(".env")
    linhas = arquivo.read_text().splitlines()
    env = dict(l.split("=", 1) for l in linhas if "=" in l)
    email = env["ADMIN_EMAIL"]

    def login(senha):
        resposta = chamar("/auth/login", {"email": email, "password": senha})
        if resposta["user"]["perfil"] != "ADMIN":
            raise SystemExit("Perfil inesperado. Confira o administrador.")
        return resposta

    pendente = Path(".rotacao-pendente")
    if not pendente.exists():
        login(env["ADMIN_PASSWORD"])
        with pendente.open("x") as destino:
            destino.write(secrets.token_hex(24))
    nova = pendente.read_text().strip()
    if len(nova) != 48:
        raise SystemExit("Arquivo de rotação inválido.")
    try:
        atual = login(nova)
    except urllib.error.HTTPError as erro:
        if erro.code != 401:
            raise
        atual = login(env["ADMIN_PASSWORD"])
        chamar("/usuarios/" + atual["user"]["id"], {"senha": nova}, atual["token"])
        login(nova)
    env["JWT_SECRET"] = secrets.token_hex(48)
    env["ADMIN_PASSWORD"] = secrets.token_hex(32)
    temporario = Path(".env.rotacao")
    with temporario.open("w") as destino:
        for linha in linhas:
            chave = linha.partition("=")[0]
            print(chave + "=" + env[chave] if chave in ("JWT_SECRET", "ADMIN_PASSWORD")
                  else linha, file=destino)
    temporario.replace(arquivo)
    subprocess.run(["sudo", "docker", "compose", "up", "-d", "--force-recreate",
                    "--no-deps", "--wait", "api"], check=True)
    login(nova)
    print("Login validado. Salve a senha em um gerenciador e remova .rotacao-pendente.")


if __name__ == "__main__":
    main()
