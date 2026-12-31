# hotaru on Cloudflare Workers

Runs the hotaru server in your own Cloudflare account. A Worker checks who is
asking, and one Durable Object runs the Go server, built to WebAssembly.

| Path                     | Who can use it                                 |
| ------------------------ | ---------------------------------------------- |
| `/v1/traces`, `/v1/logs` | applications that send the token               |
| everything else          | people who signed in through Cloudflare Access |

Until you set the token and Access, hotaru refuses everyone.

## Deploy

You need Node.js, pnpm, Go (the versions are in `.node-version` and
`mise.toml`), and a domain on Cloudflare. A `workers.dev` address is not
enough: the Access setting for a whole Worker does not let WebSockets through,
so Access has to protect a host name.

1. In `wrangler.jsonc`, uncomment `routes` and write your host name. Then, in
   this directory:

   ```sh
   pnpm install
   pnpm run deploy            # opens a browser to log in the first time
   pnpm secret OTLP_TOKEN     # paste a long random value, such as from: openssl rand -hex 32
   ```

2. In the Cloudflare dashboard, open Zero Trust > Access controls >
   Applications and add a self-hosted application for the host name, with a
   policy that lets in the people who may see your traces. Under its
   destinations, add the public path override `/v1/*`: applications cannot sign
   in, and hotaru checks their token itself.

3. Copy the Application Audience (AUD) tag of the application. In
   `wrangler.jsonc`, set `ACCESS_AUD` to it and `ACCESS_TEAM_DOMAIN` to
   `https://<your-team>.cloudflareaccess.com`, and run `pnpm run deploy` again.

Open your host name and sign in. The graph is empty until traces arrive.

## Send traces

From an application with an OpenTelemetry SDK, or from a Collector:

```sh
export OTEL_SERVICE_NAME=checkout
export OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=http/protobuf   # or http/json; gRPC does not work here
export OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://hotaru.example.com/v1/traces
export OTEL_EXPORTER_OTLP_TRACES_HEADERS="Authorization=Bearer%20<OTLP_TOKEN>"
```

From another Cloudflare Worker, no code is needed:

1. In the dashboard, open Observability > Destinations and add one of the type
   Traces, with the endpoint `https://hotaru.example.com/v1/traces` and the
   custom header `Authorization: Bearer <OTLP_TOKEN>`.
2. Name it in the `wrangler.jsonc` of that Worker, and deploy it:

   ```jsonc
   "observability": {
     "traces": { "enabled": true, "destinations": ["hotaru"], "persist": false }
   }
   ```

   `persist: false` keeps Cloudflare from also storing the traces, which it
   may charge for.

> [!NOTE]
> We have not yet confirmed which calls of a Worker hotaru can draw. It draws
> spans marked as a client or server call, and Cloudflare, whose tracing is in
> beta, does not document how it marks them. Cloudflare does not pass the trace
> on to services outside it, so their spans are not joined to the Worker's.

Do not turn on this export for hotaru itself: each export would cause the next.

## Settings

They are under `vars` in `wrangler.jsonc`. Deploy again after a change.

| Name           | Default | What it does                                                                                   |
| -------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `HISTORY_SIZE` | `20000` | number of latest calls to keep                                                                 |
| `LOGS_SIZE`    | `0`     | number of latest logs to keep. Read "Show logs" in the main README first                       |
| `MCP`          | `false` | `true` lets AI agents read everything at `/mcp`. They have to pass Access too                  |
| `SPLIT_BY`     |         | `environment`, `namespace` or `environment,namespace`, to tell apart services of the same name |

A Durable Object has 128 MB of memory. With 20,000 calls the Go server took
about 50 MB in our measurement, with 50,000 about 76 MB, and 10,000 logs of 500
bytes added little to that. When the memory runs out, hotaru restarts and
forgets everything.

## Limits and cost

- **The history is only in memory.** It is lost on every deploy, and whenever
  Cloudflare restarts the Durable Object.
- **One instance serves everything.** This suits a team's services, not a large
  system: decoding took about 40 ms of CPU time per 200 spans in our
  measurement. Sample your traces if there are many.
- **It never sleeps.** hotaru wakes itself every 30 seconds so as not to lose the
  history. That is about 11,000 GB-seconds a day, within the 13,000 that the
  free plan includes for all Durable Objects of an account, and within the
  monthly amount of the paid plan. Requests count too, one for each export.
  Check the [current prices](https://developers.cloudflare.com/durable-objects/platform/pricing/).

`pnpm run logs` shows the log. To remove hotaru, delete the Worker and the
Access application in the dashboard.

## Try it on your machine

```sh
echo 'OTLP_TOKEN=test' > .dev.vars
pnpm dev                      # http://localhost:8787, without signing in
```
