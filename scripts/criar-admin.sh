#!/bin/sh
# Cria o primeiro administrador (rodar uma vez, com o compose no ar).
#   ./scripts/criar-admin.sh "Nome" email@exemplo.com
# A senha é pedida sem aparecer na tela.
set -eu
cd "$(dirname "$0")/.."
NOME=${1:?informe o nome}; EMAIL=${2:?informe o e-mail}
printf 'Senha do administrador: '; stty -echo; read -r SENHA; stty echo; echo
[ ${#SENHA} -ge 8 ] || { echo "A senha precisa de pelo menos 8 caracteres." >&2; exit 1; }
HASH=$(docker run --rm httpd:2.4-alpine htpasswd -nbBC 10 x "$SENHA" | cut -d: -f2 | tr -d '\n')
NOME_SQL=$(printf %s "$NOME" | sed "s/'/''/g"); EMAIL_SQL=$(printf %s "$EMAIL" | sed "s/'/''/g")
docker compose exec -T db sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" tem_na_festa' <<SQL
INSERT INTO usuario (nome, email, senha, is_ativo, is_deletado, data_criacao, perfil_id)
SELECT '$NOME_SQL', '$EMAIL_SQL', '$HASH', TRUE, FALSE, NOW(), id FROM perfil WHERE nome = 'ADMIN';
SQL
echo "Administrador $EMAIL criado."
