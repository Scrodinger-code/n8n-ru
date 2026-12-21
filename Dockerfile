FROM docker.io/n8nio/n8n:3.6.8@sha256:e58f2e66fe8f22ddc13445a3eb7bdbb9417e68fb24565fd680b1db87767ede04
LABEL org.opencontainers.image.description="Unofficial n8n 3.6.8 modification: Russian editor strings by the n8n-ru contributors"
USER root
COPY locales/ru.json /opt/n8n-ru/locales/ru.json
COPY scripts/patch.mjs /opt/n8n-ru/scripts/patch.mjs
COPY locales/langchain.ru.json locales/nodes.ru.json locales/overrides.ru.json /opt/n8n-ru/locales/
COPY scripts/nodes.mjs /opt/n8n-ru/scripts/
COPY scripts/profile.mjs /opt/n8n-ru/scripts/profile.mjs
COPY LICENSE LICENSE.md NOTICE.md /opt/n8n-ru/
COPY scripts/check-nodes.mjs /opt/n8n-ru/scripts/check-nodes.mjs
RUN node /opt/n8n-ru/scripts/check-nodes.mjs && node /opt/n8n-ru/scripts/patch.mjs
USER node
