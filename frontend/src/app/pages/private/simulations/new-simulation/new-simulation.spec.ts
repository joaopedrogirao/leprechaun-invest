import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { SimulacaoDetalhes } from '../../../../core/models/simulation.model';
import { Simulation } from '../../../../core/services/simulation';
import { NewSimulation } from './new-simulation';

describe('NewSimulation', () => {
  const resposta = { previaId: 'previa-1', projecaoMensal: [] } as unknown as SimulacaoDetalhes;
  let calculo: Subject<SimulacaoDetalhes>;
  let tela: NewSimulation;
  const calcularSimulacao = vi.fn(() => calculo);
  const confirmarPrevia = vi.fn(() => of(resposta));

  beforeEach(() => {
    calculo = new Subject();
    confirmarPrevia.mockClear();
    calcularSimulacao.mockClear();
    TestBed.configureTestingModule({ providers: [
      { provide: Simulation, useValue: { calcularSimulacao, confirmarPrevia } },
      { provide: Router, useValue: { navigate: vi.fn() } }
    ] });
    tela = TestBed.runInInjectionContext(() => new NewSimulation());
    tela.formSimulacao.patchValue({ nome: 'Plano', valorInicial: 1000, aporteMensal: 200,
      periodoMeses: 18, objetivo: 'LONGO_PRAZO', nivelRiscoDesejado: 'BAIXO' });
    tela.calcularSimulacao();
  });

  it('envia apenas a meta e invalida o resultado quando o prazo muda', () => {
    tela.selecionarModo(true);
    tela.calcularSimulacao();
    expect(calcularSimulacao).toHaveBeenCalledTimes(1);
    tela.formSimulacao.controls.valorMeta.setValue(20000);
    tela.calcularSimulacao();
    expect(calcularSimulacao).toHaveBeenLastCalledWith({ valorInicial: 1000, valorMeta: 20000,
      periodoMeses: 18, objetivo: 'LONGO_PRAZO', nivelRiscoDesejado: 'BAIXO' });
    calculo.next(resposta);
    expect(tela.resultado()).toBe(resposta);
    tela.formSimulacao.controls.periodoMeses.setValue(36);
    expect(tela.resultado()).toBeNull();
    tela.selecionarModo(false);
    tela.calcularSimulacao();
    expect(calcularSimulacao).toHaveBeenLastCalledWith({ valorInicial: 1000, aporteMensal: 200,
      periodoMeses: 36, objetivo: 'LONGO_PRAZO', nivelRiscoDesejado: 'BAIXO' });
  });

  it('invalida a prévia quando o aporte muda', () => {
    calculo.next(resposta);
    tela.formSimulacao.controls.aporteMensal.setValue(500);
    tela.salvarSimulacao();
    expect(tela.resultado()).toBeNull();
    expect(confirmarPrevia).not.toHaveBeenCalled();
  });

  it('descarta uma resposta que chega depois de uma edição', () => {
    tela.formSimulacao.controls.periodoMeses.setValue(6);
    calculo.next(resposta);
    expect(tela.resultado()).toBeNull();
  });

  it('usa a mesma prévia ao trocar apenas o nome', () => {
    calculo.next(resposta);
    tela.formSimulacao.controls.nome.setValue('Reserva');
    tela.salvarSimulacao();
    expect(confirmarPrevia).toHaveBeenCalledWith('previa-1', 'Reserva');
  });
});
