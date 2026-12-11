import { registrarClientes } from "./clientes";
import { registrarEventos } from "./eventos";
import { registrarGerais } from "./gerais";
import { registrarLembretes } from "./lembretes";
import { registrarPedidos } from "./pedidos";
import { registrarProdutos } from "./produtos";
import { registrarRelatorios } from "./relatorios";
import { registrarUsuarios } from "./usuarios";

export function registrarRotas(r) {
    registrarGerais(r);
    registrarUsuarios(r);
    registrarClientes(r);
    registrarProdutos(r);
    registrarEventos(r);
    registrarLembretes(r);
    registrarRelatorios(r);
    registrarPedidos(r);
}
