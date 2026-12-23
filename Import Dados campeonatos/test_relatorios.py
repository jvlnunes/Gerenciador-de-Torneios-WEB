"""Regressão do recorte de 61 partidas da Superliga A 2026/27."""
import unittest
from collections import Counter
from gerar_eventos_cbv import ler, OUT


class Conferencia(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.jogos = ler(OUT/'conferencia_relatorios_cbv.json')['jogos']
        cls.pontos = ler(OUT/'eventos_auditados_cbv.json')

    def test_parciais(self):
        self.assertEqual(len(self.jogos),61)
        self.assertEqual(sum(j['sumula'] for j in self.jogos),56)
        for j in self.jogos:
            if j['sumula']:
                self.assertEqual(j['parciaisSumula'], j['parciaisScout'])
            if j['partidaCbvId']==2584907:
                self.assertTrue(j['relatorioIncompativel'])
                self.assertFalse(j['comparacoes'])

    def test_comparacoes(self):
        checks = {(j['partidaCbvId'],*c['chave']): (c['pdf'],c['scout'])
                  for j in self.jogos for c in j['comparacoes']}
        self.assertEqual(len(checks),11162)
        self.assertEqual({k:v for k,v in checks.items() if v[0]!=v[1]},
                         {(2584912,'set','home',3,'ERRO_ADVERSARIO'):(8,7)})
        for p in self.pontos:
            for k in p['metricas']:
                self.assertIn((p['partidaCbvId'],*k),checks)

    def test_cartoes(self):
        self.assertEqual(len({(p['partidaExternalId'],p['ordem']) for p in self.pontos}),10651)
        self.assertEqual(Counter(p['tipo'] for p in self.pontos),
            dict(ATAQUE=5923,BLOQUEIO=1044,SAQUE=484,ERRO_ADVERSARIO=3192,CARTAO_ADVERSARIO=8))
        for p in self.pontos:
            if p['tipo']=='CARTAO_ADVERSARIO':
                self.assertEqual(p['sancao']['type'],'penalty')
                self.assertEqual(p['validacao'],'SUMULA')
                self.assertIsNone(p['responsavelErroCodigoCbv'])
                self.assertEqual(sum(p['penalidade']['antes'])+1, p['placarCasa']+p['placarVisitante'])
