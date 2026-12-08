package com.amanha.leprechaun_invest.domain.meta;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class MetaControllerIT {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcClient jdbc;

    @Test
    @WithMockUser(username = "metas@example.test")
    void criaRegistraCorrigeEPreservaPlanoAoExcluirSimulacao() throws Exception {
        jdbc.sql("INSERT INTO usuario (nome,email,senha) VALUES ('Teste','metas@example.test','teste')").update();
        jdbc.sql("""
                INSERT INTO simulacao (nome,usuario_id,investimento_id,valor_inicial,aporte_mensal,periodo_meses,
                  objetivo,nivel_risco_desejado,horizonte,taxa_anual_usada,taxa_mensal_usada,valor_final,
                  total_investido,total_rendimento,data_criacao) SELECT 'Viagem',u.id,MIN(i.id),100,100,4,
                  'MEDIO_PRAZO','BAIXO','CURTO',0,0,500,500,0,NOW()
                  FROM usuario u CROSS JOIN modelos_investimento i WHERE u.email='metas@example.test' GROUP BY u.id
                """).update();
        long simulacao = jdbc.sql("SELECT id FROM simulacao WHERE usuario_id=(SELECT id FROM usuario WHERE email='metas@example.test')")
                .query(Long.class).single();
        YearMonth mes = YearMonth.now(ZoneId.of("America/Sao_Paulo"));
        String criacao = json.writeValueAsString(Map.of("pedido", UUID.randomUUID(), "simulacaoId", simulacao,
                "nome", "Viagem", "alvo", 500, "prazo", mes.plusMonths(3).toString()));
        var resposta = mvc.perform(post("/metas").contentType("application/json").content(criacao))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.aporteNecessario").value(100))
                .andReturn().getResponse().getContentAsString();
        long id = json.readTree(resposta).at("/plano/id").asLong();
        mvc.perform(post("/metas").contentType("application/json").content(criacao))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.plano.id").value(id));
        jdbc.sql("DELETE FROM simulacao WHERE id=?").param(simulacao).update();
        for (int aporte : new int[]{40, 50}) {
            String registro = json.writeValueAsString(Map.of("mes", mes.toString(), "aporte", aporte, "saldo", 100 + aporte));
            mvc.perform(put("/metas/{id}/registros",id).contentType("application/json").content(registro))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.registros.length()").value(1));
        }
        mvc.perform(get("/metas/{id}", id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.saldoAtual").value(150)).andExpect(jsonPath("$.aporteNecessario").value(116.67))
                .andExpect(jsonPath("$.trajetoria[4]").value(500));
        jdbc.sql("INSERT INTO usuario (nome,email,senha) VALUES ('Outra','outra@example.test','teste')").update();
        mvc.perform(get("/metas/{id}", id).with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user("outra@example.test")))
                .andExpect(status().isNotFound());
    }
}
