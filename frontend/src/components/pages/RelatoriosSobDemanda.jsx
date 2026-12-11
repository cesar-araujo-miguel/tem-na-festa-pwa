import { lazy, Suspense } from "react";
import LoadingState from "../shared/LoadingState";

// Relatórios usa a biblioteca de gráficos (recharts), a parte mais pesada do app.
// Carregando só quando a tela é aberta, o celular baixa bem menos na primeira visita.
// Se uma versão nova foi publicada enquanto o app estava aberto, o arquivo antigo
// some do servidor: recarrega a página para pegar a versão nova.
const Relatorios = lazy(() =>
  import("./Relatorios").catch(() => {
    window.location.reload();
    return new Promise(() => {});
  })
);

function RelatoriosSobDemanda() {
  return (
    <Suspense fallback={<LoadingState label="Carregando relatórios…" />}>
      <Relatorios />
    </Suspense>
  );
}

export default RelatoriosSobDemanda;
