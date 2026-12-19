// Runs health checks and turns results into incidents.

export async function httpCheck(url, timeoutMs = 5000) {
  const start = performance.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' });
    await res.body?.cancel();
    return { ok: res.status < 400, detail: `HTTP ${res.status}`, ms: performance.now() - start };
  } catch (e) {
    return { ok: false, detail: e.name === 'TimeoutError' ? 'timed out' : 'unreachable', ms: performance.now() - start };
  }
}

export class Monitor {
  constructor(services, { check = httpCheck, now = Date.now, failAfter = 3, recoverAfter = 2, keep = 500 } = {}) {
    Object.assign(this, { check, now, failAfter, recoverAfter, keep });
    this.services = services.map(s => ({ ...s, results: [], streak: 0, down: false, busy: false }));
    this.incidents = [];
  }

  async runOnce() {
    await Promise.all(this.services.map(async s => {
      if (s.busy) return; // a slow check must not pile up
      s.busy = true;
      try {
        this.record(s, await this.check(s.url));
      } finally {
        s.busy = false;
      }
    }));
  }

  record(s, result) {
    s.results.push({ at: this.now(), ...result });
    if (s.results.length > this.keep) s.results.shift();
    // Count consecutive results that disagree with the current state.
    s.streak = result.ok === s.down ? s.streak + 1 : 0;
    if (!s.down && s.streak >= this.failAfter) {
      s.down = true;
      s.streak = 0;
      this.incidents.push({ service: s.name, started: this.now(), ended: null, reason: result.detail });
    } else if (s.down && s.streak >= this.recoverAfter) {
      s.down = false;
      s.streak = 0;
      this.incidents.findLast(i => i.service === s.name && !i.ended).ended = this.now();
    }
  }

  summary() {
    return {
      services: this.services.map(s => {
        const times = s.results.filter(r => r.ok).map(r => r.ms).sort((a, b) => a - b);
        return {
          name: s.name,
          status: !s.results.length ? 'unknown' : s.down ? 'down' : 'up',
          uptime: s.results.length ? Math.round(times.length / s.results.length * 10000) / 100 : null,
          p95: times.length ? Math.round(times[Math.floor((times.length - 1) * 0.95)]) : null,
          history: s.results.slice(-60).map(r => r.ok),
        };
      }),
      incidents: this.incidents.slice(-20).reverse(),
    };
  }
}
