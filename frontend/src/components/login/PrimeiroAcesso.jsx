import { useState } from "react";
import LoginInput from "./LoginInput";
import { api } from "../../services/api";
import { mensagemErroApi } from "../../utils/mensagemErroApi";

/*
 * Só no app: na primeira vez que ele abre não existe usuário nenhum no
 * celular. Esta tela cria o administrador e já entra no sistema.
 */
function PrimeiroAcesso({ aoConcluir, aoRestaurar }) {
    const [nome, setNome] = useState("");
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [confirmacao, setConfirmacao] = useState("");
    const [erro, setErro] = useState("");
    const [salvando, setSalvando] = useState(false);

    async function criar(event) {
        event.preventDefault();
        setErro("");
        if (!nome.trim() || !email.trim() || !senha) {
            setErro("Preencha nome, e-mail e senha.");
            return;
        }
        if (senha.length < 8) {
            setErro("A senha precisa ter pelo menos 8 caracteres.");
            return;
        }
        if (senha !== confirmacao) {
            setErro("As senhas não são iguais.");
            return;
        }
        setSalvando(true);
        try {
            await api.post("/app/primeiro-acesso", { nome: nome.trim(), email: email.trim(), senha });
            aoConcluir();
        } catch (falha) {
            setErro(mensagemErroApi(falha, "Não foi possível criar o acesso. Tente novamente."));
        } finally {
            setSalvando(false);
        }
    }

    return (
        <form className="form-section" onSubmit={criar}>
            <p className="primeiro-acesso-texto">
                Bem-vinda! Crie o seu acesso. Os dados ficam guardados só neste celular.
            </p>
            {erro && <div className="login-mensagem-erro" role="alert">{erro}</div>}
            <LoginInput label="Seu nome" type="text" placeholder="Nome" valor={nome} setValor={setNome} />
            <LoginInput label="E-mail" type="email" placeholder="exemplo@email.com" valor={email} setValor={setEmail} />
            <LoginInput label="Senha" type="password" placeholder="mínimo 8 caracteres" valor={senha} setValor={setSenha} />
            <LoginInput label="Repita a senha" type="password" placeholder="********" valor={confirmacao} setValor={setConfirmacao} />
            <button type="submit" className="login-button" disabled={salvando}>
                {salvando ? "CRIANDO…" : "COMEÇAR"}
            </button>
            {aoRestaurar && (
                <button type="button" className="primeiro-acesso-restaurar" onClick={aoRestaurar}>
                    Já tenho um backup: restaurar
                </button>
            )}
        </form>
    );
}

export default PrimeiroAcesso;
