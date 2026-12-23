"""Verifica a consistência das saídas locais sem usar a rede."""
import unittest
from collections import defaultdict
from gerar_eventos_cbv import OUT, ler, classificar


class TestScout(unittest.TestCase):
    def test_ace(self):
        saque = dict(team='home', skill='S', effect='#')
        recepcao = dict(team='away', skill='R', effect='=')
        self.assertEqual(classificar(dict(point='home', plays=[saque, recepcao])), ('SAQUE', None, saque))

    def test_temporada(self):
        jogos = {p['externalId']: p for p in ler(OUT/'partidas.json') if p['status']=='FINALIZADA'}
        atletas = {(j['timeSlug'], j['codigoCbv']) for j in ler(OUT/'jogadores_cbv.json')}
        equipes = {(j['partidaExternalId'], j['timeSlug'], j['numeroCamisa']): j['codigoCbv']
                   for j in ler(OUT/'elencos_cbv.json')}
        ordens = defaultdict(int)
        placares = defaultdict(lambda: [0, 0])
        for p in ler(OUT/'eventos_cbv.json'):
            pid = p['partidaExternalId']
            ordens[pid] += 1
            self.assertEqual(ordens[pid], p['ordem'])
            placar = placares[pid, p['indiceSet']]
            placar[int(p['lado']=='VISITANTE')] += 1
            self.assertEqual(placar, [p['placarCasa'], p['placarVisitante']])
            self.assertIsNotNone(p['tipo'])
            if p['tipo'] != 'ERRO_ADVERSARIO':
                slug = p['timePontuadorSlug']
                self.assertIn((slug, p['jogadorCodigoCbv']), atletas)
                self.assertEqual(equipes[pid, slug, p['acaoDecisiva']['player']], p['jogadorCodigoCbv'])
        self.assertEqual(set(ordens), set(jogos))
        for pid, jogo in jogos.items():
            for i, parcial in enumerate(jogo['parciais']):
                self.assertEqual(placares[pid, i], list(map(int, parcial.split('-'))))
