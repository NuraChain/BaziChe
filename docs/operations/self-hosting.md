# Running Baziche on a server

The way from a clean clone to a server people can reach. Once it runs, [rollout.md](rollout.md) says
how to update it, roll it back and keep its database safe, and [runbooks.md](runbooks.md) what to do
about each alert it raises.

## What it needs

- **Node.js 24.11 or newer.**
- **PostgreSQL** with the `citext` and `pgcrypto` extensions available (most distributions ship them
  in their contrib package); the server creates both in its database. It is developed on
  PostgreSQL 18.
- **A reverse proxy in front**, such as nginx or Traefik, for TLS, the security headers,
  compression and the per-address limits (step 5). The server speaks plain HTTP, and in production it
  trusts `X-Forwarded-For`, so nothing but the proxy may reach its port: a port anybody else can
  reach lets a caller choose their own address.

**Run one process for each database.** One process serves the api, the realtime connection and the
pages. Who is online, quick play's picture of who is waiting, voice calls and every live update are
kept by the process that holds a player's connection, so players on two servers cannot find, hear or
reach each other, and each server would stand up the other's waiting players. A server that finds
another one using its database says so in its log.

## From a clone to a running server

1. As an ordinary account, not root (`sudo adduser nura`, say), clone the repository and run
   `npm ci` at its root. The server runs as whoever owns the clone.

