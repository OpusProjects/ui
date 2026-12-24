# Demo image: the demo and the service it invents, both answered by Vite's
# preview server. The demo is built from the packed files, as an app that
# installs them from a release is, so an image that builds shows that the
# packages hold everything they need.

FROM node:26-alpine
WORKDIR /src
COPY package.json package-lock.json tsconfig.base.json LICENSE ./
COPY packages/ui/package.json packages/ui/
COPY packages/console/package.json packages/console/
COPY demo/package.json demo/
RUN npm ci --no-audit --no-fund
COPY packages/ packages/
COPY demo/ demo/
RUN npm run build:packages && npm run pack:packages
# The workspace links each package to its folder: put what was packed there
# instead, and drop the folder's own build so nothing else can be used.
RUN set -e; for name in ui console; do \
      rm "node_modules/@opusprojects/$name"; \
      mkdir "node_modules/@opusprojects/$name"; \
      tar -xzf release/opusprojects-$name-*.tgz --strip-components=1 \
        -C "node_modules/@opusprojects/$name"; \
      rm -r "packages/$name/dist"; \
    done
# Vite writes its configuration, compiled, beside the demo when it starts.
RUN npm run build -w ui-demo && chown -R node:node demo
USER node
EXPOSE 8080
CMD ["npm", "run", "preview", "-w", "ui-demo", "--", "--host", "0.0.0.0", "--port", "8080", "--strictPort"]
