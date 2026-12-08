import { Component, inject, signal  } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ChartConfiguration, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';


import { Simulation } from '../../../../core/services/simulation';
import { SimulacaoCalculoRequest, SimulacaoDetalhes } from '../../../../core/models/simulation.model';


@Component({
  selector: 'app-new-simulation',
  imports: [CommonModule, ReactiveFormsModule, BaseChartDirective],
  templateUrl: './new-simulation.html',
  styleUrl: './new-simulation.scss',
})
export class NewSimulation {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private simulacaoService = inject(Simulation);


  resultado = signal<SimulacaoDetalhes | null>(null);

  calculando = signal(false);
  salvando = signal(false);

  erro = signal('');
  sucesso = signal('');

  formSimulacao = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    valorInicial: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    aporteMensal: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    periodoMeses: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    objetivo: ['', Validators.required],
    nivelRiscoDesejado: ['', Validators.required],
  });

  private versao = 0;

  constructor() {
    const { nome, ...camposDeCalculo } = this.formSimulacao.controls;
    const controles: AbstractControl[] = Object.values(camposDeCalculo);
    for (const campo of controles) {
      campo.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        this.versao++;
        if (this.resultado() || this.calculando()) {
          this.erro.set('Os dados mudaram. Calcule novamente para salvar a projeção.');
        }
        this.resultado.set(null);
        this.calculando.set(false);
      });
    }
  }

  calcularSimulacao(): void {
    if (this.camposDeCalculoInvalidos()) {
      this.erro.set('Preencha valor inicial, aporte mensal, prazo, objetivo e risco antes de calcular.');
      return;
    }

    this.erro.set('');
    this.sucesso.set('');
    this.calculando.set(true);

    const dados: SimulacaoCalculoRequest = this.montarRequestCalculo();

    const versao = ++this.versao;
    this.resultado.set(null);

    this.simulacaoService.calcularSimulacao(dados).subscribe({
      next: (resposta) => {
        if (versao !== this.versao) return;
        this.resultado.set(resposta);
        this.atualizarGrafico();
        this.calculando.set(false);
      },
      error: (erro) => {
        if (versao !== this.versao) return;
        console.error('Erro ao calcular simulação:', erro);
        this.erro.set('Não foi possível calcular a simulação.');
        this.calculando.set(false);
      }
    });
  }

  private camposDeCalculoInvalidos(): boolean {
    const valorInicial = this.formSimulacao.get('valorInicial')?.invalid;
    const aporteMensal = this.formSimulacao.get('aporteMensal')?.invalid;
    const periodoMeses = this.formSimulacao.get('periodoMeses')?.invalid;
    const objetivo = this.formSimulacao.get('objetivo')?.invalid;
    const nivelRiscoDesejado = this.formSimulacao.get('nivelRiscoDesejado')?.invalid;

    return !!valorInicial || !!aporteMensal || !!periodoMeses || !!objetivo || !!nivelRiscoDesejado;
  }

  salvarSimulacao(): void {
    const previaId = this.resultado()?.previaId;
    if (!previaId || this.salvando()) {
      this.erro.set('Calcule a simulação antes de salvar.');
      return;
    }

    if (this.formSimulacao.invalid) {
      this.formSimulacao.markAllAsTouched();
      this.erro.set('Preencha todos os campos obrigatórios antes de salvar.');
      return;
    }

    this.erro.set('');
    this.sucesso.set('');
    this.salvando.set(true);

    const nome = this.formSimulacao.controls.nome.value ?? '';

    this.simulacaoService.confirmarPrevia(previaId, nome).subscribe({
      next: () => {
        this.salvando.set(false);
        this.sucesso.set('Simulação salva com sucesso.');
        this.router.navigate(['/app/simulacoes']);
      },
      error: (erro) => {
        console.error('Erro ao salvar simulação:', erro);
        if (erro.status === 404) this.resultado.set(null);
        this.erro.set(erro.status === 404 ? 'Prévia indisponível. Calcule novamente.' : 'Não foi possível salvar a simulação.');
        this.salvando.set(false);
      }
    });
  }

  limparCampos(): void {
    this.formSimulacao.reset({
      nome: '',
      valorInicial: null,
      aporteMensal: null,
      periodoMeses: null,
      objetivo: '',
      nivelRiscoDesejado: '',
    });

    this.resultado.set(null);
    this.atualizarGrafico();
    this.erro.set('');
    this.sucesso.set('');
  }

  voltar(): void {
    this.router.navigate(['/app/simulacoes']);
  }

  private montarRequestCalculo(): SimulacaoCalculoRequest {
    const form = this.formSimulacao.getRawValue();

    return {
      valorInicial: Number(form.valorInicial),
      aporteMensal: Number(form.aporteMensal),
      periodoMeses: Number(form.periodoMeses),
      objetivo: form.objetivo ?? '',
      nivelRiscoDesejado: form.nivelRiscoDesejado ?? ''
    };
  }

  formatarMoeda(valor: number): string {
    return valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  formatarTaxaMensal(valor: number): string {
    return `${(valor * 100).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}% a.m.`;
  }

  lineChartType: 'line' = 'line';
  lineChartData = signal<ChartConfiguration<'line'>['data']>({
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Total investido',
        tension: 0.35,
        fill: false
      },
      {
        data: [],
        label: 'Saldo projetado',
        tension: 0.35,
        fill: false
      }
    ]
  });

  lineChartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom'
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const valor = Number(context.raw);

            return `${context.dataset.label}: ${this.formatarMoeda(valor)}`;
          }
        }
      }
    },
    scales: {
      y: {
         ticks: {
          callback: (value) => this.formatarMoeda(Number(value))
        }
      }
    }
  };

  atualizarGrafico(): void {
    const dadosResultado = this.resultado();
    if (!dadosResultado) {
      this.lineChartData.set({
        labels: [],
        datasets: [
          {
            data: [],
            label: 'Total investido',
            tension: 0.35,
            fill: false
          },
          {
            data: [],
            label: 'Saldo projetado',
            tension: 0.35,
            fill: false
          }
        ]
      });

      return;
    }

    this.lineChartData.set({
      labels: dadosResultado.projecaoMensal.map((item) => `Mês ${item.mes}`),
      datasets: [
        {
          data: dadosResultado.projecaoMensal.map((item) =>
            dadosResultado.resumo.valorInicial + dadosResultado.resumo.aporteMensal * item.mes
        ),
        label: 'Total investido',
        tension: 0.35,
        fill: false
        },
        {
          data: dadosResultado.projecaoMensal.map((item) => item.saldoFinal),
          label: 'Saldo projetado',
          tension: 0.35,
          fill: false
        }
      ]
    });
  }
}
