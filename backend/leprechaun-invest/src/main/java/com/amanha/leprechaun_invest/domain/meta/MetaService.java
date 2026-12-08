package com.amanha.leprechaun_invest.domain.meta;

import com.amanha.leprechaun_invest.domain.simulacao.SimulacaoRepository;
import com.amanha.leprechaun_invest.domain.simulacao.SimulacaoService;
import com.amanha.leprechaun_invest.infra.exception.RecursoNaoEncontradoException;
import com.amanha.leprechaun_invest.infra.exception.RegraDeNegocioException;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MetaService {
    private final JdbcClient jdbc;
    private final SimulacaoRepository simulacoes;
    private static final int LIMITE_MESES = 600;
    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    public record Criacao(@NotNull java.util.UUID pedido, @NotNull Long simulacaoId, @NotBlank @Size(max = 100) String nome,
            @NotNull YearMonth prazo, @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal alvo) {}
    public record Atualizacao(@NotNull YearMonth mes,
            @NotNull @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal aporte,
            @NotNull @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal saldo) {}
    public record Plano(long id, String nome, LocalDate inicio, LocalDate prazo, BigDecimal alvo,
                        BigDecimal inicial, BigDecimal aporte, BigDecimal taxa) {}
    public record Registro(LocalDate mes, BigDecimal aporte, BigDecimal saldo) {}
    public record Detalhe(Plano plano, List<Registro> registros, List<BigDecimal> trajetoria,
            LocalDate mesAtual, BigDecimal saldoAtual, BigDecimal aporteAtual, BigDecimal aporteNecessario,
            LocalDate previsao, int mesesRestantes) {}

    public List<Plano> listar(long usuario) {
        return jdbc.sql("SELECT id, nome, inicio, prazo, alvo, inicial, aporte, taxa FROM meta WHERE usuario_id = ? ORDER BY id DESC")
                .param(usuario).query(Plano.class).list();
    }

    @Transactional
    public Detalhe criar(long usuario, Criacao dados) {
        LocalDate mes = mesAtual();
        LocalDate prazo = dados.prazo().atDay(1);
        long meses = ChronoUnit.MONTHS.between(mes, prazo) + 1;
        if (meses < 1 || meses > LIMITE_MESES) {
            throw new RegraDeNegocioException("Escolha um prazo entre o mês atual e o 600º mês do plano.");
        }
        var origem = simulacoes.findByIdAndUsuarioId(dados.simulacaoId(), usuario)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Simulação não encontrada."));
        var chave = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO meta (usuario_id, pedido, nome, inicio, prazo, alvo, inicial, aporte, taxa) VALUES (?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)")
                .params(usuario, dados.pedido().toString(), dados.nome().strip(), mes, prazo, dados.alvo(), origem.getValorInicial(),
                        origem.getAporteMensal(), origem.getTaxaMensalUsada()).update(chave);
        return detalhes(usuario, Objects.requireNonNull(chave.getKey()).longValue());
    }

    private Plano buscar(long usuario, long id) {
        return jdbc.sql("SELECT id, nome, inicio, prazo, alvo, inicial, aporte, taxa FROM meta WHERE usuario_id = ? AND id = ?")
                .params(usuario, id).query(Plano.class).optional()
                .orElseThrow(() -> new RecursoNaoEncontradoException("Meta não encontrada."));
    }

    public Detalhe detalhes(long usuario, long id) {
        return acompanhar(buscar(usuario, id), registros(id), mesAtual());
    }

    private List<Registro> registros(long id) {
        return jdbc.sql("SELECT mes, aporte, saldo FROM registro_meta WHERE meta_id = ? ORDER BY mes")
                .param(id).query(Registro.class).list();
    }

    @Transactional
    public Detalhe registrar(long usuario, long id, Atualizacao dados) {
        Plano plano = buscar(usuario, id);
        LocalDate mes = dados.mes().atDay(1);
        LocalDate hoje = mesAtual();
        if (mes.isBefore(plano.inicio()) || mes.isAfter(hoje)) {
            throw new RegraDeNegocioException("Informe um mês entre o início da meta e o mês atual.");
        }
        jdbc.sql("""
                INSERT INTO registro_meta (meta_id, mes, aporte, saldo) VALUES (?,?,?,?)
                ON DUPLICATE KEY UPDATE aporte = ?, saldo = ?
                """).params(id, mes, dados.aporte(), dados.saldo(), dados.aporte(), dados.saldo()).update();
        return acompanhar(plano, registros(id), hoje);
    }

    private LocalDate mesAtual() {
        return YearMonth.now(FUSO).atDay(1);
    }

    static Detalhe acompanhar(Plano plano, List<Registro> registros, LocalDate hoje) {
        int prazo = Math.toIntExact(ChronoUnit.MONTHS.between(plano.inicio(), plano.prazo()) + 1);
        List<BigDecimal> trajetoria = new ArrayList<>();
        trajetoria.add(plano.inicial());
        SimulacaoService.calcularProjecaoMensal(plano.inicial(), plano.aporte(), prazo, plano.taxa())
                .forEach(p -> trajetoria.add(p.saldoFinal()));

        Registro ultimo = registros.isEmpty() ? null : registros.getLast();
        BigDecimal saldo = ultimo == null ? plano.inicial() : ultimo.saldo();
        BigDecimal aporte = ultimo == null ? plano.aporte() : ultimo.aporte();
        LocalDate proximo = ultimo != null && ultimo.mes().equals(hoje) ? hoje.plusMonths(1) : hoje;
        int restantes = (int) Math.max(0, ChronoUnit.MONTHS.between(proximo, plano.prazo()) + 1);
        boolean atingida = saldo.compareTo(plano.alvo()) >= 0;
        BigDecimal necessario = null;
        LocalDate previsao = null;
        if (atingida) {
            necessario = BigDecimal.ZERO;
            previsao = ultimo == null ? plano.inicio() : ultimo.mes();
        } else {
            if (restantes > 0) {
                necessario = SimulacaoService.calcularAporteParaMeta(saldo, restantes, plano.taxa(), plano.alvo());
            }
            BigDecimal projetado = saldo;
            for (int i = 0; i < LIMITE_MESES; i++) {
                BigDecimal seguinte = SimulacaoService.projetarMes(i + 1, projetado, aporte, plano.taxa()).saldoFinal();
                if (seguinte.compareTo(plano.alvo()) >= 0) {
                    previsao = proximo.plusMonths(i);
                    break;
                }
                if (seguinte.compareTo(projetado) <= 0) break;
                projetado = seguinte;
            }
        }
        return new Detalhe(plano, registros, trajetoria, hoje, saldo, aporte, necessario, previsao, restantes);
    }
}
