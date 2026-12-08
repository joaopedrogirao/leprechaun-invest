import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { Acompanhamento, MetasService, Plano } from '../../../core/services/metas';
import { Simulation } from '../../../core/services/simulation';

function deslocarMes(mes: string, meses: number): string {
  const data = new Date(mes.slice(0, 7) + '-01T00:00:00Z');
  data.setUTCMonth(data.getUTCMonth() + meses);
  return data.toISOString().slice(0, 7);
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatarMes = (data: string) => data.slice(0, 7).split('-').reverse().join('/');

@Component({
  selector: 'app-metas',
  imports: [FormsModule, RouterLink, BaseChartDirective],
  templateUrl: './metas.html',
  styleUrl: './metas.scss'
})
export class Metas implements OnInit {
  private metas = inject(MetasService);
  private simulacoes = inject(Simulation);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  planos = signal<Plano[]>([]);
  detalhe = signal<Acompanhamento | null>(null);
  criando = signal(false);
  ocupado = signal(false);
  erro = signal('');
  aviso = signal('');
  private readonly pedido = crypto.randomUUID();
  origem = 0;
  nome = '';
  alvo: number | null = null;
  prazo = '';
  mes = '';
  aporte: number | null = null;
  saldo: number | null = null;
  readonly hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7);
  readonly limite = deslocarMes(this.hoje, 599);
  dinheiro = (v: number) => moeda.format(v);
  mesTexto = formatarMes;
  readonly opcoes: ChartOptions<'line'> = { responsive: true, maintainAspectRatio: false,
    plugins: { tooltip: { callbacks: { label: ctx => ctx.dataset.label + ': ' + moeda.format(Number(ctx.parsed.y)) } } },
    scales: { y: { ticks: { callback: v => moeda.format(Number(v)) } } } };

  historico = computed(() => {
    const d = this.detalhe();
    if (!d) return [];
    return d.registros.map((r, index) => {
      const anterior = d.registros[index - 1];
      const consecutivo = anterior
        ? deslocarMes(anterior.mes, 1) === r.mes.slice(0, 7)
        : r.mes === d.plano.inicio;
      const variacao = consecutivo ? r.saldo - (anterior?.saldo ?? d.plano.inicial) - r.aporte : null;
      return { ...r, variacao };
    });
  });

  grafico = computed<ChartData<'line'>>(() => {
    const d = this.detalhe();
    if (!d) return { labels: [], datasets: [] };
    const saldos = new Map(d.registros.map(r => [r.mes.slice(0, 7), r.saldo]));
    const labels = ['Início'];
    const realizado: (number | null)[] = [d.plano.inicial];
    const fim = [d.plano.prazo, d.registros.at(-1)?.mes ?? ''].sort().at(-1)!.slice(0, 7);
    for (let mes = d.plano.inicio.slice(0, 7); mes <= fim; mes = deslocarMes(mes, 1)) {
      labels.push(formatarMes(mes));
      realizado.push(saldos.get(mes) ?? null);
    }
    return { labels, datasets: [
      { label: 'Plano original', data: d.trajetoria, borderColor: '#437b51', borderDash: [6, 4], pointRadius: 0 },
      { label: 'Saldo registrado', data: realizado, borderColor: '#165e8e', backgroundColor: '#165e8e', pointRadius: 4 }
    ] };
  });

  ngOnInit() {
    const id = Number(this.route.snapshot.queryParamMap.get('simulacao'));
    this.ocupado.set(true);
    this.metas.listar().subscribe({
      next: planos => {
        this.planos.set(planos);
        if (id > 0) this.preparar(id);
        else if (planos.length) this.abrir(planos[0].id);
        else this.ocupado.set(false);
      }, error: e => this.falha(e)
    });
  }

  private preparar(id: number) {
    this.simulacoes.buscarDetalhes(id).subscribe({
      next: s => {
        this.origem = id;
        this.nome = s.nome ?? '';
        this.alvo = s.resumo.valorFinal;
        this.prazo = deslocarMes(this.hoje, s.resumo.periodoMeses - 1);
        this.criando.set(true);
        this.ocupado.set(false);
      }, error: e => this.falha(e)
    });
  }

  criar() {
    if (this.ocupado() || !this.alvo || !this.nome.trim()) return;
    this.iniciar();
    this.metas.criar({ pedido: this.pedido, simulacaoId: this.origem, nome: this.nome.trim(), alvo: this.alvo, prazo: this.prazo }).subscribe({
      next: d => {
        this.planos.update(planos => [d.plano, ...planos]);
        this.criando.set(false);
        void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
        this.exibir(d);
        this.aviso.set('Meta criada.');
      }, error: e => this.falha(e)
    });
  }

  abrir(id: number) {
    this.iniciar();
    this.detalhe.set(null);
    this.criando.set(false);
    this.metas.detalhes(id).subscribe({ next: d => this.exibir(d), error: e => this.falha(e) });
  }

  preencherRegistro() {
    const r = this.detalhe()?.registros.find(r => r.mes.slice(0, 7) === this.mes);
    this.aporte = r?.aporte ?? null;
    this.saldo = r?.saldo ?? null;
  }

  registrar() {
    const d = this.detalhe();
    if (!d || this.ocupado() || this.aporte === null || this.saldo === null) return;
    this.iniciar();
    this.metas.registrar(d.plano.id, { mes: this.mes, aporte: this.aporte, saldo: this.saldo }).subscribe({
      next: atualizado => {
        this.exibir(atualizado);
        this.aviso.set('Registro mensal salvo.');
      }, error: e => this.falha(e)
    });
  }

  private exibir(d: Acompanhamento) {
    this.detalhe.set(d);
    this.mes = d.mesAtual.slice(0, 7);
    this.preencherRegistro();
    this.ocupado.set(false);
  }

  private iniciar() {
    this.ocupado.set(true);
    this.erro.set('');
    this.aviso.set('');
  }

  private falha(e: { error?: { erro?: string } }) {
    this.ocupado.set(false);
    this.erro.set(e.error?.erro ?? 'Não foi possível concluir. Confira os dados e tente novamente.');
  }
}
