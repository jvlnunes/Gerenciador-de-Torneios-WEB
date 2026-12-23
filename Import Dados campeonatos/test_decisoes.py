from collections import Counter
import unittest
from investigar_decisoes import analisar, OUT, ler


class TestDecisoes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.revisoes,cls.disciplina=analisar()

    def test_pdf(self):
        self.assertEqual(len(self.revisoes),410)
        self.assertEqual(Counter(d['confere'] for d in self.revisoes),{True:408,False:1,None:1})
        self.assertEqual([d['partidaCbvId'] for d in self.revisoes if d['confere'] is False],[2584896])
        self.assertEqual([d['partidaCbvId'] for d in self.revisoes if d['scout'] is None],[2584899])
        self.assertEqual(len({(d['partidaCbvId'],d['pdf']['numero']) for d in self.revisoes}),410)

    def test_hipoteses(self):
        pontos={(p['partidaCbvId'],p['ordem']):p for p in ler(OUT/'eventos_auditados_cbv.json')}
        causas=Counter()
        for d in self.revisoes:
            if (d['scout'] or {}).get('scoreChange')=='repeatLast':
                self.assertIsNone(d['ordemCandidata'])
            if d['hipoteseInfracao']:
                p=pontos[d['partidaCbvId'],d['ordemCandidata']]
                self.assertEqual(p['tipo'],'ERRO_ADVERSARIO')
                self.assertIsNone(p['infracaoRegulamentar'])
                self.assertEqual(d['resultado'],'right')
                causas[d['hipoteseInfracao']]+=1
        self.assertEqual(causas,dict(TOQUE_REDE=15,FALTA_LINHA_CENTRAL=3,FALTA_LINHA_ATAQUE=2))

    def test_disciplina(self):
        self.assertEqual(len(self.disciplina),48)
        self.assertEqual(sum(bool(d['sumula']) for d in self.disciplina),47)
        for d in self.disciplina:
            self.assertEqual(bool(d['sumula']),d['temSumula'])
            self.assertEqual(bool(d['ordemPonto']),d['scout'].get('type')=='penalty')
        self.assertEqual(sum(bool(d['participacoesPosteriores']) for d in self.disciplina),3)
