import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MODO_APP } from "../../config/modo";
import "../css/backup.css";

/** Lembrete no app: aparece quando passa uma semana sem backup. */
function AvisoBackup() {
    const navigate = useNavigate();
    const [estado, setEstado] = useState(null);

    useEffect(() => {
        if (!MODO_APP) return;
        import("../../local/backup")
            .then(async ({ estadoDoBackup, precisaAvisar }) => {
                const atual = await estadoDoBackup();
                setEstado(precisaAvisar(atual) ? atual : null);
            })
            .catch(() => setEstado(null));
    }, []);

    if (!estado) return null;
    return (
        <div className="backup-aviso" role="status">
            <span>
                {estado.diasSemBackup == null
                    ? "Você ainda não fez nenhum backup dos dados deste celular."
                    : `Seu último backup foi há ${estado.diasSemBackup} dias.`}
            </span>
            <button type="button" className="primary-button" onClick={() => navigate("/backup")}>Fazer backup</button>
        </div>
    );
}

export default AvisoBackup;
