# Tem Na Festa

Sistema interno de gestão de pedidos da confeitaria Tem Na Festa: pedidos sob
encomenda, clientes, produtos, eventos, pagamentos e relatórios. Este
repositório junta tudo o que é preciso para o sistema rodar numa máquina só,
com um `docker compose`, e para ser usado principalmente pelo celular (PWA).
Também gera um app Android que funciona sem servidor (seção 7).

Este README é o resumo único de implementação: o que tem aqui, de onde veio,
como subir, como usar no celular, como manter e o que vem depois.

---

## 1. O que tem neste repositório

| Pasta | O que é | Tecnologia |
|---|---|---|
| `frontend/` | Aplicação web (telas), instalável no celular como app | React 19, Vite 8, vite-plugin-pwa, Nginx |
| `backend/` | API REST (`/api/v1`), regras de negócio, login com JWT em cookie | Java 21, Spring Boot 3, JPA |
| `database/` | Script de criação do banco e massa de demonstração | MySQL 8 |
| `scripts/` | Backup diário do banco | sh |
| `compose.yml` | Sobe banco, backend, frontend, backup e (opcional) túnel HTTPS | Docker Compose |
| `.github/workflows/ci.yml` | Testes do backend e build do frontend a cada PR | GitHub Actions |

```
┌─────────── celular / PC (navegador ou app instalado) ───────────┐
│                       https://seu-dominio                       │
└────────────────────────────────┬────────────────────────────────┘
                (opcional) Cloudflare Tunnel, sem abrir portas
                                 │
                     ┌───────────▼───────────┐
                     │  web (Nginx, porta 80)│  telas + service worker
                     │  /api/* ─────────────►│──┐
                     └───────────────────────┘  │
                                        ┌───────▼────────┐     ┌────────────┐
                                        │ backend :8080  │────►│ db (MySQL) │
                                        └────────────────┘     └─────┬──────┘
                                                                     │ mysqldump 03:00
                                                               ./backups/*.sql.gz
```

### De onde veio cada pasta

As pastas foram trazidas com `git subtree`, então o histórico de commits de
cada repositório original continua aqui (`git log -- backend/`).

| Pasta | Repositório original | Ponto de partida |
|---|---|---|
| `frontend/` | pedrorico79/TEM-NA-FESTA-frontend | `fix/listas-completas-novo-pedido` (72bb0f6), que é a `main` + a correção do novo pedido |
| `backend/` | pedrorico79/TEM-NA-FESTA-backend | `main` (68e57e7) |
| `database/` | pedrorico79/TEM-NA-FESTA-database | `main` (41364c1) |

### O que ficou de fora, de propósito

| Item | Por quê |
|---|---|
| Microsserviço de mensageria (WhatsApp via Whapi) e RabbitMQ | Decisão de deixar de lado. No backend, a porta `PedidoEventPublisherPort` continua, com um adaptador que só registra no log (`NotificacaoDesativadaPedidoEventPublisher`). Para voltar a avisar clientes, basta trocar esse adaptador. |
| Redis (cache das KPIs) | Para um volume baixo de pedidos, o MySQL responde as KPIs na hora. Saíram o cache, as dependências e os `Thread.sleep(5000)` "temporários" que deixavam a tela inicial lenta. |
| Infraestrutura AWS (Terraform, Swarm, ALB, datalake, Lambda, Glue, Athena, Grafana, Alexa) | Era a parte acadêmica do projeto e depende do laboratório da faculdade. Continua no repositório `TEM-NA-FESTA-infraestrutura` como referência. |
| Workflows de deploy para Docker Hub e scripts `publish-to-dockerhub` | Substituídos pelo compose e pelo CI único na raiz. |

---

## 2. Subir o sistema

Serve para um PC da confeitaria (Windows com Docker Desktop/WSL, Linux ou Mac)
ou para uma VPS barata (1 vCPU e 2 GB de RAM bastam).

```bash
git clone <url-deste-repositorio> tem-na-festa
cd tem-na-festa
cp .env.example .env        # edite as senhas, a chave JWT e o administrador
docker compose up -d --build
```

