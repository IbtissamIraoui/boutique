# US06 (Ikrame) — image de production de Maison Atlas (Next.js + Prisma).
#   docker build -t boutique .
# Contrat avec l'équipe : port 3000, sonde /api/health?probe=live, variables DATABASE_URL et AUTH_SECRET,
# CLI Prisma et seed inclus (deploy/deploy.sh lance « npx prisma migrate deploy » puis « npx prisma db seed »).

ARG NODE_IMAGE=node:22-bookworm-slim

# --- Base commune : OpenSSL est requis par les moteurs Prisma.
FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# --- 1. Toutes les dépendances, aux versions exactes de package-lock.json (couche mise en cache).
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
# Connexions lentes : peu de téléchargements à la fois et plusieurs essais. Le cache garde ce qui est déjà
# téléchargé, même si la construction échoue : la relancer reprend presque où elle s'était arrêtée.
ENV NPM_CONFIG_MAXSOCKETS=4 \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_TIMEOUT=600000
RUN --mount=type=cache,target=/root/.npm \
  for essai in 1 2 3; do npm ci --no-audit --no-fund && exit 0; echo "Essai $essai échoué, nouvel essai"; sleep 5; done; exit 1

# --- 2. Outils de base de données seulement (Prisma + tsx), aux versions du même package-lock.json.
#        Part de l'étape précédente et retire le reste : rien n'est téléchargé deux fois.
FROM deps AS tools
RUN node -e 'const fs=require("fs"),p=require("./package.json"),d={...p.devDependencies,...p.dependencies};p.dependencies=Object.fromEntries(["@prisma/client","prisma","tsx"].map(n=>[n,d[n]]));delete p.devDependencies;fs.writeFileSync("package.json",JSON.stringify(p,null,2))' \
  && npm prune --ignore-scripts --no-audit --no-fund

# --- 3. Compilation de Next.js.
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Mode « standalone » (image légère) activé ici, dans l'image seulement : next.config.mjs n'est pas modifié dans le dépôt.
RUN mv next.config.mjs next.config.base.mjs \
  && echo 'import base from "./next.config.base.mjs"; export default { ...base, output: "standalone" };' > next.config.mjs
# Le moteur pour Alpine (musl) est inutile dans cette image Debian.
RUN npm run build && rm -f node_modules/.prisma/client/*musl*

# --- 4. Image finale : serveur Next.js, outils Prisma, aucun code source inutile.
FROM base AS runner
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    APP_VERSION=${APP_VERSION}
COPY --from=tools --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next/standalone ./
# Client Prisma généré, copié en entier : Next.js n'embarque pas toujours le fichier du moteur.
COPY --from=build --chown=node:node /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# Migrations et données de départ (le seed lit le catalogue dans lib/products.ts).
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/lib/products.ts ./lib/products.ts
COPY --from=build --chown=node:node /app/tsconfig.json ./tsconfig.json

# Jamais root dans le conteneur (utilisateur « node », uid 1000).
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health?probe=live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
