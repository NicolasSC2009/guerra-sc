# GUERRA SC - imagem para rodar o servidor (Render com Docker, ou local).
# O render.yaml usa o modo Node nativo do Render; este Dockerfile e a
# alternativa (e o que o teste local usa para simular o Render).
#
#   docker build -t guerra-sc .
#   docker run --rm -p 3000:10000 guerra-sc     ->  http://localhost:3000

# ---- 1) build: instala tudo e compila cliente + servidor ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV HUSKY=0
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build

# ---- 2) execucao: so o Node, o servidor em 1 arquivo e o cliente ----
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    GAME_ENV=prod \
    PORT=10000
COPY --from=build /app/build ./build
COPY --from=build /app/static ./static
COPY LICENSE LICENSES.md ./
USER node
EXPOSE 10000
CMD ["node", "--max-old-space-size=384", "build/server.mjs"]