Depois de 1 a 2 minutos o sistema está em `http://localhost:8080` (ou na
`PORTA_WEB` escolhida). Para ver o andamento: `docker compose ps` e
`docker compose logs -f backend`.

### Variáveis do `.env`

| Variável | Para que serve |
|---|---|
| `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | Usuário e senhas do MySQL. Só valem na primeira subida (quando o volume do banco é criado). |
| `JWT_SECRET` | Chave que assina o login. No mínimo 32 caracteres (`openssl rand -base64 48`). |
| `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` | Primeiro administrador. O backend cria esse usuário na subida se o e-mail ainda não existir. Depois do primeiro acesso, apague `ADMIN_SENHA`. |
| `PORTA_WEB` | Porta na máquina (padrão 8080). |
| `URL_PUBLICA` | Endereço(s) por onde o sistema é aberto, separados por vírgula. O backend recusa login vindo de outro endereço (CORS). |
| `COOKIE_SECURE` | `true` quando o acesso é por HTTPS (túnel). `false` em http puro na rede local. |
| `CLOUDFLARE_TUNNEL_TOKEN` | Opcional, ver seção 3. |

### Primeira subida

1. O MySQL roda `database/script-bd-tem-na-festa.sql`: cria as tabelas, os
   perfis (ADMIN, ATENDENTE, CONFEITEIRO) e os métodos de pagamento. Sem dados
   fictícios.
2. O backend cria o administrador do `.env`.
3. Entre com esse e-mail e senha, cadastre os produtos e os usuários.

Para uma base de testes com dados fictícios (nunca na base da confeitaria):
`docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" tem_na_festa' < database/script-inserts-tem-na-festa.sql`

---

## 3. Acessar pelo celular com HTTPS (Cloudflare Tunnel)

O celular só instala o app (PWA) se o endereço for HTTPS. O jeito mais simples
e gratuito, sem abrir portas no roteador e sem IP fixo:

1. Ter um domínio na Cloudflare (um `.com.br` custa cerca de R$ 40 por ano).
2. No painel da Cloudflare: **Zero Trust → Networks → Tunnels → Create a
   tunnel** (tipo Cloudflared). Copie o token.
3. Em **Public Hostname**, aponte por exemplo `pedidos.seudominio.com.br` para
   o serviço `http://web:80`.
4. No `.env`:
   ```
   CLOUDFLARE_TUNNEL_TOKEN=<token>
   URL_PUBLICA=https://pedidos.seudominio.com.br,http://localhost:8080
   COOKIE_SECURE=true
   ```
5. `docker compose --profile tunnel up -d`

Opcional e recomendado: em **Zero Trust → Access**, proteger o endereço para
que só e-mails autorizados cheguem à tela de login.

Sem domínio, na rede da loja, o sistema funciona em `http://IP-do-PC:8080`,
mas o navegador não oferece "instalar app" (fica como site comum).

### Instalar no celular

- **Android (Chrome):** abrir o endereço, menu ⋮ → **Instalar app**.
- **iPhone (Safari):** abrir o endereço, botão Compartilhar → **Adicionar à
  Tela de Início**.

O app abre em tela cheia, com ícone próprio, e tem atalhos para **Novo pedido**
e **Pedidos** (toque longo no ícone, no Android).

---

## 4. O que mudou para o uso no celular (fase 1, PWA)

- **Instalável:** `manifest.webmanifest` com nome, cores, ícones (inclusive
  "maskable" para Android) e atalhos; metatags para iPhone.
- **Service worker** (Workbox, via `vite-plugin-pwa`): guarda o "esqueleto" do
  app (HTML, JS, CSS, imagens, ícones e fontes) para abrir rápido mesmo com
  internet ruim. Os dados da API **nunca** são guardados em cache: pedidos e
  pagamentos sempre vêm do servidor. Versões novas entram sozinhas na próxima
  abertura.
- **Barra de navegação inferior** (telas até 768 px): Início, Pedidos, Novo
  pedido em destaque, Clientes e Mais (abre o menu completo). O botão de
  lembretes e o fim das páginas sobem para não ficar atrás da barra.
