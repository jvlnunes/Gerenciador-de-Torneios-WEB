import { expect, it } from "vitest"
import { formatarEndereco } from "../services/endereco"

it("mantém logradouro e número mesmo sem bairro", () => {
  expect(formatarEndereco({road:"Rua Azul",house_number:"10",town:"Santos","ISO3166-2-lvl4":"BR-SP"}))
    .toBe("Rua Azul, 10, Santos, SP")
  expect(formatarEndereco({pedestrian:"Praça Central", city:"Recife"})).toBe("Praça Central, Recife")
})

it("não usa coordenadas nem a cidade sozinha quando falta o logradouro", () => {
  expect(formatarEndereco({city:"Recife",lat:"-8",lon:"-34"})).toBe("")
  expect(formatarEndereco()).toBe("")
})
