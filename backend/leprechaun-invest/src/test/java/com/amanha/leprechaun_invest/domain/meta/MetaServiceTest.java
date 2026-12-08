package com.amanha.leprechaun_invest.domain.meta;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;

class MetaServiceTest {
    LocalDate janeiro = LocalDate.of(2026, 1, 1);
    MetaService.Plano plano = new MetaService.Plano(1, "Viagem", janeiro, janeiro.plusMonths(3),
            new BigDecimal("500"), new BigDecimal("100"), new BigDecimal("100"), BigDecimal.ZERO);

    @Test
    void aporteMenorMudaAsDuasAlternativasMasPreservaAProjecaoOriginal() {
        var registro = new MetaService.Registro(janeiro, new BigDecimal("50"), new BigDecimal("150"));
        var resultado = MetaService.acompanhar(plano, List.of(registro), janeiro);
        assertThat(resultado.aporteNecessario()).isEqualByComparingTo("116.67");
        assertThat(resultado.previsao()).isEqualTo(janeiro.plusMonths(7));
        assertThat(resultado.trajetoria().getLast()).isEqualByComparingTo("500");
        assertThat(resultado.mesesRestantes()).isEqualTo(3);
    }

    @Test
    void atrasoNaoCreditaAportesAusentes() {
        var resultado = MetaService.acompanhar(plano, List.of(), janeiro.plusMonths(2));
        assertThat(resultado.aporteNecessario()).isEqualByComparingTo("200");
        assertThat(resultado.saldoAtual()).isEqualByComparingTo("100");
        assertThat(resultado.mesesRestantes()).isEqualTo(2);
    }

    @Test
    void distinguePrazoEncerradoMetaAtingidaEAporteZero() {
        LocalDate hoje = janeiro.plusMonths(4);
        var semAporte = new MetaService.Registro(hoje, BigDecimal.ZERO, BigDecimal.TEN);
        var vencida = MetaService.acompanhar(plano, List.of(semAporte), hoje);
        assertThat(vencida.previsao()).isNull();
        assertThat(vencida.aporteNecessario()).isNull();
        var atingida = MetaService.acompanhar(plano, List.of(new MetaService.Registro(hoje, BigDecimal.ZERO, plano.alvo())), hoje);
        assertThat(atingida.aporteNecessario()).isEqualByComparingTo("0");
        assertThat(atingida.previsao()).isEqualTo(hoje);
    }
}