2. Write the root `.env`. `npm run setup` writes one for this machine: it asks which database to use
   (Enter takes `baziche` on the local Postgres, as the user `postgres`), asks for that user's
   password when Postgres wants one, creates the database when it does not exist, and writes every
   name `.env.example` has, with a session secret made there, `HOST=127.0.0.1`, and the example's
   values for the rest. Copying `.env.example` by hand works too. Either way, every name must stay
   written, and three are yours to check:

   - `DATABASE_URL`: the database, empty the first time;
   - `SESSION_SECRET`: a long random string, such as the output of `openssl rand -hex 32`;
   - `PUBLIC_ORIGIN`: the address people use, such as `https://play.example.com`. It is the site
     in every sign-in message, the realtime origin check, the check every write is held to, and the
     cookie's site.

   Two more come with the project's own values in the example:

   - `ADMIN_WALLET_ADDRESS`: the wallet that opens `/admin` as its owner. Write your own.
   - The NuraChain block, `NURA_CHAIN_ID` to `NURA_MARKETS_ADDRESS`: the public NuraChain
     deployment. With it, the server verifies smart-contract wallets, reads people's on-chain
     profiles and NFTs, and offers donations, which it confirms on NuraChain. Paid tables, the shop
     and markets also need `NURA_REFEREE_KEY`, the key of the address those contracts name as their
     referee, seller and operator, so without it they stay off; a deployment of the contracts of your
     own ([NuraChain/SmartContract](https://github.com/NuraChain/SmartContract)) names a key of your
     own. Write the block empty and the server reads no chain at all.

   The server refuses to start with a `SESSION_SECRET` shorter than 32 characters, or a
   `PUBLIC_ORIGIN` that carries a path or an ending slash, or is plain http anywhere but this
   machine, and says which. A name taken out of the file stops it too, and it names the name. An
   optional feature (push notifications, the chain, metrics) stays off while its values are written
   empty. It listens on `HOST` at `PORT` (4900): `127.0.0.1` on the machine the proxy runs on, so
   nothing reaches it any other way. It runs as production whenever it is not started by
   `npm run dev`.

3. `npm run build`

4. `npm start`, kept running by whatever supervises processes on the machine. The logs are in
   `.logs/`. Every start brings the database to the version it was built for, by itself: the first
   builds the schema on an empty database, and each after applies the migrations an update brought,
   one at a time ([rollout.md](rollout.md)). Take a dump before starting an update all the same.

5. Point the proxy at `http://127.0.0.1:4900` (or the `PORT` you wrote), upgrading the WebSocket
   on `/ws`. The proxy owns the edge, and the server does none of it itself: TLS and HSTS, the
   security headers, compressing what the server writes, and the ceiling on how often one address
   may call `/api` and open `/ws` (`API_RATE_MAX` a minute, 600 by default; the two sign-in routes
   keep a tighter ceiling inside the server as well). With nginx:

   ```nginx
   # http context
   map $http_upgrade $connection_upgrade { default upgrade; '' close; }

   limit_req_zone $binary_remote_addr zone=baziche_api:10m rate=10r/s;   # API_RATE_MAX 600 a minute
   limit_req_zone $binary_remote_addr zone=baziche_ws:10m rate=5r/s;     # socket handshakes, 300 a minute
   limit_req_status 429;

   upstream baziche {
       server 127.0.0.1:4900;
       keepalive 32;
       keepalive_timeout 4s;      # under the server's own 5 s, or a reused connection can meet its close
   }

   server {
       server_name play.example.com;
       client_max_body_size 64m;

       add_header Strict-Transport-Security "max-age=15552000" always;
       add_header X-Content-Type-Options nosniff always;
       add_header X-Frame-Options SAMEORIGIN always;
       add_header Referrer-Policy no-referrer always;
       add_header X-DNS-Prefetch-Control off always;

       gzip on;
       gzip_proxied any;
       gzip_types text/css application/javascript application/json image/svg+xml text/plain;

       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_set_header X-Request-Id $request_id;
       proxy_set_header Connection "";

       location / {
           proxy_pass http://baziche;
       }

       location /api/ {
           limit_req zone=baziche_api burst=100 nodelay;
           proxy_pass http://baziche;
       }

       location = /ws {
           limit_req zone=baziche_ws burst=50 nodelay;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection $connection_upgrade;
           proxy_read_timeout 60s;    # past the server's 15 s heartbeat and 10 s wait for its pong
           proxy_pass http://baziche;
       }
   }
   ```

   `client_max_body_size` is there for files sent in the chat: a video or a file is up to 50 MiB
   sealed (a voice message up to 6 MiB), and nginx refuses a body over 1 MB unless told otherwise,
   so without it nothing larger than a short voice message would ever arrive. `X-Forwarded-For` has
   to be appended to, as `$proxy_add_x_forwarded_for` does: the server reads the last address on it,
   the one this proxy wrote, and nothing a caller wrote before it. Behind a second hop (a CDN in
   front of nginx) that last address is the CDN's; give nginx `real_ip_header` and
   `set_real_ip_from` for it first.

   With Traefik (Dokploy's proxy), the same as labels on the container:

   ```yaml
   traefik.http.routers.baziche.middlewares: baziche-edge,baziche-gzip
   traefik.http.middlewares.baziche-gzip.compress: "true"
   traefik.http.middlewares.baziche-edge.headers.stsSeconds: "15552000"
   traefik.http.middlewares.baziche-edge.headers.contentTypeNosniff: "true"
   traefik.http.middlewares.baziche-edge.headers.customFrameOptionsValue: SAMEORIGIN
   traefik.http.middlewares.baziche-edge.headers.referrerPolicy: no-referrer
   traefik.http.middlewares.baziche-edge.headers.customResponseHeaders.X-DNS-Prefetch-Control: "off"

   # /api and /ws on routers of their own, each with its ceiling
   traefik.http.routers.baziche-api.rule: Host(`play.example.com`) && PathPrefix(`/api/`)
   traefik.http.routers.baziche-api.middlewares: baziche-edge,baziche-gzip,baziche-api-limit
   traefik.http.middlewares.baziche-api-limit.ratelimit.average: "10"
   traefik.http.middlewares.baziche-api-limit.ratelimit.burst: "100"
   traefik.http.routers.baziche-ws.rule: Host(`play.example.com`) && Path(`/ws`)
   traefik.http.routers.baziche-ws.middlewares: baziche-edge,baziche-ws-limit
   traefik.http.middlewares.baziche-ws-limit.ratelimit.average: "5"
   traefik.http.middlewares.baziche-ws-limit.ratelimit.burst: "50"
   ```

   Traefik keeps an idle connection to the server for 90 s by default; set its
   `serversTransport` `forwardingTimeouts.idleConnTimeout` under 5 s, the server's own. It passes
   `Host` and the WebSocket upgrade as they come, appends to `X-Forwarded-For`, and has no limit on a
   request's body unless one is set.

6. Check it: `curl -s http://127.0.0.1:4900/api/healthz` answers
   `{"status":"ok","database":true}`.

## Many players

Every player holds one realtime connection, which is two for the proxy (the player's, and its own to
the server), so nginx's default `worker_connections` (512, or 768 in Debian's `nginx.conf`) carries
only a few hundred players for each worker. For thousands, raise it in the `events` block
(`worker_connections 8192;`) with the files a worker may hold open (`worker_rlimit_nofile 16384;` at
the top level). The server itself takes up to 4,000 realtime connections and turns the next one
away; how it was measured is in
[the socket audit](../design/2026-10-28-socket-audit.md).

## Calls and voice

Voice needs nothing set up: no STUN or TURN server is used, and none is asked for. Two people whose
browsers can reach each other talk on a direct line; everybody else is carried by this server over
the realtime connection they already have, and so is every group's voice chat, whoever is in it.
What that costs is bandwidth: about 40 kbps for each speaker to each listener in Opus (up to 64 at
the best quality a reader chooses, less while their connection cannot keep up), and about 180 in the
plainer code a browser without Opus falls back to. A voice chat of ten where three talk at once is
about 1.2 Mbps out of the server. Nothing said in a call is kept, and a call this server carries is
encrypted to the proxy and not end to end, as the app says.

## Watching it

The server watches itself and says in its log when something crosses a line a person should act
on: one `alert raised` line at warn or error, and one `alert cleared` line when it is over. Each
alert, and what to do about it, is in [runbooks.md](runbooks.md). To watch it from outside as well,
point Prometheus, or anything that reads its text format, at `GET /api/metrics` with
`Authorization: Bearer` and the token written in `METRICS_TOKEN` (32 characters or more); with the
name written empty the endpoint is off.

## In a container

The repository's `Dockerfile` builds the client and the server in one stage and runs them in a
second, slim Node 24 image with production dependencies only, as the `node` user. Its header has the
commands:

```sh
docker build --build-arg PUBLIC_ORIGIN=https://play.example.com -t baziche .
docker run --rm --env-file .env baziche node .dist-backend/db/migrate-cli.js
docker run -d --name baziche --restart unless-stopped --env-file .env -p 127.0.0.1:4900:4900 \
    -v baziche-logs:/app/.logs baziche
```

The second migrates the database, as `npm run backend:migrate` does and as every start does anyway; run it
by itself to see the migrations through before the server starts (take a dump first). A container's `127.0.0.1` is its own, so inside one the server binds `0.0.0.0`:
write `HOST=0.0.0.0` in the `.env` the container is given, since it wins over the image's, and point
`DATABASE_URL` at a Postgres the container can reach. Publish the port to the proxy alone, as above.
`PUBLIC_ORIGIN` is a build argument as well as a name in the `.env`, because the client's link
preview is written against it when it is built.

## Updating

`git pull`, `npm ci`, `npm run build`, `npm run setup` (it adds any name the update put in
`.env.example`, a feature's empty, and changes nothing else), `pg_dump` the database, then restart
the server: it applies the update's migrations before it serves anything. [rollout.md](rollout.md) has the same steps as
commands, with how to see what an update changes first and how to go back.

A running server serves the pages of the build it started on, and a build in its folder deletes the
files those pages name, so between the build and the restart most pages a browser has not opened
before would fail. The server notices when a build is finished under it, says so in its log and
stops with exit code 75, for whatever supervises it to start it again on the new build; started by
hand, start it again.

## Backups

The database is the one thing here that cannot be built again: every account, friendship, table,
game, sealed message and uploaded picture lives in it. The build, the games, their rules and the
achievements come back from the repository. `pg_dump` it on a schedule and keep the copies
somewhere else; [rollout.md](rollout.md) says how to restore one. Keep the `.env` beside the dumps as
well: under a new `SESSION_SECRET` no message sent before the change can be reported any more.

A production database holds nothing made up. The server writes the games, their rules and the
achievements on every start; every person, table, message and score is made by the people using it.
The test accounts the project uses are written only in development.

## Once it runs

- [runbooks.md](runbooks.md): every alert the server raises, what it means and what to do, and
  what to do when a server key leaks, a paid game is never paid, or the database goes;
- [rollout.md](rollout.md): updating without losing anything, rolling back, backups and restoring;
- [mainnet.md](mainnet.md): before real money, the steps that are the owner's (a key of the
  server's own, the contracts' admin behind a multisig, where markets are offered, an audit);
- [compliance.md](compliance.md): what the product enforces for paid play, markets, donations and
  the shop, and the questions for a lawyer before any of it is opened anywhere.
