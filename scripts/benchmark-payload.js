#!/usr/bin/env node

/**
 * Payload API Benchmark Tool
 * Benchmarks the test-payload endpoint with various payload sizes
 * Usage: node benchmark-payload.js [options]
 *
 * Options:
 *   -u, --url <url>        API URL (default: http://localhost:8383/api/test-payload)
 *   -c, --connections <n>  Number of concurrent connections (default: 10)
 *   -d, --duration <n>     Duration in seconds (default: 10)
 *   -a, --amount <n>       Total number of requests (overrides duration)
 *   -s, --size <size>      Payload size in MB (default: 5)
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  url: 'http://localhost:8383/api/test-payload',
  connections: 10,
  duration: 10,
  amount: null,
  size: 5, // 5 MB default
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
  } else if ((arg === '-s' || arg === '--size') && args[i + 1]) {
    options.size = parseFloat(args[++i]);
  }
}

const url = new URL(options.url);
const isHttps = url.protocol === 'https:';
const client = isHttps ? https : http;

// Generate payload of specified size
function generatePayload(sizeInBytes) {
  const baseStructure = { data: '' };
  const baseStructureSize = JSON.stringify(baseStructure).length;
  const dataSize = sizeInBytes - baseStructureSize + 2;

  if (dataSize <= 0) {
    return JSON.stringify({ data: '' });
  }

  baseStructure.data = 'A'.repeat(dataSize);
  const payload = JSON.stringify(baseStructure);
  const actualSize = Buffer.from(payload).length;

  if (actualSize > sizeInBytes) {
    const diff = actualSize - sizeInBytes;
    baseStructure.data = 'A'.repeat(Math.max(0, dataSize - diff));
    return JSON.stringify(baseStructure);
  }

  return payload;
}

// Statistics
const stats = {
  total: 0,
  success: 0,
  errors: 0,
  payloadTooLarge: 0,
  latencies: [],
  startTime: null,
  endTime: null,
};

const payloadSizeBytes = Math.floor(options.size * 1024 * 1024);
const payload = generatePayload(payloadSizeBytes);
const payloadBuffer = Buffer.from(payload);
const actualPayloadSize = payloadBuffer.length;

function makeRequest() {
  return new Promise((resolve) => {
    const startTime = Date.now();

    const urlObj = new URL(options.url);
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': actualPayloadSize.toString(),
      },
    };

    const req = client.request(requestOptions, (res) => {
      let data = '';

      const requestNumber = ++stats.total;

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        const latency = Date.now() - startTime;
        stats.latencies.push(latency);

        if (res.statusCode === 413) {
          stats.payloadTooLarge++;
          stats.errors++;
        } else if (res.statusCode >= 200 && res.statusCode < 300) {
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

      if (requestNum <= 5) {
        console.error(`Request ${requestNum} error:`, err.message);
      }

      resolve();
    });

    req.setTimeout(30000, () => {
      req.destroy();
      const latency = Date.now() - startTime;
      const requestNum = ++stats.total;
      stats.errors++;
      stats.latencies.push(latency);

      if (requestNum <= 5) {
        console.error(`Request ${requestNum} timeout`);
      }

      resolve();
    });

    // Write payload
    req.write(payloadBuffer);
    req.end();
  });
}

function calculatePercentile(arr, percentile) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

function printResults() {
  const duration = (stats.endTime - stats.startTime) / 1000;
  const requestsPerSec = stats.total / duration;
  const avgLatency =
    stats.latencies.length > 0
      ? stats.latencies.reduce((a, b) => a + b, 0) / stats.latencies.length
      : 0;
  const minLatency =
    stats.latencies.length > 0 ? Math.min(...stats.latencies) : 0;
  const maxLatency =
    stats.latencies.length > 0 ? Math.max(...stats.latencies) : 0;

  // Calculate standard deviation
  const variance =
    stats.latencies.length > 0
      ? stats.latencies.reduce(
          (acc, lat) => acc + Math.pow(lat - avgLatency, 2),
          0,
        ) / stats.latencies.length
      : 0;
  const stdDev = Math.sqrt(variance);

  const successRate = stats.total > 0 ? (stats.success / stats.total) * 100 : 0;
  const errorRate = stats.total > 0 ? (stats.errors / stats.total) * 100 : 0;

  console.log('\n' + '='.repeat(70));
  console.log('📊 BENCHMARK RESULTS');
  console.log('='.repeat(70));
  console.log('');
  console.log('📦 Payload Configuration:');
  console.log(
    `  Size: ${formatBytes(actualPayloadSize)} (${actualPayloadSize.toLocaleString()} bytes)`,
  );
  console.log(`  Target: ${options.size} MB`);
  console.log('');
  console.log('📈 Requests:');
  console.log(`  Total: ${stats.total}`);
  console.log(`  Successful: ${stats.success} (${successRate.toFixed(2)}%)`);
  console.log(`  Payload Too Large (413): ${stats.payloadTooLarge}`);
  console.log(`  Errors: ${stats.errors} (${errorRate.toFixed(2)}%)`);
  console.log(`  Duration: ${duration.toFixed(2)}s`);
  console.log(`  Requests/sec: ${requestsPerSec.toFixed(2)}`);
  console.log('');
  console.log('⏱️  Latency:');
  console.log(`  Average: ${avgLatency.toFixed(2)} ms`);
  console.log(`  Min: ${minLatency.toFixed(2)} ms`);
  console.log(`  Max: ${maxLatency.toFixed(2)} ms`);
  console.log(`  StdDev: ${stdDev.toFixed(2)} ms`);
  console.log(
    `  P50: ${calculatePercentile(stats.latencies, 50).toFixed(2)} ms`,
  );
  console.log(
    `  P90: ${calculatePercentile(stats.latencies, 90).toFixed(2)} ms`,
  );
  console.log(
    `  P95: ${calculatePercentile(stats.latencies, 95).toFixed(2)} ms`,
  );
  console.log(
    `  P99: ${calculatePercentile(stats.latencies, 99).toFixed(2)} ms`,
  );
  console.log('');
  console.log('📊 Summary:');
  console.log(`  Requests/sec: ${requestsPerSec.toFixed(2)}`);
  console.log(`  Avg Latency: ${avgLatency.toFixed(2)} ms`);
  console.log(`  Success Rate: ${successRate.toFixed(2)}%`);
  console.log(`  Error Rate: ${errorRate.toFixed(2)}%`);
  console.log('='.repeat(70));
}

async function runBenchmark() {
  console.log('\n🚀 Starting Payload API Benchmark...\n');
  console.log('Configuration:');
  console.log(`  URL: ${options.url}`);
  console.log(`  Connections: ${options.connections}`);
  console.log(`  Duration: ${options.duration}s`);
  console.log(
    `  Payload Size: ${options.size} MB (${formatBytes(actualPayloadSize)})`,
  );
  console.log('');

  stats.startTime = Date.now();

  const endTime = options.amount
    ? null
    : stats.startTime + options.duration * 1000;

  const activeConnections = new Set();
  let isRunning = true;

  async function makeRequests() {
    while (isRunning) {
      // Check if we should stop
      if (options.amount && stats.total >= options.amount) {
        isRunning = false;
        break;
      }
      if (!options.amount && Date.now() >= endTime) {
        isRunning = false;
        break;
      }

      // Maintain concurrent connections
      while (
        activeConnections.size < options.connections &&
        isRunning &&
        (options.amount ? stats.total < options.amount : Date.now() < endTime)
      ) {
        const promise = makeRequest();
        activeConnections.add(promise);
        promise.finally(() => {
          activeConnections.delete(promise);
        });
      }

      // Small delay to prevent busy loop
      await new Promise((resolve) => setImmediate(resolve));
    }

    // Wait for all active requests to complete
    await Promise.all(Array.from(activeConnections));
    stats.endTime = Date.now();
    printResults();
  }

  await makeRequests();
}

runBenchmark().catch((error) => {
  console.error('❌ Benchmark failed:', error);
  process.exit(1);
});
