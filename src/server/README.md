# Servidor do GUERRA SC

Um único processo Node (`Server.ts`) faz tudo numa porta só (`PORT`, padrão 3000):

- serve o cliente já compilado (`static/`, com versões `.br`/`.gz` pré-comprimidas);
- API das salas (`/api/...`, também aceita o prefixo antigo `/w0/api/...`);
- WebSocket das partidas (qualquer caminho, o cliente usa `/w0`);
- rodízio das partidas públicas (`PublicLobbies.ts`);
- `GET /healthz` para o health check do Render.

Limites e variáveis de ambiente: `Limits.ts` e `DEPLOY.md`.
