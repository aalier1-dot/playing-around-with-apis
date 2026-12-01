# Drag Performance Health
HealthInsight is a practical drug-safety web application built with HTML, CSS, JavaScript, Node.js, and Express. It searches the official openFDA drug-adverse-event dataset, summarizes reported reactions, and presents recent event records in a clear interface.

## Features 

- Search a drug name and retrieve openFDA adverse-event reports.
- Review total available records and serious-report counts.
- Identify the most frequently reported reactions.
- Filter reactions to 100 or more reports.
- Sort reactions by highest or lowest report count.
- Browse recent individual adverse-event records.
- Graceful loading, API, validation, timeout, and network error states.
- Server-side 10-minute cache for external API responses.
- `/api/health` endpoint for load-balancer health checks and server identification.

This application is informational only and is not medical advice. openFDA reports are voluntary and do not establish that a drug caused a reaction.

## APIs

No API key is required.

- [openFDA Drug Adverse Event API](https://open.fda.gov/apis/drug/event/)
- [openFDA API documentation](https://open.fda.gov/apis/)

openFDA provides the data and is attributed in the application footer and this README.

## Local setup

Requirements: Node.js 18 or later.

```bash
npm install
npm start
```

Open `http://localhost:3000`.

For development with restarts:

```bash
npm run dev
```

Run tests:

```bash
npm test
```

### Docker

```bash
docker compose up --build
```

The app is available at `http://localhost:3000`.

## API credentials and login

There are no API keys and no login for this public application. Therefore, no credentials or passwords are stored in source code or required for use. A deployer that needs to add private keys in the future should add environment variables and `.env` to `.gitignore`; this project currently does not expose one.

## Server deployment

The assigned infrastructure provides these servers:

- Web01: `18.133.156.134`
- Web02: `3.8.160.23`
- Load balancer: `18.171.60.47`
- DNS records: configure `lb-01` and `www` for the load balancer as required

### 1. Prepare each web server

On Web01:

```bash
sudo apt update
sudo apt install -y nginx nodejs npm
git clone https://github.com/aalier1-dot/playing-around-with-apis.git /tmp/Drag Performance Health
cd /tmp/Drag Performance Health
SERVER_ID=web-01 bash deploy.sh
```

On Web02:

```bash
sudo apt update
sudo apt install -y nginx nodejs npm
git clone https://github.com/aalier1-dot/playing-around-with-apis.git /tmp/health-insight
cd /tmp/Drag Performance Health
SERVER_ID=web-02 bash deploy.sh
```

`deploy.sh` installs the app, starts it on port 3000, and proxies port 80 through Nginx. Docker is used automatically when Docker Compose is available.

Verify each server directly:

```bash
curl http://<WEB_SERVER_IP>/api/health
curl -I http://<WEB_SERVER_IP>/
```

The health response includes `server: web-01` or `server: web-02`.

### 2. Configure HAProxy

Use `1-haproxy_ssl_termination` on Lb01 (or `2-redirect_http_to_https` for the HTTP-only variant). Copy it to `/etc/haproxy/haproxy.cfg`, then validate and reload:

```bash
sudo haproxy -c -f /etc/haproxy/haproxy.cfg
sudo systemctl restart haproxy
sudo systemctl enable haproxy
sudo systemctl status haproxy
```

The load balancer:

- listens on ports 80 and 443;
- redirects HTTP to HTTPS;
- sends traffic to Web01 and Web02 over round-robin balancing;
- runs `GET /api/health` health checks against both backends.

Install the TLS certificate at `/etc/haproxy/certs/adhieu.tech.pem` before starting HTTPS.

### 3. Verify load balancing

```bash
curl -k https://<LB_HOST>/api/health
curl -k https://<LB_HOST>/api/health
```

Repeated requests should alternate between `web-01` and `web-02`. Browser requests can be checked using the server badge in the interface.

The deployment is zero-downtime for application updates when rolling:

```bash
# Run on Web01, verify health, then repeat on Web02
cd /opt/health-insight
sudo SERVER_ID=web-01 docker compose up -d --build
curl http://127.0.0.1:3000/api/health
```

## Security and reliability

- API calls are proxied through the server so no browser key is needed.
- Coordinates and search text are validated.
- External API calls have a 12-second timeout.
- Responses are cached for 10 minutes.
- Helmet adds secure HTTP headers.
- Express JSON payload limits are enforced.
- HAProxy health checks remove unavailable backends.

## Challenges

The main implementation challenge was presenting external health data reliably without exposing upstream API handling or allowing malformed searches. The server validates input, escapes openFDA search terms, proxies and caches requests, and converts upstream outages into clear user-facing errors. Deployment distinguishes application health from backend availability through `/api/health`, allowing the load balancer to remove failed web servers.

## Third-party resources

- openFDA and its official Drug Adverse Event API
- Node.js and Express
- Helmet
- Docker and Docker Compose
- Nginx
- HAProxy

## MY Deliverable links

- GitHub repository: https://github.com/aalier1-dot/playing-around-with-apis
- Deployed website: https://adhieu.tech/ 
- Demo video: https://drive.google.com/file/d/1HDBMHSrhcpLRNx3tsUAEh1tTzEzRaAQw/view?usp=sharing

