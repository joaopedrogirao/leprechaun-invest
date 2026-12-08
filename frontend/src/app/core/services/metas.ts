import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Plano {
  id: number;
  nome: string;
  inicio: string;
  prazo: string;
  alvo: number;
  inicial: number;
  aporte: number;
  taxa: number;
}

export interface Registro {
  mes: string;
  aporte: number;
  saldo: number;
}

export interface Acompanhamento {
  plano: Plano;
  registros: Registro[];
  trajetoria: number[];
  mesAtual: string;
  saldoAtual: number;
  aporteAtual: number;
  aporteNecessario: number | null;
  previsao: string | null;
  mesesRestantes: number;
}

@Injectable({ providedIn: 'root' })
export class MetasService {
  private http = inject(HttpClient);
  private url = 'http://localhost:8080/metas';
  private opcoes = { withCredentials: true };

  listar() {
    return this.http.get<Plano[]>(this.url, this.opcoes);
  }

  detalhes(id: number) {
    return this.http.get<Acompanhamento>(`${this.url}/${id}`, this.opcoes);
  }

  criar(dados: { pedido: string; simulacaoId: number; nome: string; alvo: number; prazo: string }) {
    return this.http.post<Acompanhamento>(this.url, dados, this.opcoes);
  }

  registrar(id: number, registro: Registro) {
    return this.http.put<Acompanhamento>(`${this.url}/${id}/registros`, registro, this.opcoes);
  }
}
