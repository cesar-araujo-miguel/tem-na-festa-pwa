import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Menu from "../shared/menu/Menu";
import { api } from "../../services/api";
import { limparUsuarioAtualEmCache } from "../../services/usuarioAtual";
import { notificar } from "../../utils/notificacoes";
import "../css/Usuarios.css";
import "../css/backup.css";

/*
 * Só no app (offline). Os dados ficam no celular; esta tela gera o arquivo de
 * backup para guardar fora dele e restaura a partir de um arquivo.
 * Sem login (primeira abertura num celular novo) só aparece a restauração.
 */
function formatarData(iso) {
    if (!iso) return null;
    const [dia, hora] = iso.split("T");
    return `${dia.split("-").reverse().join("/")} às ${hora.slice(0, 5)}`;
}

function Backup() {
    const navigate = useNavigate();
    const inputRef = useRef(null);
    const [logado, setLogado] = useState(null);
    const [estado, setEstado] = useState(null);
    const [ocupado, setOcupado] = useState(false);
    const [arquivo, setArquivo] = useState(null);

    async function carregarEstado() {
        const { estadoDoBackup } = await import("../../local/backup");
        setEstado(await estadoDoBackup());
    }

    useEffect(() => {
        api.get("/usuarios/me")
            .then(() => { setLogado(true); carregarEstado(); })
            .catch(async () => {
                // Sem login, só pode restaurar se o app ainda não tem usuário (celular novo).
                const { data } = await api.get("/app/primeiro-acesso").catch(() => ({ data: {} }));
                if (data?.pendente) setLogado(false);
                else navigate("/login", { replace: true });
            });
    }, [navigate]);

    async function fazer() {
        setOcupado(true);
        try {
            const { fazerBackup } = await import("../../local/backup");
            const resultado = await fazerBackup();
            if (resultado.compartilhado) notificar("Backup gerado. Confira se ele foi salvo no lugar escolhido.", "sucesso", 4000);
            await carregarEstado();
        } catch (erro) {
            console.error(erro);
            notificar("Não foi possível gerar o backup. Tente de novo.");
        } finally {
            setOcupado(false);
        }
    }

    async function restaurar() {
        if (!arquivo) return;
        setOcupado(true);
        try {
            const { restaurarBackup } = await import("../../local/backup");
            await restaurarBackup(arquivo);
            limparUsuarioAtualEmCache();
            notificar("Backup restaurado. Entre com o e-mail e a senha do backup.", "sucesso", 5000);
            navigate("/login", { replace: true });
        } catch (erro) {
            notificar(erro?.message || "Não foi possível restaurar este arquivo.");
        } finally {
            setOcupado(false);
        }
    }

    if (logado === null) return null;

    const conteudo = (
        <main className="usuarios-content backup-content">
            <header className="backup-topo">
                <h1>Backup</h1>
                <p>Os pedidos, clientes e produtos ficam guardados só neste celular. Se ele quebrar ou for perdido, só dá para recuperar com um backup.</p>
            </header>

            {logado && (
                <section className="backup-secao">
                    <h2>Fazer backup</h2>
                    <p className="backup-ultimo">
                        {estado?.ultimoBackup
                            ? `Último backup: ${formatarData(estado.ultimoBackup)}.`
                            : "Nenhum backup feito ainda."}
                    </p>
                    <p>Toque no botão e escolha onde guardar o arquivo: Google Drive, WhatsApp (mande para você mesma) ou e-mail. Faça pelo menos uma vez por semana.</p>
                    <button type="button" className="primary-button" onClick={fazer} disabled={ocupado}>
                        {ocupado ? "Gerando…" : "Fazer backup agora"}
                    </button>
                </section>
            )}

            <section className="backup-secao backup-restaurar">
                <h2>Restaurar um backup</h2>
                <p>
                    {logado
                        ? "Troca TODOS os dados deste celular pelos dados do arquivo. O que foi feito depois do backup se perde."
                        : "Escolha o arquivo de backup (.sqlite) que você guardou para trazer os dados para este celular."}
                </p>
                <input
                    ref={inputRef}
                    type="file"
                    className="backup-arquivo"
                    onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
                />
                <button type="button" className="secondary-button" onClick={() => inputRef.current?.click()} disabled={ocupado}>
                    {arquivo ? `Arquivo: ${arquivo.name}` : "Escolher arquivo"}
                </button>
                {arquivo && (
                    <button type="button" className="primary-button backup-perigo" onClick={restaurar} disabled={ocupado}>
                        {ocupado ? "Restaurando…" : "Restaurar este backup"}
                    </button>
                )}
                {!logado && (
                    <button type="button" className="secondary-button" onClick={() => navigate("/login")}>Voltar</button>
                )}
            </section>
        </main>
    );

    if (!logado) return <div className="backup-sem-menu">{conteudo}</div>;

    return (
        <div className="usuarios-layout">
            <Menu active="backup" />
            {conteudo}
        </div>
    );
}

export default Backup;
