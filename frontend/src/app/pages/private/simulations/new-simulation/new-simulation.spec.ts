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
  const confirmarPrevia = vi.fn(() => of(resposta));

  beforeEach(() => {
    calculo = new Subject();
    confirmarPrevia.mockClear();
    TestBed.configureTestingModule({ providers: [
      { provide: Simulation, useValue: { calcularSimulacao: () => calculo, confirmarPrevia } },
      { provide: Router, useValue: { navigate: vi.fn() } }
    ] });
    tela = TestBed.runInInjectionContext(() => new NewSimulation());
    tela.formSimulacao.patchValue({ nome: 'Plano', valorInicial: 1000, aporteMensal: 200,
      periodoMeses: 18, objetivo: 'LONGO_PRAZO', nivelRiscoDesejado: 'BAIXO' });
    tela.calcularSimulacao();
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
