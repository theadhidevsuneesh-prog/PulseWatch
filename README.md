# PulseWatch

An uptime monitor with a public status page: health checks, incident detection, uptime and latency. No dependencies.

![PulseWatch status page](docs/screenshot.png)

```sh
npm run demo                  # three sample services, one flaky, one offline
node index.js services.json   # your own, checked every 30 seconds
npm test
```

`services.json`:

```json
[{ "name": "Website", "url": "https://example.com" }]
```

An incident opens after 3 failures in a row and closes after 2 successes, so a single blip is ignored. The status page never shows the checked URLs.

## Limits

History is kept in memory (last 500 checks) and is lost on restart. No email or chat alerts, and it checks from one location.
