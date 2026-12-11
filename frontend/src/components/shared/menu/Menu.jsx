import { useEffect, useRef, useState } from "react";

import MenuItem from "./MenuItem";
import NavegacaoInferior from "./NavegacaoInferior";

import "../../css/Menu.css";

import { useNavigate } from "react-router-dom";

import { api } from "../../../services/api";
import { buscarUsuarioAtual, limparUsuarioAtualEmCache, obterUsuarioAtualEmCache } from "../../../services/usuarioAtual";
import { notificar } from "../../../utils/notificacoes";
import { mensagemErroApi } from "../../../utils/mensagemErroApi";
import { MODO_APP } from "../../../config/modo";

import cupcakeIcon from "../../../assets/cupcake-svgrepo-com.svg";
import campanhaIcon from "../../../assets/logo-campanha.png";

// No celular o menu lateral abre arrastando o dedo da esquerda para a direita
// (a partir da metade esquerda da tela) e fecha arrastando de volta. O menu
// acompanha o dedo; ao soltar, abre ou fecha conforme a distância e a velocidade.
// Gestos que começam em campos de texto, modais ou áreas com rolagem horizontal
// (tabelas, gráficos) são ignorados para não atrapalhar o uso dessas áreas.
const LARGURA_MAXIMA_GESTO = 1024;

