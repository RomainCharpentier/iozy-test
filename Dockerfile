# IozyTest en un seul conteneur : le serveur Node sert le front construit,
# l'API et Socket.IO sous un même préfixe (/test par défaut), pour vivre à
# côté d'IozyCore derrière son nginx. Le préfixe se change à la construction
# (--build-arg IOZYTEST_BASE_PATH=...) : le front est compilé avec, le serveur
# le lit à l'exécution, les deux restent d'accord.
#
# Construit depuis la racine de CE dépôt. La charte IozyKit est une dépendance
# épinglée sur un tag (archive du dépôt IozyKit, voir package.json) : npm la
# télécharge, rien n'est copié d'un dossier voisin.

# --- Construction du front ---
FROM node:22-alpine AS build
WORKDIR /build
ARG IOZYTEST_BASE_PATH=/test
ENV IOZYTEST_BASE_PATH=$IOZYTEST_BASE_PATH
COPY package.json package-lock.json ./
RUN npm ci
COPY . ./
RUN npm run build
# Les commits de main, du plus récent au plus ancien : leur rang donne la version (1.0.N).
# Sans réseau le fichier reste vide, et le serveur demande le rang à GitHub.
RUN touch /commits.txt && { apk add --no-cache git \
  && git clone --quiet --bare --single-branch --filter=tree:0 https://github.com/RomainCharpentier/iozy-test.git /history \
  && git -C /history rev-list --topo-order HEAD > /commits.txt; } || echo "Historique indisponible"

# --- Exécution ---
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
# Le jeu de données livré ; un volume monté sur /app/data le reprend au
# premier démarrage puis garde les questions ajoutées.
COPY data ./data
COPY --from=build /build/dist ./dist
COPY --from=build /commits.txt ./server/config/commits.txt
# Le commit construit (--build-arg IOZYTEST_COMMIT=$(git rev-parse --short HEAD)) :
# /api/health, que le pied de page affiche ; .git n'est pas copié dans l'image.
ARG IOZYTEST_COMMIT=
ENV IOZYTEST_COMMIT=$IOZYTEST_COMMIT
ARG IOZYTEST_BASE_PATH=/test
ENV IOZYTEST_BASE_PATH=$IOZYTEST_BASE_PATH     IOZYTEST_STATIC_DIR=/app/dist     PORT=3001
EXPOSE 3001
CMD ["node", "server/index.js"]
