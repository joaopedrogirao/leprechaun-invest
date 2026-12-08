package com.amanha.leprechaun_invest.domain.simulacao;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class AporteParaMetaTest {
    @ParameterizedTest
    @CsvSource({
            "2000, 20000, 36, 0.008",
            "100, 1000, 3, 0",
            "100, 101, 12, 0.01",
            "100, 100, 1, 0",
            "100, 110, 1, -0.02",
            "10.20, 2500.99, 600, 0.00001234"
    })
    void menorAporteEmCentavosAlcancaMetaNaProjecaoNormal(BigDecimal inicial, BigDecimal meta, int meses, BigDecimal taxa) {
        BigDecimal aporte = SimulacaoService.calcularAporteParaMeta(inicial, meses, taxa, meta);
        assertThat(aporte).isNotNegative();
        assertThat(SimulacaoService.calcularProjecaoMensal(inicial, aporte, meses, taxa).getLast().saldoFinal())
                .isGreaterThanOrEqualTo(meta);
        if (aporte.signum() > 0) {
            BigDecimal menor = aporte.subtract(new BigDecimal("0.01"));
            assertThat(SimulacaoService.calcularProjecaoMensal(inicial, menor, meses, taxa).getLast().saldoFinal())
                    .isLessThan(meta);
        }
    }
}
