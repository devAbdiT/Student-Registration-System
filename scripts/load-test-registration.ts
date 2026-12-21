/**
 * Configurable load-test harness targeting a running JIT SRS server.
 *
 * Defaults to 500 concurrent requests against a specified path (e.g. "/" or "/login").
 * Does NOT fabricate results — prints real measured latencies and error counts.
 *
 * Usage:
 *   BASE_URL="http://localhost:3000" CONCURRENCY=500 TOTAL_REQUESTS=500 TARGET_PATH="/" npx tsx scripts/load-test-registration.ts
 */

const baseUrl = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const targetPath = process.env.TARGET_PATH || "/";
const concurrency = Math.max(1, Number(process.env.CONCURRENCY || 500));
const totalRequests = Math.max(concurrency, Number(process.env.TOTAL_REQUESTS || 500));
const url = `${baseUrl}${targetPath.startsWith("/") ? targetPath : `/${targetPath}`}`;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function run(): Promise<void> {
  console.log(`Load test target: ${url}`);
  console.log(`Total requests: ${totalRequests} | Concurrency: ${concurrency}`);

  const durations: number[] = [];
  const statusCounts = new Map<string, number>();
  let failures = 0;
  let nextIndex = 0;

  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= totalRequests) return;
      const t0 = performance.now();
      try {
        const res = await fetch(url, { redirect: "manual" });
        await res.arrayBuffer();
        const key = String(res.status);
        statusCounts.set(key, (statusCounts.get(key) ?? 0) + 1);
        if (res.status >= 500) failures++;
      } catch {
        failures++;
        statusCounts.set("NETWORK_ERR", (statusCounts.get("NETWORK_ERR") ?? 0) + 1);
      } finally {
        durations.push(performance.now() - t0);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const totalMs = performance.now() - startedAt;

  durations.sort((a, b) => a - b);
  const rps = (totalRequests / (totalMs / 1000)).toFixed(2);

  console.log("\n=== Measured Results ===");
  console.log(`Elapsed: ${totalMs.toFixed(1)} ms (${rps} req/s)`);
  console.log(`Min: ${durations[0]?.toFixed(1) ?? 0} ms`);
  console.log(`p50: ${percentile(durations, 50).toFixed(1)} ms`);
  console.log(`p95: ${percentile(durations, 95).toFixed(1)} ms`);
  console.log(`p99: ${percentile(durations, 99).toFixed(1)} ms`);
  console.log(`Max: ${durations[durations.length - 1]?.toFixed(1) ?? 0} ms`);
  console.log(`5xx / network failures: ${failures}`);
  console.log("Status breakdown:", Object.fromEntries(statusCounts.entries()));

  if (failures > 0) {
    process.exitCode = 1;
  }
}

run();
