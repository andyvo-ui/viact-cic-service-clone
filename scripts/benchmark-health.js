#!/usr/bin/env node

/**
 * Simple Health Check API Benchmark Tool
 * Usage: node benchmark-health.js [options]
 *
 * Options:
 *   -u, --url <url>        API URL (default: http://localhost:8383/api/health)
 *   -c, --connections <n>  Number of concurrent connections (default: 10)
 *   -d, --duration <n>     Duration in seconds (default: 10)
 *   -a, --amount <n>       Total number of requests (overrides duration)
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  url: 'http://localhost:8383/api/health',
  connections: 10,
  duration: 10,
  amount: null,
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '-u' || arg === '--url') && args[i + 1]) {
    options.url = args[++i];
  } else if ((arg === '-c' || arg === '--connections') && args[i + 1]) {
    options.connections = parseInt(args[++i], 10);
  } else if ((arg === '-d' || arg === '--duration') && args[i + 1]) {
    options.duration = parseInt(args[++i], 10);
  } else if ((arg === '-a' || arg === '--amount') && args[i + 1]) {
    options.amount = parseInt(args[++i], 10);
  }
}

const url = new URL(options.url);
const isHttps = url.protocol === 'https:';
const client = isHttps ? https : http;

// Statistics
const stats = {
  total: 0,
  success: 0,
  errors: 0,
  latencies: [],
  startTime: null,
  endTime: null,
  request2000Headers: null,
  request2000Status: null,
};

function makeRequest() {
  return new Promise((resolve) => {
    const startTime = Date.now();

    const req = client.get(options.url, (res) => {
      let data = '';

      // Capture request number when response starts (atomic increment)
      const requestNumber = ++stats.total;

      // Capture headers for request #2000
      if (requestNumber === 2000) {
        stats.request2000Headers = { ...res.headers };
        stats.request2000Status = res.statusCode;
        console.log('\n📋 Headers from Request #2000:');
        console.log(`  Status Code: ${res.statusCode}`);
        console.log('  Headers:');
        Object.keys(res.headers).forEach((key) => {
          console.log(`    ${key}: ${res.headers[key]}`);
        });
        console.log('');
      }

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        const latency = Date.now() - startTime;
        stats.latencies.push(latency);

        if (res.statusCode >= 200 && res.statusCode < 300) {
          stats.success++;
        } else {
          stats.errors++;
        }

        resolve();
      });
    });

    req.on('error', (err) => {
      const latency = Date.now() - startTime;
      const requestNum = ++stats.total;
      stats.errors++;
      stats.latencies.push(latency);

      // Even errors count, so check for request #2000
      if (requestNum === 2000) {
        console.log('\n⚠️  Request #2000 encountered an error:', err.message);
        console.log('');
      }

      resolve();
    });

    req.setTimeout(5000, () => {
      req.destroy();
      const latency = Date.now() - startTime;
      const requestNum = ++stats.total;
      stats.errors++;
      stats.latencies.push(latency);

      // Even timeouts count, so check for request #2000
      if (requestNum === 2000) {
        console.log('\n⚠️  Request #2000 timed out');
        console.log('');
      }

      resolve();
    });
  });
}

function calculatePercentile(arr, percentile) {
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

function printResults() {
  const { latencies, total, success, errors, startTime, endTime } = stats;

  if (latencies.length === 0) {
    console.log('❌ No requests completed');
    return;
  }

  const duration = (endTime - startTime) / 1000; // seconds
  const rps = total / duration;

  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const minLatency = Math.min(...latencies);
  const maxLatency = Math.max(...latencies);

  // Calculate standard deviation
  const variance =
    latencies.reduce((acc, val) => acc + Math.pow(val - avgLatency, 2), 0) /
    latencies.length;
  const stdDev = Math.sqrt(variance);

  const p50 = calculatePercentile(latencies, 50);
  const p90 = calculatePercentile(latencies, 90);
  const p95 = calculatePercentile(latencies, 95);
  const p99 = calculatePercentile(latencies, 99);

  const successRate = ((success / total) * 100).toFixed(2);
  const errorRate = ((errors / total) * 100).toFixed(2);

  console.log('\n' + '='.repeat(70));
  console.log('📊 BENCHMARK RESULTS');
  console.log('='.repeat(70) + '\n');

  console.log('📈 Requests:');
  console.log(`  Total: ${total.toLocaleString()}`);
  console.log(`  Successful: ${success.toLocaleString()} (${successRate}%)`);
  console.log(`  Errors: ${errors.toLocaleString()} (${errorRate}%)`);
  console.log(`  Duration: ${duration.toFixed(2)}s`);
  console.log(`  Requests/sec: ${rps.toFixed(2)}\n`);

  console.log('⏱️  Latency:');
  console.log(`  Average: ${avgLatency.toFixed(2)} ms`);
  console.log(`  Min: ${minLatency.toFixed(2)} ms`);
  console.log(`  Max: ${maxLatency.toFixed(2)} ms`);
  console.log(`  StdDev: ${stdDev.toFixed(2)} ms`);
  console.log(`  P50: ${p50.toFixed(2)} ms`);
  console.log(`  P90: ${p90.toFixed(2)} ms`);
  console.log(`  P95: ${p95.toFixed(2)} ms`);
  console.log(`  P99: ${p99.toFixed(2)} ms\n`);

  console.log('📊 Summary:');
  console.log(`  Requests/sec: ${rps.toFixed(2)}`);
  console.log(`  Avg Latency: ${avgLatency.toFixed(2)} ms`);
  console.log(`  Success Rate: ${successRate}%`);
  console.log(`  Error Rate: ${errorRate}%`);
  console.log('');

  // Display headers from request #2000 if captured
  if (stats.request2000Headers) {
    console.log('='.repeat(70));
    console.log('📋 REQUEST #2000 HEADERS (Displayed Again)');
    console.log('='.repeat(70));
    console.log(`Status Code: ${stats.request2000Status}`);
    console.log('Headers:');
    Object.keys(stats.request2000Headers).forEach((key) => {
      console.log(`  ${key}: ${stats.request2000Headers[key]}`);
    });
    console.log('='.repeat(70) + '\n');
  } else if (total >= 2000) {
    console.log(
      '⚠️  Note: Request #2000 was not captured (may have been an error or timeout)\n',
    );
  }

  console.log('='.repeat(70) + '\n');
}

async function runBenchmark() {
  console.log('\n🚀 Starting Health Check API Benchmark...\n');
  console.log('Configuration:');
  console.log(`  URL: ${options.url}`);
  console.log(`  Connections: ${options.connections}`);
  if (options.amount) {
    console.log(`  Total Requests: ${options.amount}`);
  } else {
    console.log(`  Duration: ${options.duration}s`);
  }
  console.log('');

  stats.startTime = Date.now();

  if (options.amount) {
    // Run fixed amount of requests
    const requestsPerConnection = Math.ceil(
      options.amount / options.connections,
    );
    const promises = [];

    for (let i = 0; i < options.connections; i++) {
      const connectionPromises = [];
      for (
        let j = 0;
        j < requestsPerConnection && stats.total < options.amount;
        j++
      ) {
        connectionPromises.push(makeRequest());
      }
      promises.push(Promise.all(connectionPromises));
    }

    await Promise.all(promises);
  } else {
    // Run for specified duration
    const endTime = Date.now() + options.duration * 1000;
    const promises = [];

    for (let i = 0; i < options.connections; i++) {
      promises.push(
        (async () => {
          while (Date.now() < endTime) {
            await makeRequest();
          }
        })(),
      );
    }

    await Promise.all(promises);
  }

  stats.endTime = Date.now();
  printResults();
}

// Run benchmark
runBenchmark().catch((error) => {
  console.error('❌ Benchmark failed:', error);
  process.exit(1);
});
