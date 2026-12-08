package com.amanha.leprechaun_invest.controller;

import com.amanha.leprechaun_invest.domain.meta.MetaService;
import com.amanha.leprechaun_invest.domain.usuario.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/metas")
@RequiredArgsConstructor
public class MetaController {
    private final MetaService metas;
    private final UsuarioService usuarios;

    private long usuario(Authentication auth) {
        return usuarios.buscarUsuarioLogado(auth).getId();
    }

    @GetMapping
    public List<MetaService.Plano> listar(Authentication auth) {
        return metas.listar(usuario(auth));
    }

    @GetMapping("/{id}")
    public MetaService.Detalhe detalhes(@PathVariable long id, Authentication auth) {
        return metas.detalhes(usuario(auth), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MetaService.Detalhe criar(@Valid @RequestBody MetaService.Criacao dados, Authentication auth) {
        return metas.criar(usuario(auth), dados);
    }

    @PutMapping("/{id}/registros")
    public MetaService.Detalhe registrar(@PathVariable long id, @Valid @RequestBody MetaService.Atualizacao dados,
                                        Authentication auth) {
        return metas.registrar(usuario(auth), id, dados);
    }
}
