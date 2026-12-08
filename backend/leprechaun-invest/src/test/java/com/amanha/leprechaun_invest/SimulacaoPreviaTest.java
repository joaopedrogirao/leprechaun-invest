package com.amanha.leprechaun_invest;

import com.amanha.leprechaun_invest.domain.Investimento.*;
import com.amanha.leprechaun_invest.domain.indicador.IndicadorFinanceiroService;
import com.amanha.leprechaun_invest.domain.simulacao.*;
import com.amanha.leprechaun_invest.domain.usuario.PerfilInvestidor;
import com.amanha.leprechaun_invest.domain.usuario.Usuario;
import com.amanha.leprechaun_invest.infra.exception.RecursoNaoEncontradoException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;
import org.springframework.test.web.client.MockRestServiceServer;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;

class SimulacaoPreviaTest {
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void confirmaUmaVezComAMesmaTaxaMesmoQuandoOBancoCentralEstaIndisponivel(boolean porMeta) {
        var indicador = new IndicadorFinanceiroService();
        var http = (RestTemplate) ReflectionTestUtils.getField(indicador, "restTemplate");
        var bcb = MockRestServiceServer.bindTo(http).build();
        bcb.expect(requestTo("https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json"))
                .andRespond(withServerError());

        var investimento = mock(Investimento.class);
        when(investimento.getCodigoApi()).thenReturn("SELIC");
        when(investimento.getTipo()).thenReturn(TipoInvestimento.TESOURO);
        when(investimento.getPerfilRecomendado()).thenReturn(PerfilInvestidor.CONSERVADOR);
        when(investimento.getNivelRisco()).thenReturn(NivelRisco.BAIXO);
        var catalogo = mock(InvestimentoRepository.class);
        when(catalogo.findAll()).thenReturn(List.of(investimento));
        var repositorio = mock(SimulacaoRepository.class);
        when(repositorio.save(any(Simulacao.class))).thenAnswer(invocacao -> {
            Simulacao simulacao = invocacao.getArgument(0);
            simulacao.setId(1L);
            return simulacao;
        });

        var servico = new SimulacaoService();
        var previas = new PreviasSimulacao();
        ReflectionTestUtils.setField(servico, "previas", previas);
        ReflectionTestUtils.setField(servico, "indicadorFinanceiroService", indicador);
        ReflectionTestUtils.setField(servico, "investimentoRepository", catalogo);
        ReflectionTestUtils.setField(servico, "simulacaoRepository", repositorio);
        var usuario = new Usuario();
        usuario.setId(2L);
        usuario.setPerfilInvestidor(PerfilInvestidor.CONSERVADOR);
        var request = new SimulacaoRequest(BigDecimal.TEN, porMeta ? null : BigDecimal.ONE, 18,
                ObjetivoInvestimento.MEDIO_PRAZO, NivelRisco.BAIXO, porMeta ? new BigDecimal("2000") : null);
        var previa = servico.calcular(request, usuario);
        assertThat(previa.origemTaxa()).contains("substituta");
        assertThatThrownBy(() -> previas.confirmar(previa.previaId(), 3L, p -> null))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        var salva = previas.confirmar(previa.previaId(), usuario.getId(), p -> servico.salvarPrevia("Reserva", p, usuario));
        assertThat(salva.resumo()).isEqualTo(previa.resumo());
        assertThat(salva.projecaoMensal()).isEqualTo(previa.projecaoMensal());
        assertThat(salva.origemTaxa()).isEqualTo(previa.origemTaxa());
        assertThat(salva.investimentoRecomendado()).isEqualTo(previa.investimentoRecomendado());
        assertThat(previas.confirmar(previa.previaId(), usuario.getId(), p -> fail("Salvou duas vezes"))).isEqualTo(salva);
        verify(repositorio, times(1)).save(any(Simulacao.class));
        bcb.verify();
    }
}
