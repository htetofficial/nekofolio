FROM node:22-alpine
WORKDIR /app
COPY neko-wiki-server.mjs ./neko-wiki-server.mjs
ENV PORT=8787
ENV HOST=0.0.0.0
EXPOSE 8787
CMD ["node", "neko-wiki-server.mjs"]
