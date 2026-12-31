# The hotaru image: the Go server, which also serves the web UI, so the
# browser reaches the WebSocket on the same origin.
#
# Releases publish it as ghcr.io/tkwsa/hotaru. To build it yourself:
#
#   docker build -t hotaru .
#   docker run --rm -p 127.0.0.1:8080:8080 -p 127.0.0.1:4319:4319 hotaru
#
# Open http://localhost:8080 and send OTLP traces to port 4319, or put
# an OpenTelemetry Collector in front (see compose.yaml).

# The build stages run on the builder's platform and cross-compile, so a
# multi-platform build needs no emulation.
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web
WORKDIR /src
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @hotaru/web
COPY schemas schemas
COPY apps/web apps/web
# --mode server: the UI connects to the server instead of running the demo
RUN pnpm --filter @hotaru/web build --mode server

FROM --platform=$BUILDPLATFORM golang:1.27.5 AS server
ARG TARGETOS TARGETARCH
WORKDIR /src/apps/server
COPY apps/server/go.mod apps/server/go.sum ./
RUN go mod download
COPY apps/server ./
COPY tools/release/embed-web.sh /src/tools/release/
COPY --from=web /src/apps/web/dist /web
RUN /src/tools/release/embed-web.sh /web
ARG VERSION=dev
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -tags webui \
  -ldflags="-s -w -X main.version=$VERSION" -o /out/hotaru ./cmd/hotaru-server

FROM gcr.io/distroless/static-debian12:nonroot
LABEL org.opencontainers.image.source="https://github.com/tkwsa/hotaru" \
      org.opencontainers.image.licenses="MIT"
COPY --from=server /out/hotaru /hotaru
EXPOSE 8080 4319
# Listen on every interface: inside a container, localhost is unreachable
# from outside. Publish the ports on 127.0.0.1 to keep them off the network.
ENTRYPOINT ["/hotaru", "-addr", ":8080", "-otlp-addr", ":4319"]