- **Mais leve:** imagens redimensionadas (de ~10 MB para ~2 MB no primeiro
  acesso) e a tela de Relatórios, que carrega a biblioteca de gráficos, só é
  baixada quando aberta.
- **Ícones sem CDN:** os ícones (ionicons) eram baixados do unpkg.com a cada
  acesso; agora vêm do próprio sistema.
- **Nginx:** gzip, cache longo para arquivos com hash, `no-cache` no service
  worker e IP real do celular vindo do Cloudflare (usado no limite de
  tentativas de login).
- As telas já tinham layout responsivo; foram conferidas em tela de iPhone
  (390 × 664) sem rolagem lateral.

Também entrou a correção do novo pedido: a busca de clientes e produtos carrega
a lista completa, não só os 20 primeiros.

---

## 5. Manutenção

### Backup

O serviço `backup` faz um `mysqldump` por dia às 03:00 em `./backups/`
(arquivos `.sql.gz`) e apaga os com mais de 14 dias. **Copie essa pasta para
fora da máquina** (Google Drive, pendrive) de tempos em tempos: backup que fica
só no mesmo PC não protege contra perda do PC.

Backup na hora:
```bash
docker compose exec backup sh -c 'mysqldump -h db -u root --single-transaction --routines --no-tablespaces tem_na_festa | gzip > /backups/manual-$(date +%F_%H%M).sql.gz'
```

Restaurar (substitui os dados atuais):
```bash
gunzip -c backups/<arquivo>.sql.gz | docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" tem_na_festa'
```

### Atualizar para uma versão nova

```bash
git pull
docker compose up -d --build
```

O banco fica no volume `tem-na-festa_db_data` e não é apagado. Nunca use
`docker compose down -v` (o `-v` apaga o banco).

### Esquema do banco

O backend sobe com `spring.jpa.hibernate.ddl-auto=update` (padrão do projeto),
que acrescenta colunas novas das entidades. Mudanças que o Hibernate não faz
(renomear, apagar, mudar tipo) vão como script em `database/` e precisam ser
aplicadas à mão, depois de um backup.

---

## 6. Desenvolvimento

```bash
# banco
docker compose up -d db

# backend (porta 8080)
cd backend
DB_URL="jdbc:mysql://localhost:3306/tem_na_festa?useSSL=false&allowPublicKeyRetrieval=true" \
DB_USER=tnf DB_PASSWORD=<senha> JWT_SECRET=<32+ caracteres> \
ADMIN_EMAIL=admin@local ADMIN_SENHA=<senha> ./mvnw spring-boot:run

# frontend (porta 5173)
cd frontend
npm ci
VITE_API_URL=http://localhost:8080/api/v1 npm run dev
```

Para o banco ficar acessível em `localhost:3306` no desenvolvimento, crie um
`compose.override.yml` (fora do Git) com `services: db: ports: ["3306:3306"]`.

- Testes do backend: `cd backend && ./mvnw test`.
- O CI (`.github/workflows/ci.yml`) roda os testes do backend, o build do
  frontend e valida o `compose.yml` em cada PR.
- Merges para a `main` com "Create a merge commit".

### Pendências conhecidas

- `ReciboPedido.jsx` existe mas nenhuma tela o usa.
- A regra do sinal de 50% só existe em `isSinalPago()`; não bloqueia a
  transição de status.
- `npm run lint` acusa avisos antigos no frontend (não bloqueiam o build).
- As telas são responsivas, mas tabelas longas (Usuários, Relatórios) ainda são
  mais confortáveis no computador.

---

## 7. App Android offline (fase 2: Capacitor + SQLite)

Além da versão web (PWA + servidor), o mesmo frontend vira um **app Android
que funciona sem servidor e sem internet**. Tudo fica num banco SQLite dentro
do celular.

### Como funciona

