import { useLocation, useNavigate } from "react-router-dom";

import "../../css/NavegacaoInferior.css";

// Barra fixa no rodapé, só em telas de celular: deixa as tarefas do dia a dia
// (ver pedidos, lançar um novo, achar um cliente) a um toque do polegar.
// O restante continua no menu lateral, aberto pelo botão "Mais".
function NavegacaoInferior({ active, onAbrirMenu }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const novoPedido = pathname.startsWith("/novo-pedido");

  const itens = [
    { chave: "paginaInicial", texto: "Início", icone: "home-outline", caminho: "/visao-geral" },
    { chave: "pedidos", texto: "Pedidos", icone: "bag-outline", caminho: "/pedidos", ativo: active === "pedidos" && !novoPedido },
    { chave: "novo", texto: "Novo", icone: "add", caminho: "/novo-pedido", destaque: true, ativo: novoPedido },
    { chave: "clientes", texto: "Clientes", icone: "people-outline", caminho: "/clientes" },
  ];

  return (
    <nav className="nav-inferior" aria-label="Navegação principal">
      {itens.map((item) => {
        const ativo = item.ativo ?? active === item.chave;
        return (
          <button
            key={item.chave}
            type="button"
            className={`nav-inferior-item ${ativo ? "ativo" : ""} ${item.destaque ? "destaque" : ""}`}
            aria-current={ativo ? "page" : undefined}
            onClick={() => navigate(item.caminho)}
          >
            <span className="nav-inferior-icone"><ion-icon name={item.icone}></ion-icon></span>
            <span className="nav-inferior-texto">{item.texto}</span>
          </button>
        );
      })}
      <button type="button" className="nav-inferior-item" onClick={onAbrirMenu}>
        <span className="nav-inferior-icone"><ion-icon name="menu-outline"></ion-icon></span>
        <span className="nav-inferior-texto">Mais</span>
      </button>
    </nav>
  );
}

export default NavegacaoInferior;
