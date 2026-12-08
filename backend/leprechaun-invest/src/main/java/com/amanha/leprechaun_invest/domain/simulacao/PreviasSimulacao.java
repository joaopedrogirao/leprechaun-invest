package com.amanha.leprechaun_invest.domain.simulacao;

import com.amanha.leprechaun_invest.infra.exception.RecursoNaoEncontradoException;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.SessionScope;

import java.util.LinkedHashMap;
import java.util.UUID;
import java.util.function.Function;

@Component
@SessionScope
public class PreviasSimulacao {
    // Limita o histórico temporário entre abas da mesma sessão.
    private static final int LIMITE = 12;
    private final LinkedHashMap<UUID, Previa> previas = new LinkedHashMap<>();
    private final LinkedHashMap<UUID, SimulacaoResponse> confirmadas = new LinkedHashMap<>();

    public record Previa(Long usuarioId, SimulacaoRequest request, ResultadoCalculo resultado) {}

    public synchronized void registrar(Long usuarioId, SimulacaoRequest request, ResultadoCalculo resultado) {
        if (previas.size() >= LIMITE) {
            confirmadas.remove(previas.pollFirstEntry().getKey());
        }
        previas.put(resultado.response().previaId(), new Previa(usuarioId, request, resultado));
    }

    public synchronized SimulacaoResponse confirmar(UUID id, Long usuarioId, Function<Previa, SimulacaoResponse> salvar) {
        Previa previa = previas.get(id);
        if (previa == null || !previa.usuarioId().equals(usuarioId)) {
            throw new RecursoNaoEncontradoException("Prévia indisponível. Calcule a simulação novamente.");
        }
        return confirmadas.computeIfAbsent(id, chave -> salvar.apply(previa));
    }
}