function gestoDeveSerIgnorado(alvo) {
  if (!(alvo instanceof Element)) return true;
  if (alvo.closest("input, textarea, select, [contenteditable='true'], .modal-overlay, [data-sem-gesto]")) return true;

  for (let el = alvo; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const overflowX = getComputedStyle(el).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

function useGestoMenuLateral({ isOpen, setIsOpen, menuRef, overlayRef }) {
  const abertoRef = useRef(isOpen);

  useEffect(() => {
    abertoRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    let gesto = null;

    const limparEstilos = () => {
      const menu = menuRef.current;
      const overlay = overlayRef.current;
      if (menu) {
        menu.style.transition = "";
        menu.style.transform = "";
      }
      if (overlay) {
        overlay.style.transition = "";
        overlay.style.opacity = "";
        overlay.style.visibility = "";
      }
    };

    const aoTocar = (evento) => {
      gesto = null;
      if (window.innerWidth > LARGURA_MAXIMA_GESTO || evento.touches.length !== 1) return;

      const toque = evento.touches[0];
      const aberto = abertoRef.current;
      if (!aberto && toque.clientX > window.innerWidth / 2) return;
      if (!aberto && gestoDeveSerIgnorado(evento.target)) return;

      gesto = {
        x0: toque.clientX,
        y0: toque.clientY,
        t0: performance.now(),
        aberto,
        direcao: null,
        dx: 0,
        largura: menuRef.current?.offsetWidth || 280,
      };
    };

    const aoMover = (evento) => {
      if (!gesto) return;
      const toque = evento.touches[0];
      const dx = toque.clientX - gesto.x0;
      const dy = toque.clientY - gesto.y0;

      if (!gesto.direcao) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        const horizontal = Math.abs(dx) > Math.abs(dy) * 1.5;
        const sentidoCerto = gesto.aberto ? dx < 0 : dx > 0;
        if (!horizontal || !sentidoCerto) {
          gesto = null;
          return;
        }
        gesto.direcao = "horizontal";
      }

      evento.preventDefault();
      gesto.dx = dx;

      const { largura } = gesto;
      const deslocamento = gesto.aberto
        ? Math.min(0, Math.max(-largura, dx))
        : Math.min(0, -largura + dx);
      const progresso = 1 + deslocamento / largura;

      const menu = menuRef.current;
      const overlay = overlayRef.current;
      if (menu) {
        menu.style.transition = "none";
        menu.style.transform = `translateX(${deslocamento}px)`;
      }
      if (overlay) {
        overlay.style.transition = "none";
        overlay.style.visibility = "visible";
        overlay.style.opacity = String(progresso);
      }
    };

    const aoSoltar = () => {
      if (!gesto || !gesto.direcao) {
        gesto = null;
        return;
      }
      const { dx, largura, aberto, t0 } = gesto;
      const velocidade = Math.abs(dx) / Math.max(1, performance.now() - t0);
      const passouDoLimite = Math.abs(dx) > largura * 0.35 || velocidade > 0.45;
      gesto = null;

      limparEstilos();
      setIsOpen(aberto ? !passouDoLimite : passouDoLimite);
    };

    const aoTeclar = (evento) => {
      if (evento.key === "Escape" && abertoRef.current) setIsOpen(false);
    };

    document.addEventListener("touchstart", aoTocar, { passive: true });
    document.addEventListener("touchmove", aoMover, { passive: false });
    document.addEventListener("touchend", aoSoltar);
    document.addEventListener("touchcancel", aoSoltar);
    document.addEventListener("keydown", aoTeclar);

    return () => {
      document.removeEventListener("touchstart", aoTocar);
      document.removeEventListener("touchmove", aoMover);
      document.removeEventListener("touchend", aoSoltar);
      document.removeEventListener("touchcancel", aoSoltar);
      document.removeEventListener("keydown", aoTeclar);
      limparEstilos();
    };
  }, [menuRef, overlayRef, setIsOpen]);

  // Com o menu aberto no celular, a página de trás não rola junto.
  useEffect(() => {
    if (!isOpen || window.innerWidth > LARGURA_MAXIMA_GESTO) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, [isOpen]);
}

function Menu(props) {
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(
    String(obterUsuarioAtualEmCache()?.perfil || "").toUpperCase() === "ADMIN"
  );

  useEffect(() => {
    let ativo = true;

    buscarUsuarioAtual()
      .then((usuario) => {
        if (ativo) setIsAdmin(String(usuario?.perfil || "").toUpperCase() === "ADMIN");
      })
      .catch(() => {
        if (ativo) setIsAdmin(false);
      });

    return () => { ativo = false; };
  }, []);

  const menuRef = useRef(null);
  const overlayRef = useRef(null);

  useGestoMenuLateral({ isOpen, setIsOpen, menuRef, overlayRef });

  const toggleMenu = () => setIsOpen(!isOpen);

  const handleNavigate = (path) => {
    navigate(path);
    setIsOpen(false);
  };

  const handleLogout = async () => {
    try {
      await api.post("usuarios/logout");
      limparUsuarioAtualEmCache();
      navigate("/login");
    } catch (error) {
      console.error("Erro ao realizar logout:", error);
      notificar(mensagemErroApi(error, "Não foi possível encerrar a sessão. Tente novamente."));
    }
  };

  return (
    <>
      <div className="mobile-header">
        <button
          className="hamburger-btn"
          onClick={toggleMenu}
          aria-label="Menu"
        >
          <ion-icon
            name={isOpen ? "close-outline" : "menu-outline"}
          ></ion-icon>
        </button>

        <div className="mobile-logo">
          <h1>Tem na Festa</h1>
        </div>


      </div>

      <div
        ref={overlayRef}
        className={`menu-overlay ${isOpen ? "visivel" : ""}`}
        onClick={() => setIsOpen(false)}
      ></div>

      <aside ref={menuRef} className={`menu ${isOpen ? "open" : ""}`}>
        <div>
          <div className="menu-logo">
            <h1>Tem na Festa</h1>
            <span>Gestão de Pedidos</span>
          </div>

          <nav className="menu-menu">
            <MenuItem
              icon="clipboard-outline"
              text="Visão Geral"
              active={props.active === "paginaInicial"}
              onClick={() => handleNavigate("/visao-geral")}
            />

            <MenuItem
              icon="bag-outline"
              text="Pedidos"
              active={props.active === "pedidos"}
              onClick={() => handleNavigate("/pedidos")}
            />


            <MenuItem
              image={cupcakeIcon}
              text="Produtos"
              active={props.active === "produtos"}
              subItem
              onClick={() => handleNavigate("/produtos")}
            />

            <MenuItem
              icon="people-outline"
              text="Clientes"
              active={props.active === "clientes"}
              subItem
              onClick={() => handleNavigate("/clientes")}
            />

            <MenuItem
              image={campanhaIcon}
              text="Eventos"
              active={props.active === "eventos"}
              subItem
              onClick={() => handleNavigate("/eventos")}
            />


            <MenuItem
              icon="stats-chart-outline"
              text="Relatórios"
              active={props.active === "relatorios"}
              onClick={() => handleNavigate("/relatorios")}
            />

            {isAdmin ? (
              <MenuItem
                icon="id-card-outline"
                text="Usuários"
                active={props.active === "usuarios"}
                onClick={() => handleNavigate("/usuarios")}
              />
            ) : (
              <MenuItem
                icon="person-circle-outline"
                text="Meu perfil"
                active={props.active === "meuPerfil"}
                onClick={() => handleNavigate("/meu-perfil")}
              />
            )}

            {MODO_APP && (
              <MenuItem
                icon="cloud-upload-outline"
                text="Backup"
                active={props.active === "backup"}
                onClick={() => handleNavigate("/backup")}
              />
            )}
          </nav>
        </div>

        <button className="logout-button" onClick={handleLogout}>
          <ion-icon name="log-out-outline"></ion-icon>
          Sair
        </button>
      </aside>

      <NavegacaoInferior active={props.active} onAbrirMenu={() => setIsOpen(true)} />
    </>
  );
}

export default Menu;
