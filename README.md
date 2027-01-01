<img src="apps/web/public/icon-192.png" alt="" width="96" height="96">

# hotaru

[![CI](https://github.com/tkwsa/hotaru/actions/workflows/ci.yml/badge.svg)](https://github.com/tkwsa/hotaru/actions/workflows/ci.yml)
[![Deploy site](https://github.com/tkwsa/hotaru/actions/workflows/deploy-site.yml/badge.svg)](https://github.com/tkwsa/hotaru/actions/workflows/deploy-site.yml)
[![Release](https://img.shields.io/github/v/release/tkwsa/hotaru)](https://github.com/tkwsa/hotaru/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Visualize service-to-service communication as flowing particles of light.

hotaru (蛍, "firefly") reads OpenTelemetry traces and draws every call between
your services as a particle of light. Busy routes shimmer, quiet ones go dark,
and failed calls fly in red.

**[Live demo](https://hotaru.tkwsa.dev/demo/)** · [Website](https://hotaru.tkwsa.dev)

In the demo, the panel at the top left lets you choose what goes wrong. You can also
link to a scenario: [a database failure](https://hotaru.tkwsa.dev/demo/?scenario=database)
or [slow payments](https://hotaru.tkwsa.dev/demo/?scenario=slow-payment).

![Services connected by lines, with particles of light flowing along them; one is red, above a bar of calls and errors over time](docs/images/hotaru.png)

## Features

- **Real traffic, live**: calls appear within about a second of happening, streamed to the browser over WebSocket.
- **Errors stand out**: a failed call is drawn in red, and you can see the failure travel back up the call chain.
- **Points at the likely cause**: when a service starts failing (at least 5 calls and 10% of them in 30 seconds), hotaru names it, lights up the services the failure reached, and links to a failed trace. It only judges what is traced: if the real cause sends no telemetry, its caller may be named instead, and it can be off while the server is dropping calls to keep up. The live demo breaks a service now and then to show this, or when you choose to.
- **Discovers the map**: services and routes appear as they first talk. The graph is laid out automatically (with ELK, or in a circle when grouped by host), and you can drag, zoom and pan.
- **Shows what each node is**: databases, caches and message destinations get a mark, told by the attributes of the calls and never guessed from names. So does anything that sends no telemetry of its own, which may be a third party or a service you have not instrumented.
- **Details on click**: select a service or a route to see call counts, error rate, and average, p50, p95, p99 and maximum latency, for the last 30 seconds and since you opened the page, with charts of the last 10 minutes. The top left panel shows the same 30 seconds for all traffic.
- **Find and filter**: type part of a name to jump to a service. Narrow the graph to what failed in the last 30 seconds, or to one service and what it talks to directly. The rest is dimmed, not removed, and the counts at the top left still cover all traffic.
- **Follow one request**: open a recent trace from the details to see its calls on a timeline, each under the call that made it, and the route it took through the graph, or paste a trace ID from your logs. Replay it in slow motion to watch only that request move. The list comes from the latest 100,000 calls that the server keeps in memory, so it has traces from before you opened the page and calls that were not drawn. Narrow it to failures or to the last few minutes.
- **Slower than usual**: a route is drawn on a yellow band when its p95 over the last 30 seconds is at least twice, and 100 ms above, that of the 10 minutes before. Both need 20 calls, and only calls since you opened the page count, so a route that was slow before you came looks normal. After 10 minutes, the new speed is the usual one.
- **Go back in time**: a bar along the bottom shows calls and errors over the time the server remembers. Click a spike to watch the traffic from that moment, at up to 16x speed. The details and the trace list follow. The latest 25 seconds or so can only be watched live, because some of their calls may still arrive. A call reported later than that can be missing from the replay. The bar tells since when calls are recorded, and whether older ones were dropped because the history is full. Click that to see how many calls are kept, and for how long they will be at the average rate so far. The live demo has the bar too: it remembers up to about an hour since you opened the page, and only the latest 8 seconds or so are live-only.
- **One bad copy stands out**: if your services report where they run, the details of a service list its pods or hosts, each with its own error rate. Or group the graph by host, to see whether the failing services share a machine.
- **Logs next to the traffic** (opt-in): read the recent logs of a service, or those of one request. The live demo shows made-up ones.
- **Ask an AI agent** (opt-in): connect Claude Code or another MCP client, and ask what is failing and why.
- **Plain OpenTelemetry**: no agent of its own. Anything that exports OTLP traces works, in any language.
- **One small binary**: a Go server that also serves the web UI.

![The detail panel for the route api-gateway → order-service, showing call count, error rate, latency percentiles, charts of the last 10 minutes and recent traces](docs/images/hotaru-detail.png)

![A trace being replayed: nine calls on a timeline, each indented under the call that made it, four of them failed, a line marking the current moment, and the particle of that moment moving along the highlighted route while other traffic is hidden](docs/images/hotaru-trace.png)

## Quick start

With Docker, see it move with made-up traffic:

```sh
docker run --rm -p 127.0.0.1:8080:8080 ghcr.io/tkwsa/hotaru -demo
```

Open http://localhost:8080.

Without Docker, download the file for your computer from the
[latest release](https://github.com/tkwsa/hotaru/releases/latest). It is one
program that needs nothing else, web UI included:

| Computer            | File                         |
| ------------------- | ---------------------------- |
| Mac (Apple silicon) | `hotaru_darwin_arm64.tar.gz` |
| Mac (Intel)         | `hotaru_darwin_amd64.tar.gz` |
| Linux (x86-64)      | `hotaru_linux_amd64.tar.gz`  |
| Linux (Arm)         | `hotaru_linux_arm64.tar.gz`  |
| Windows             | `hotaru_windows_amd64.zip`   |

```sh
curl -LO https://github.com/tkwsa/hotaru/releases/latest/download/hotaru_darwin_arm64.tar.gz
mkdir hotaru && tar -xzf hotaru_darwin_arm64.tar.gz -C hotaru
./hotaru/hotaru -demo
```

Replace the file name with yours from the table. On Windows, unpack the zip file
and run `hotaru.exe -demo` in a terminal.

The programs are not signed, so macOS may refuse one that you downloaded with a
browser. With `curl`, as above, it does not. `checksums.txt` in the release has
the SHA-256 of each file.

### Watch your own services

Start hotaru without `-demo`:

```sh
docker run --rm -p 127.0.0.1:8080:8080 -p 127.0.0.1:4319:4319 ghcr.io/tkwsa/hotaru
```

or `./hotaru/hotaru`. Then have your services, instrumented with OpenTelemetry,
send their traces to port 4319. It takes OTLP over HTTP (protobuf or JSON) and
gRPC, without TLS:

```sh
# HTTP
export OTEL_SERVICE_NAME=checkout                         # each service's name becomes a node
export OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=http/protobuf   # or http/json
export OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:4319/v1/traces
```

```sh
# gRPC
export OTEL_SERVICE_NAME=checkout
export OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=grpc
export OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:4319
```

If you run an OpenTelemetry Collector, add hotaru as an exporter instead. See
[`configs/otel-collector.yaml`](configs/otel-collector.yaml):

```yaml
exporters:
  otlp_http/hotaru:
    endpoint: http://<hotaru-host>:4319
    encoding: proto
    compression: gzip
```

### Try it with an example shop

With Docker Compose, from the source: hotaru, a Collector, and a small shop
whose `payments` service fails 20% of requests.

```sh
git clone https://github.com/tkwsa/hotaru
cd hotaru
docker compose up --build
```

### Show logs

hotaru can also show the logs of a service, and those written during a
request when you open its trace. This is off by default: logs often hold
personal data or secrets, and hotaru has no authentication. Turn it on with
`-logs`:

```sh
docker run --rm -p 127.0.0.1:8080:8080 -p 127.0.0.1:4319:4319 ghcr.io/tkwsa/hotaru -logs 20000
```

Then send OTLP logs to the same port as traces, or uncomment the logs pipeline
in [`configs/otel-collector.yaml`](configs/otel-collector.yaml). A log shows up
in a trace only if the logging library records the trace ID. While you look
at the past, the logs of a service are hidden, since they are always the latest
ones. hotaru keeps the first 2 KB of each log. With 20,000 logs that long, the server used about
95 MB more memory in our measurement.

### Show where services run

Select a service to see the calls and error rate of each pod or host it runs
on. hotaru reads this from the resource attributes of the traces, so there is
nothing to turn on, but your services have to set them. Without them, the list
is not shown.

| Shown as | First of these that is set                              |
| -------- | ------------------------------------------------------- |
| Name     | `k8s.pod.name`, `container.name`, `service.instance.id` |
| Host     | `k8s.node.name`, `host.name`                            |

The Kubernetes attributes processor of the Collector and the OpenTelemetry
Operator add them for you. Otherwise, set them yourself:

```sh
export OTEL_RESOURCE_ATTRIBUTES=host.name=$(hostname)
```

Anyone who can open hotaru can see these names. A call that the service did not
report within about 10 seconds, such as one that was refused, counts as
"Unknown" if the caller knows the service by the same name (`peer.service` or
`server.address`) and `-split-by` adds nothing to that name. Otherwise it goes
to a node of its own.

Once a host name arrives, a switch in the top left panel groups the graph by
host. Select a host to see the services on it, with the calls each received and its
error rate.
Callers and services whose host is not known share the node "unknown", and
calls within one host are not drawn.

### Ask an AI agent

With `-mcp`, AI agents can read what hotaru has recorded over the
[Model Context Protocol](https://modelcontextprotocol.io):

```sh
docker run --rm -p 127.0.0.1:8080:8080 -p 127.0.0.1:4319:4319 ghcr.io/tkwsa/hotaru -mcp -logs 20000
claude mcp add --transport http hotaru http://localhost:8080/mcp   # Claude Code
```

Then ask something like "Which service is failing, and why?".

| Tool                 | Returns                                                         |
| -------------------- | --------------------------------------------------------------- |
| `list_services`      | each service with its calls, error rate, latency and places     |
| `find_failed_traces` | the latest requests in which a call failed                      |
| `get_trace`          | the calls of one request                                        |
| `get_logs`           | the logs of a service or a request, if hotaru runs with `-logs` |

The tools only read. This is off by default because hotaru has no
authentication, and because what the agent reads, logs included, is sent to
the provider of its model. Logs can also hold text written by outsiders, so be
careful with an agent that may act on what it reads without asking you.

### Share it with your team

hotaru has no authentication, and everyone who can open it sees everything it
shows: there are no permissions per person. By default it listens on `localhost`
only, takes no logs, and gives agents no access. (The Docker image listens on
every interface of its container, so publish its ports on `127.0.0.1` as above,
or keep them on a private network.) Before you let others in:

- **Web UI (port 8080)**: put it behind a proxy that signs people in, such as
  oauth2-proxy or Google Cloud IAP, and let only the proxy reach the port. The
  proxy has to pass on the WebSocket at `/ws`. Add the name people open to
  `-allowed-hosts`. If the proxy changes the `Host` header, add the name it sends
  to `-allowed-hosts` instead, and the name people open to `-allowed-origins`.
- **OTLP receiver (port 4319)**: it has no authentication or TLS either. Anyone who
  can reach it can add made-up calls and logs, or push the real ones out of the
  history. Let only your Collector reach it, and set up TLS, authentication and
  limits on the Collector's own receiver.
- **Traces**: hotaru shows the names of services, pods, hosts and spans, and the
  route of HTTP calls. Check that your span names hold no personal data, such as a
  URL with an e-mail address.
- **Logs (`-logs`)**: hotaru does not remove secrets. Do it in the Collector,
  before they are sent.
- **AI agents (`-mcp`)**: they can read all of the above, and what they read is sent
  to the provider of their model. Text in logs and span names can come from
  outsiders and try to give the agent orders, so do not connect hotaru to an agent
  that can change systems or send data without asking you. `/mcp` is on the same
  port as the web UI, so an agent has to get through the proxy too.

This logs pipeline for [`configs/otel-collector.yaml`](configs/otel-collector.yaml)
removes e-mail addresses and common forms of passwords and tokens:

```yaml
processors:
  transform/redact:
    error_mode: propagate # drop the logs rather than send them as they are
    log_statements:
      - 'replace_pattern(log.body.string, "[\\w.+-]+@[\\w-]+\\.[\\w.-]+", "[email]")'
      - 'replace_pattern(log.body.string, "(?i)((?:password|token|secret|api_key)\"?\\s*[=:]\\s*\"?(?:bearer\\s+)?|bearer\\s+)[^\\s\"&,]+", "$${1}[redacted]")'
      # hotaru also shows the message of an exception.
      - 'replace_pattern(log.attributes["exception.message"], "[\\w.+-]+@[\\w-]+\\.[\\w.-]+", "[email]")'
      - 'replace_pattern(log.attributes["exception.message"], "(?i)((?:password|token|secret|api_key)\"?\\s*[=:]\\s*\"?(?:bearer\\s+)?|bearer\\s+)[^\\s\"&,]+", "$${1}[redacted]")'

service:
  pipelines:
    logs:
      receivers: [otlp]
      processors: [memory_limiter, transform/redact]
      exporters: [otlp_http/hotaru]
```

Patterns only find what they describe: a password with a space in it, or a
person's name, gets through. Try them on your own logs first, and leave `-logs`
off if a leak would be serious.

### Run it on Cloudflare

hotaru also runs on Cloudflare Workers, with no server of your own to look
after. Cloudflare Access signs people in, and applications send traces with a
token. See [apps/cloudflare](apps/cloudflare/README.md).

## How it works

```mermaid
flowchart LR
  services["Your services<br/>(OpenTelemetry SDK)"] -- OTLP --> collector["OpenTelemetry<br/>Collector"]
  collector -- "OTLP/HTTP :4319" --> receiver
  subgraph server["hotaru server (Go)"]
    receiver["Receiver<br/>pairs spans into calls"] --> hub["Topology + WebSocket hub"]
  end
  hub -- "WebSocket /ws" --> browser["Browser<br/>React + PixiJS"]
```

An OpenTelemetry span describes one side of a call, so hotaru pairs each
caller span with its callee span to get one call from a source service to a
target service:

| Span                                                                                                        | Becomes                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLIENT` / `PRODUCER` span in service A, and the `SERVER` / `CONSUMER` span in service B whose parent it is | one call A → B. Its timing comes from the caller's span, which includes the network, and it is an error if either span has an error status. |
| Database client span (`db.system.name`)                                                                     | a call to a node named after the database system, drawn at once                                                                             |
| Caller span whose callee never reports (for example, an external API)                                       | after 10 seconds, a call to `peer.service`, `server.address` or a similar attribute                                                         |
| Callee span with no caller, root spans                                                                      | ignored                                                                                                                                     |
| Internal span                                                                                               | not drawn, but used to tell which call the calls inside it were made for                                                                    |

A call is shown without its caller if the spans between the two reach hotaru
after the call was drawn, for example in a later export batch.

These calls are not drawn:

- The caller did not report: requests from browsers and other clients without
  OpenTelemetry, or a caller dropped by sampling.
- hotaru cannot tell the callee: its span did not arrive within 10 seconds of
  the caller's, or does not have the caller's as its parent because the trace
  context was not passed on, and the caller's span has no attribute that names
  it. If it has one, the call is drawn to that name. A line is therefore no
  proof that the trace context was passed on.
- A call within one service, or one that names a service of the same name and
  whose callee did not report.

Services are told apart by `service.name` only. If hotaru gets data from
several environments or namespaces, `-split-by environment,namespace` draws
`staging/shop/orders` and `production/shop/orders` as separate nodes. It reads
`deployment.environment.name` (or `deployment.environment`) and
`service.namespace` (or `k8s.namespace.name`), and leaves out what a service
does not report. Logs need the same attributes as traces to be found by service.

With `-split-by`, a call whose callee did not report goes to the name its caller
gives, without the environment, even if that service usually reports. If
`staging/orders` refuses connections, look for the failures at `orders`.
Databases are shared by all environments in the same way.

The server forgets services and routes without calls for 24 hours, and keeps
at most 1,000 services, dropping the ones without calls the longest. An open
page keeps showing them until it is reloaded or reconnects.

A message with several consumers (fan-out) becomes one call per consuming
service, as long as each consumer reports within 10 seconds of the producer.

The protocol label comes from `rpc.system`, `messaging.system`,
`db.system.name` or the HTTP method attributes. The operation is
`METHOD /route` when the span has `http.route`.

Particles take longer for slower calls, on a log scale capped at 2.4
seconds, so a 2 ms call and a 400 ms call both stay visible.

### Server options

| Flag               | Default          |                                                                                                                                                   |
| ------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-addr`            | `localhost:8080` | Web UI and WebSocket                                                                                                                              |
| `-otlp-addr`       | `localhost:4319` | OTLP receiver: HTTP (protobuf or JSON) and gRPC on one port. Empty disables it.                                                                   |
| `-web-dir`         |                  | Serve this web UI (`apps/web` built with `--mode server`) instead of the built-in one                                                             |
| `-allowed-origins` |                  | Comma-separated hosts of other origins allowed to connect, such as `localhost:5173` (same-origin is always allowed)                               |
| `-allowed-hosts`   |                  | Comma-separated host names to serve besides `localhost` and IP addresses, such as `hotaru.example.com` or `*.example.com`. `*` allows every name. |
| `-split-by`        |                  | Comma-separated attributes that tell apart services of the same name: `environment`, `namespace`                                                  |
| `-history`         | `100000`         | Number of latest calls to keep in memory, for the time bar and for listing and finding traces. 0 keeps none.                                      |
| `-logs`            | `0`              | Number of latest log records to keep in memory, such as `20000`. 0 takes no logs.                                                                 |
| `-mcp`             | `false`          | Let AI agents read the calls and logs at `/mcp`. Anyone who can open the web UI can use it                                                        |
| `-demo`            | `false`          | Generate fake traffic                                                                                                                             |
| `-version`         |                  | Print the version and exit                                                                                                                        |

The receiver forwards at most 500 calls per second to browsers. Calls beyond
that are not drawn, but still kept in the history. The server counts every call
it takes and sends the totals to the browsers once a second, so the numbers in
the details include them. They start when you open the page, and miss the calls
made while the connection is lost; the details tell for how long that was. The
history has those calls, as long as it kept them: not if it filled up since, the
server was restarted, or it runs with `-history 0`. The top left panel tells when only a part is
drawn. If more than 1,000 combinations of a route, a calling host and a place
are active within a second, the rest are counted with an unknown place. Spans that never reach hotaru, for example because of sampling, are not counted.

If you open hotaru by a name, such as `http://hotaru.example.com` or the name of
a machine or container, it answers "403 Forbidden" until you add that name to
`-allowed-hosts`, without the port. Behind a proxy that changes the Host header,
add the name the proxy sends; the answer shows it. This keeps web pages you visit from reading your data by
pointing their own domain at hotaru (DNS rebinding). It is not authentication.

The history and the logs are lost when the server restarts. Anyone who can
open the web UI can read them.

## Performance

Open the demo with `?stats` to see the frame rate and particle count, and
with `?rate=N` to generate a steady N calls per second, without scenarios. For example,
[`/demo/?stats&rate=300`](https://hotaru.tkwsa.dev/demo/?stats&rate=300).

Measured in headless Chromium with **software rendering (SwiftShader, no
GPU)**, at 1280×800, on an Intel Core i3-10100F under WSL2. This is a worst
case. A real GPU should do much better, and measurements from one are
welcome.

| Calls / s | Particles on screen | FPS (median) | Main-thread CPU |
| --------: | ------------------: | -----------: | --------------: |
|        10 |                  15 |           60 |              3% |
|       100 |                 146 |           60 |              4% |
|       300 |                 440 |           30 |              5% |
|     1,000 |               1,700 |           15 |              7% |
|     2,000 |   1,975 (cap 2,000) |           15 |              8% |

The JavaScript side of each frame stays under 10% of the main thread. The
frame rate is limited by rasterizing the glow sprites, which is the GPU's job
on real hardware. At most 2,000 particles are in flight at once; calls beyond
that are not drawn, though they are still counted in the details.

## Development

Requirements:

- Node.js 24 and pnpm. Run `corepack enable` to get the pnpm version pinned in `package.json`.
- Go and golangci-lint, at the versions in [`mise.toml`](mise.toml). `mise install` sets both up.

```sh
pnpm install
pnpm dev            # web UI with in-browser demo traffic, http://localhost:5173
```

With the Go server:

```sh
pnpm server         # server with fake traffic (-demo)
pnpm dev:server     # web UI connected to the server
```

With real traces, run each of these in its own terminal:

```sh
pnpm server:live                              # server without fake traffic
otelcol --config configs/otel-collector.yaml  # OpenTelemetry Collector
pnpm example                                  # the example shop
pnpm dev:server
```

Checks, which CI also runs:

```sh
pnpm check && pnpm typecheck && pnpm test && pnpm build
pnpm lint:go-funclit
(cd apps/server && go vet ./... && golangci-lint run && go test -race ./...)
```

Code rules, kept by Biome (`biome.json`) and golangci-lint (`.golangci.yml`):

- Functions have names: no arrow functions in TypeScript, no anonymous functions in Go.
- Files stay within 100 lines.
- `if` bodies always have braces.

Tests are exempt: TypeScript tests live in the `tests/` of each app, Go tests in `_test.go` files.

Repository layout:

| Path                     |                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `apps/web`               | Web UI: React for the UI, PixiJS for drawing, ELK for layout, Zustand for statistics |
| `apps/server`            | Go server: OTLP receiver, span pairing, topology, history, WebSocket hub             |
| `apps/site`              | The website, with the demo at `/demo/`                                               |
| `apps/cloudflare`        | hotaru on Cloudflare Workers, with the Go server built to WebAssembly                |
| `schemas`                | Message schema and fixtures shared by the Go and TypeScript tests                    |
| `examples/microservices` | The example shop, instrumented with the OpenTelemetry Go SDK                         |
| `configs`                | OpenTelemetry Collector configuration                                                |
| `tools/nofunclit`        | Check that reports anonymous functions in Go (`pnpm lint:go-funclit`)                |
| `tools/release`          | Scripts that build the files of a release                                            |

## License

[MIT](LICENSE). Colors come from the Sumi theme of
[wanoiro](https://wanoiro.tkwsa.dev), a palette of traditional Japanese colors.
