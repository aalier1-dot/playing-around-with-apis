# WeatherReady

WeatherReady is a practical outdoor-planning web application. It combines location search, a 7-day forecast, 24-hour hourly planning, wind/humidity/rain details, and current air quality so a user can decide whether to travel, exercise, commute, or schedule an outdoor activity.

## Features

- Search for a city or use browser geolocation.
- View current temperature, apparent temperature, humidity, wind, precipitation, and weather condition.
- Filter the next 24 hours for dry or warm conditions.
- Sort hourly conditions chronologically or by highest temperature.
- Review 7-day forecast data and US AQI category.
- Graceful loading, API, validation, timeout, and network error states.
- Server-side 10-minute cache for external API responses.
- `/api/health` endpoint for load-balancer health checks and server identification.

## APIs

No API key is required.

- [Open-Meteo Forecast API](https://open-meteo.com/en/docs)
- [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api)
- [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api)

Open-Meteo provides the data and is attributed in the application footer and this README.

## Local setup

Requirements: Node.js 18 or later.

```bash
npm install
npm start
```

Open `http://localhost:3000`. The geolocation browser feature requires HTTPS or localhost.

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
git clone <YOUR_GITHUB_REPOSITORY_URL> /tmp/weatherready
cd /tmp/weatherready
SERVER_ID=web-01 bash deploy.sh
```

On Web02:

```bash
sudo apt update
sudo apt install -y nginx nodejs npm
git clone <YOUR_GITHUB_REPOSITORY_URL> /tmp/weatherready
cd /tmp/weatherready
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
cd /opt/weatherready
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

The main implementation challenge was presenting changing external data reliably without exposing API requests to browser CORS issues. The server now validates inputs, proxies and caches requests, and converts upstream outages into clear user-facing errors. Deployment also distinguishes application health from backend availability through `/api/health`, allowing the load balancer to remove failed web servers.

## Third-party resources

- Open-Meteo and its official APIs
- Node.js and Express
- Helmet
- Docker and Docker Compose
- Nginx
- HAProxy

## Deliverable links

- GitHub repository: https://github.com/aalier1-dot/playing-around-with-apis
- Deployed website: `http://18.171.60.47` (after server deployment)
- Demo video: `<YOUR_DEMO_VIDEO_URL>`