- As telas são as mesmas. No build do app (`npm run build:app`), o axios não
  usa a rede: um *adapter* entrega cada requisição para a **API local** em
  `frontend/src/local/`, que tem as mesmas rotas `/api/v1/...`, as mesmas
  respostas e os mesmos erros do backend Spring.
- As regras do backend (pedidos, máquina de status, pagamentos, relatórios,
  cadastros, usuários) foram reescritas em JavaScript em
  `frontend/src/local/rotas/`. Os cenários dos testes Java foram portados para
  `frontend/src/local/__tests__/` (rodam com `npm test`, sem celular).
- O banco é o próprio SQLite compilado para WebAssembly (sql.js). Ele é gravado
  como arquivo na pasta privada do app depois de cada alteração (arquivo
  temporário + troca, para nunca ficar pela metade). Dinheiro em centavos.
- Na primeira abertura o app pede para criar o administrador. Não é possível
  desativar ou remover o último administrador.
- O compartilhar da ficha do pedido usa o compartilhar nativo do Android.
  Fontes e lista de estados vêm dentro do app; a busca de CEP e de cidades só
  funciona com internet (sem rede, preenche à mão).
- Não tem mensageria (WhatsApp automático): o aviso ao cliente é pelo botão
  Compartilhar.

### Backup (importante)

Os dados ficam **só no celular**. Por isso:

- Menu **Backup > Fazer backup agora** gera o arquivo `.sqlite` e abre o
  compartilhar do Android: mande para o Google Drive, WhatsApp ou e-mail.
- A Visão Geral avisa quando passa **7 dias sem backup**.
- **Restaurar** troca todos os dados pelos do arquivo (também dá para fazer
  na primeira abertura de um celular novo, pelo link "Já tenho um backup").
- O app guarda sozinho uma cópia por dia dentro dele (últimas 7), que ajuda a
  desfazer enganos mas some se o app for desinstalado.
- O backup automático do Android (Google One) também copia os dados do app
  quando está ligado no aparelho (`allowBackup`).

### Gerar e instalar o APK

O GitHub Actions gera o APK (workflow **App Android**): em *Actions > App
Android*, abra a última execução e baixe o artefato `tem-na-festa-apk`.
Descompacte, passe o `app-debug.apk` para o celular e instale (o Android pede
para permitir "instalar apps desta fonte").

Para gerar na máquina (precisa de Node 24, JDK 21 e Android Studio/SDK):

```bash
cd frontend
npm ci
npm run android            # build do app + cap sync
cd android && ./gradlew assembleDebug
# APK em android/app/build/outputs/apk/debug/app-debug.apk
```

Para testar a versão app no navegador do PC (banco no IndexedDB):
`npm run dev:app`.

### iPhone: versão offline no GitHub Pages

O iPhone não instala APK. Para ele, a mesma versão offline (telas iguais, API
local em SQLite) é publicada como PWA no GitHub Pages pelo workflow
`.github/workflows/pages.yml` (a cada push na `main` que mexa no `frontend/`, ou
manualmente). Os dados ficam só no aparelho, guardados pelo navegador; o site
publicado não tem dado nenhum.

- Ativar uma vez: **Settings > Pages > Source = GitHub Actions**. Em repositório
  privado, o Pages exige GitHub Pro (incluído no GitHub Student Developer Pack).
- Build local: `npm run build:pages` (subcaminho em `BASE_PATH`, padrão
  `/tem-na-festa-pwa/`); `npx vite preview --mode pages` para testar.
- No iPhone: abrir o endereço no **Safari**, tocar em Compartilhar >
  **Adicionar à Tela de Início** e só então abrir pelo ícone e criar o
  administrador. O app da Tela de Início guarda os dados separado da aba do
  Safari: o que for criado na aba não aparece no ícone.
- Backup: o botão abre a folha de compartilhar do iPhone (Salvar em Arquivos,
  Drive, WhatsApp). Faça com frequência: se o app for removido da Tela de
  Início, os dados vão junto.

### Próximos passos possíveis

- APK assinado para publicar na Play Store (hoje é APK de teste, *debug*).
- iPhone: o Capacitor também gera iOS, mas exige Mac e conta paga da Apple.
