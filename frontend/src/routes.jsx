import { createBrowserRouter, Navigate } from "react-router-dom";

import NovoPedido from "./components/pages/NovoPedido";
import PaginaInicial from "./components/pages/PaginaInicial";
import Pedidos from "./components/pages/Pedidos";
import Produtos from "./components/pages/Produtos";
import Clientes from "./components/pages/Clientes";
import Eventos from "./components/pages/Eventos";
import Usuarios from "./components/pages/Usuarios";
import MeuPerfil from "./components/pages/MeuPerfil";
import DetalhesPedido from "./components/pages/DetalhesPedido";

import RotaLogin from "./RotaLogin";
import RotaProtegida from "./RotaProtegida";
import Relatorios from "./components/pages/RelatoriosSobDemanda";
import Backup from "./components/pages/Backup";
import { MODO_APP } from "./config/modo";

export const routes = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/login" replace />,
    errorElement: <div>Erro</div>,
  },
  {
    path: "/login",
    element: <RotaLogin />,
  },
  {
    element: <RotaProtegida />,
    children: [
      { path: "/visao-geral", element: <PaginaInicial /> },
      { path: "/pagina-inicial", element: <Navigate to="/visao-geral" replace /> },
      { path: "/pedidos", element: <Pedidos /> },
      { path: "/produtos", element: <Produtos /> },
      { path: "/novo-pedido", element: <NovoPedido /> },
      { path: "/relatorios", element: <Relatorios /> },
      { path: "/clientes", element: <Clientes /> },
      { path: "/eventos", element: <Eventos /> },
      { path: "/usuarios", element: <Usuarios /> },
      { path: "/meu-perfil", element: <MeuPerfil /> },
      { path: "/pedidos/:id", element: <DetalhesPedido /> },
    ],
  },
  // Só no app: backup e restauração dos dados do celular.
  ...(MODO_APP ? [{ path: "/backup", element: <Backup /> }] : []),
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
], {
  // No GitHub Pages o sistema fica num subcaminho (ex.: /tem-na-festa-pwa/).
  basename: import.meta.env.BASE_URL.replace(/\/+$/, "") || "/",
});
