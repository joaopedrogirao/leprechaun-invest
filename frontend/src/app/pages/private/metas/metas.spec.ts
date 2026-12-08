import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Acompanhamento, MetasService } from '../../../core/services/metas';
import { Simulation } from '../../../core/services/simulation';
import { Metas } from './metas';

describe('Metas', () => {
  const plano = { id: 7, nome: 'Viagem', inicio: '2026-01-01', prazo: '2026-04-01',
    inicial: 100, aporte: 100, taxa: 0, alvo: 500 };
  const detalhe: Acompanhamento = { plano, registros: [
    { mes: '2026-01-01', aporte: 50, saldo: 160 }, { mes: '2026-03-01', aporte: 10, saldo: 300 }
  ], trajetoria: [100, 200, 300, 400, 500], mesAtual: '2026-03-01', saldoAtual: 300,
    aporteAtual: 10, aporteNecessario: 200, previsao: null, mesesRestantes: 1 };
  const registrar = vi.fn(() => of(detalhe));
  let tela: Metas;
  beforeEach(() => {
    registrar.mockClear();
    TestBed.configureTestingModule({ providers: [
      { provide: MetasService, useValue: { listar: () => of([plano]), detalhes: () => of(detalhe), registrar } },
      { provide: Simulation, useValue: {} }, { provide: Router, useValue: {} },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } }
    ] });
    tela = TestBed.runInInjectionContext(() => new Metas());
    tela.ngOnInit();
  });

  it('mantém lacunas no gráfico e calcula a variação apenas com saldos consecutivos', () => {
    expect(tela.grafico().datasets[1].data).toEqual([100, 160, null, 300, null]);
    expect(tela.historico().map(r => r.variacao)).toEqual([10, null]);
  });

  it('preenche um mês existente para corrigir o registro', () => {
    tela.mes = '2026-01';
    tela.preencherRegistro();
    expect(tela.saldo).toBe(160);
    tela.aporte = 75;
    tela.registrar();
    expect(registrar).toHaveBeenCalledWith(7, { mes: '2026-01', saldo: 160, aporte: 75 });
  });
});
