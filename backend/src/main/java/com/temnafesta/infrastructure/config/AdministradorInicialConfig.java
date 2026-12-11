package com.temnafesta.infrastructure.config;

import com.temnafesta.application.dto.CriarUsuarioCommand;
import com.temnafesta.application.usecase.CriarUsuarioUseCase;
import com.temnafesta.domain.ports.out.repository.UsuarioRepositoryPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Cria o primeiro administrador na subida, a partir de ADMIN_EMAIL e ADMIN_SENHA
 * (no .env do compose). Não faz nada se as variáveis estiverem vazias ou se o
 * e-mail já existir, então pode ficar ligado; depois da primeira subida basta
 * apagar a senha do .env. O perfil ADMIN é o id 1 do script do banco.
 */
@Component
public class AdministradorInicialConfig implements ApplicationRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(AdministradorInicialConfig.class);
    static final long PERFIL_ADMIN_ID = 1L;

    private final UsuarioRepositoryPort usuarioRepositoryPort;
    private final CriarUsuarioUseCase criarUsuarioUseCase;
    private final String nome;
    private final String email;
    private final String senha;

    public AdministradorInicialConfig(UsuarioRepositoryPort usuarioRepositoryPort,
                                      CriarUsuarioUseCase criarUsuarioUseCase,
                                      @Value("${app.admin-inicial.nome:Administrador}") String nome,
                                      @Value("${app.admin-inicial.email:}") String email,
                                      @Value("${app.admin-inicial.senha:}") String senha) {
        this.usuarioRepositoryPort = usuarioRepositoryPort;
        this.criarUsuarioUseCase = criarUsuarioUseCase;
        this.nome = nome;
        this.email = email;
        this.senha = senha;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email == null || email.isBlank() || senha == null || senha.isBlank()) {
            return;
        }
        String emailNormalizado = email.trim().toLowerCase(Locale.ROOT);
        if (usuarioRepositoryPort.buscarPorEmail(emailNormalizado).isPresent()) {
            return;
        }
        criarUsuarioUseCase.executar(new CriarUsuarioCommand(
                nome == null || nome.isBlank() ? "Administrador" : nome,
                emailNormalizado,
                senha,
                PERFIL_ADMIN_ID));
        LOGGER.info("Administrador inicial {} criado.", emailNormalizado);
    }
}
