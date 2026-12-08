import { TestBed } from '@angular/core/testing';
import { ComparacaoService, CenarioComparado } from '../../../core/services/comparacao.service';
import { CompareScenarios } from './compare-scenarios';

describe('CompareScenarios', () => {
  it('alinha os saldos ao mês zero e ao último mês de cada cenário', () => {
    TestBed.configureTestingModule({ providers: [{ provide: ComparacaoService, useValue: {} }] });
    const tela = TestBed.runInInjectionContext(() => new CompareScenarios());
    const prazos = [6, 18];
    tela.cenarios.set(prazos.map(id => ({ id, valorInicial: 100 } as CenarioComparado)));
    tela.atualizarGrafico(prazos.map(prazo => ({
      simulacaoId: prazo, nome: String(prazo),
      pontos: Array.from({ length: prazo }, (_, i) => ({ mes: i + 1, saldoFinal: 101 + i }))
    })));
    const { labels, datasets } = tela.lineChartData();
    expect(labels?.[18]).toBe('Mês 18');
    expect(datasets[0].data[0]).toBe(100);
    expect(datasets[0].data[6]).toBe(106);
    expect(datasets[0].data[7]).toBeNull();
    expect(datasets[1].data[18]).toBe(118);
  });
});
