# Stage 1: Build
FROM node:22-alpine AS build
# Valores embutidos no JavaScript pelo Vite no build; o compose da raiz passa
# cada um como build arg (VITE_API_URL=/api/v1 e o CNPJ do .env).
ARG VITE_CNPJ
ARG VITE_API_URL
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Run
FROM nginx:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
