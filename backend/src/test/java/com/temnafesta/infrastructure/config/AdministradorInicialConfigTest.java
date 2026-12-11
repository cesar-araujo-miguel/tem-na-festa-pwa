package com.temnafesta.infrastructure.config;

import com.temnafesta.application.dto.CriarUsuarioCommand;
import com.temnafesta.application.usecase.CriarUsuarioUseCase;
import com.temnafesta.domain.model.Usuario;
import com.temnafesta.domain.ports.out.repository.UsuarioRepositoryPort;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdministradorInicialConfigTest {

    private final UsuarioRepositoryPort repositorio = mock(UsuarioRepositoryPort.class);
    private final CriarUsuarioUseCase criarUsuario = mock(CriarUsuarioUseCase.class);

    @Test
    void naoFazNadaSemEmailOuSenha() {
        new AdministradorInicialConfig(repositorio, criarUsuario, "Admin", "", "").run(null);
        new AdministradorInicialConfig(repositorio, criarUsuario, "Admin", "a@b.com", " ").run(null);
        verify(criarUsuario, never()).executar(any());
    }

    @Test
    void naoRecriaQuandoEmailJaExiste() {
        when(repositorio.buscarPorEmail("admin@loja.com")).thenReturn(Optional.of(mock(Usuario.class)));
        new AdministradorInicialConfig(repositorio, criarUsuario, "Admin", " Admin@Loja.com ", "senha-forte").run(null);
        verify(criarUsuario, never()).executar(any());
    }

    @Test
    void criaAdministradorComPerfilAdmin() {
        when(repositorio.buscarPorEmail("admin@loja.com")).thenReturn(Optional.empty());
        new AdministradorInicialConfig(repositorio, criarUsuario, "Dona da Loja", "Admin@Loja.com", "senha-forte").run(null);
        verify(criarUsuario).executar(new CriarUsuarioCommand("Dona da Loja", "admin@loja.com", "senha-forte",
                AdministradorInicialConfig.PERFIL_ADMIN_ID));
    }
}
