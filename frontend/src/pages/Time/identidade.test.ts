import { expect, it } from "vitest"
import { alteracoesIdentidade } from "./identidade"

const time = {
  id: "1", torneioId: "2", nome: "Saneago Goiás Vôlei",
  logoUrl: "/superliga/goias-ec.png", corPrimaria: "#374df5",
}

it("envia só a cor editada, preservando o escudo importado e os campos vazios", () => {
  expect(alteracoesIdentidade(time, {
    nome: time.nome, logoUrl: time.logoUrl, bannerUrl: "", email: "",
    corPrimaria: "#005522", corSecundaria: "#ffffff",
  })).toEqual({ corPrimaria: "#005522" })
})

it("distingue uma imagem mantida, substituída e removida", () => {
  expect(alteracoesIdentidade(time, { logoUrl: time.logoUrl })).toEqual({})
  const logoUrl = "https://example.org/escudo.png"
  expect(alteracoesIdentidade(time, { logoUrl })).toEqual({ logoUrl })
  expect(alteracoesIdentidade(time, { logoUrl: "" })).toEqual({ logoUrl: null })
})
