// Build do app Android (offline): `npm run build:app` (vite --mode app, ver vite.config.js). Nele o sistema não fala
// com servidor nenhum: as requisições vão para a API local em src/local, que
// grava num SQLite dentro do celular. No build web (PWA/compose) é false.
export const MODO_APP = import.meta.env.VITE_MODO === "app";
