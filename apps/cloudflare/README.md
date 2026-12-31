# hotaru on Cloudflare Workers

Runs the hotaru server in your own Cloudflare account. A Worker checks who is
asking, and one Durable Object runs the Go server, built to WebAssembly.

| Path                     | Who can use it                                 |
| ------------------------ | ---------------------------------------------- |
| `/v1/traces`, `/v1/logs` | applications that send the token               |
| everything else          | people who signed in through Cloudflare Access |

Until you set the token and Access, hotaru refuses everyone.

## Deploy

You need a domain on Cloudflare and a GitHub or GitLab account. Cloudflare
builds hotaru, so Go and pnpm are not needed on your machine. A `workers.dev`
address is not enough: the Access setting for a whole Worker does not let
WebSockets through, so Access has to protect a host name.

### 1. Make a repository for your settings

It holds your settings and the version of hotaru to use, so there is no need to
fork hotaru. It can be private.

```sh
mkdir my-hotaru && cd my-hotaru && git init -b main
git submodule add https://github.com/tkwsa/hotaru.git hotaru
git -C hotaru checkout v0.6.0     # the latest release
git add hotaru
cp hotaru/apps/cloudflare/wrangler.jsonc .
```

In the copied `wrangler.jsonc`:

- set `name` to a name that no other Worker of your account has. **Deploying
  replaces a Worker of the same name.**
- uncomment `routes` and write your host name
- set `main` to `hotaru/apps/cloudflare/src/worker.ts`
- set `directory` under `assets` to `./hotaru/apps/cloudflare/dist/web`
- remove the line `$schema`

Add this `package.json`, then commit everything and push it:

```json
{
  "private": true,
  "packageManager": "pnpm@12.25.1",
  "scripts": {
    "deploy": "git submodule update --init && pnpm --dir hotaru install --frozen-lockfile && pnpm --dir hotaru/apps/cloudflare run deploy --config ../../../wrangler.jsonc"
  }
}
```

### 2. Let Cloudflare build it

In the Cloudflare dashboard, open Workers & Pages, create an application from
your repository, and set:

| Setting                               | Value                      |
| ------------------------------------- | -------------------------- |
| Name                                  | `name` in `wrangler.jsonc` |
| Build command                         | (empty)                    |
| Deploy command                        | `pnpm run deploy`          |
| Path                                  | `/`                        |
| Build variable `GO_VERSION`           | `1.27.5`                   |
| Build variable `NODE_VERSION`         | `24`                       |
| Builds for branches other than `main` | off                        |

From now on, every push to `main` deploys. hotaru still refuses everyone.

### 3. Let applications in

In the settings of the Worker, under Variables and Secrets (not the build
variables), add a secret named `OTLP_TOKEN` with a long random value, such as
from `openssl rand -hex 32`. Keep the value: applications have to send it.

### 4. Let people in

1. Open Zero Trust > Access controls > Applications and add a self-hosted
   application for your host name, **with an empty path**, and a policy that
   allows only the people who may see your traces.
2. Under its destinations, add the public path override `/v1/*`: applications
   cannot sign in, and hotaru checks their token itself. Or add a second
   application for the path `v1/*`, with a policy that bypasses everyone.
3. Set these two in `wrangler.jsonc` and push. They are not secret. Do not set
   them in the dashboard: the next deploy would overwrite them.
   - `ACCESS_TEAM_DOMAIN`: `https://<your-team>.cloudflareaccess.com`, shown in
     Zero Trust > Settings
   - `ACCESS_AUD`: the Application Audience (AUD) tag, shown when you edit the
     application, under Additional settings

### 5. Check it from outside

```sh
curl -sI https://hotaru.example.com/ | grep -i -e '^HTTP' -e '^location'
# 302, and a location at your-team.cloudflareaccess.com
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://hotaru.example.com/v1/traces
# 401
```

| If you see             | Then                                                                      |
| ---------------------- | ------------------------------------------------------------------------- |
| `503` for `/`          | Access does not cover the host name, or the two settings are not deployed |
| `403` for `/`          | Access does not cover the host name                                       |
| `302` for `/v1/traces` | the public path of step 4 is missing                                      |
| `503` for `/v1/traces` | `OTLP_TOKEN` is not set                                                   |

Then open your host name and sign in. The graph is empty until traces arrive.

### Update hotaru

```sh
git -C hotaru fetch --tags && git -C hotaru checkout <new version>
git commit -am "Update hotaru" && git push
```

Compare your `wrangler.jsonc` with the one in `hotaru/apps/cloudflare`, in case
the new version needs a new setting.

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

The first traces can take a few minutes to arrive. We have confirmed that
hotaru draws the `fetch` calls of a Worker, each to the host name it called, and
its D1 queries. We have not tried calls to other bindings. Cloudflare does not
pass the trace on to services outside it, so their spans are not joined to the
Worker's.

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

The log is in the dashboard, under Logs of the Worker. To remove hotaru, delete
the Worker and the Access application in the dashboard.

## Try it on your machine

This needs Node.js, pnpm and Go. In this directory:

```sh
pnpm install
echo 'OTLP_TOKEN=test' > .dev.vars
pnpm dev                      # http://localhost:8787, without signing in
```
