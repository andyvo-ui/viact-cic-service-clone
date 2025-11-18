#!/usr/bin/env node

/**
 * Payload Size Limit Test Script
 * Tests HTTP 413 Payload Too Large response
 * Usage: node test-payload.js [options]
 *
 * Options:
 *   -u, --url <url>        API URL (default: http://localhost:8383/api/health)
 *   -s, --size <size>      Payload size in MB (default: 11, to test 413)
 *   -m, --method <method>  HTTP method (default: POST)
 *   -e, --endpoint <path>  API endpoint path (default: /api/test)
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  url: 'http://localhost:8383/api/test-payload',
  size: 11, // 11 MB to test 413
  method: 'POST',
  endpoint: '/api/test-payload',
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '-u' || arg === '--url') && args[i + 1]) {
    options.url = args[++i];
  } else if ((arg === '-s' || arg === '--size') && args[i + 1]) {
    options.size = parseFloat(args[++i]);
  } else if ((arg === '-m' || arg === '--method') && args[i + 1]) {
    options.method = args[++i].toUpperCase();
  } else if ((arg === '-e' || arg === '--endpoint') && args[i + 1]) {
    options.endpoint = args[++i];
    const urlObj = new URL(options.url);
    urlObj.pathname = options.endpoint;
    options.url = urlObj.toString();
  }
}

const url = new URL(options.url);
const isHttps = url.protocol === 'https:';
const client = isHttps ? https : http;

// Maximum allowed payload size: 10 MB (10,485,760 bytes)
const MAX_PAYLOAD_SIZE = 10 * 1024 * 1024; // 10 MB in bytes
const payloadSizeBytes = Math.floor(options.size * 1024 * 1024); // Convert MB to bytes

function generatePayload(sizeInBytes) {
  // Generate a JSON payload of specified size
  // Use a simple structure with a data field
  const baseStructure = { data: '' };
  const baseStructureSize = JSON.stringify(baseStructure).length;

  // Calculate how much data we need to fill
  // We need: baseStructureSize - 2 (for empty data field) + dataSize = sizeInBytes
  // So: dataSize = sizeInBytes - baseStructureSize + 2
  const dataSize = sizeInBytes - baseStructureSize + 2;

  if (dataSize <= 0) {
    // If size is too small, return minimal payload
    return JSON.stringify({ data: '' });
  }

  // Fill with repeated 'A' characters
  baseStructure.data = 'A'.repeat(dataSize);
  const payload = JSON.stringify(baseStructure);

  // Verify the actual size (should be very close to target)
  const actualSize = Buffer.from(payload).length;

  // If actual size is slightly larger, trim a few characters
  if (actualSize > sizeInBytes) {
    const diff = actualSize - sizeInBytes;
    baseStructure.data = 'A'.repeat(Math.max(0, dataSize - diff));
    return JSON.stringify(baseStructure);
  }

  return payload;
}

function makeRequest(payload, expectedStatus) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const payloadBuffer = Buffer.from(payload);
    const actualSize = payloadBuffer.length;

    const urlObj = new URL(options.url);
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: options.method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': actualSize.toString(),
      },
    };

    const req = client.request(requestOptions, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        const latency = Date.now() - startTime;
        const result = {
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
          latency,
          payloadSize: actualSize,
          expectedStatus,
          success: res.statusCode === expectedStatus,
        };

        resolve(result);
      });
    });

    req.on('error', (err) => {
      const latency = Date.now() - startTime;
      resolve({
        statusCode: 0,
        error: err.message,
        latency,
        payloadSize: actualSize,
        expectedStatus,
        success: false,
      });
    });

    req.setTimeout(30000, () => {
      req.destroy();
      resolve({
        statusCode: 0,
        error: 'Request timeout',
        latency: Date.now() - startTime,
        payloadSize: actualSize,
        expectedStatus,
        success: false,
      });
    });

    // Write payload
    req.write(payloadBuffer);
    req.end();
  });
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

function printResult(testName, result) {
  console.log('\n' + '='.repeat(70));
  console.log(`📦 ${testName}`);
  console.log('='.repeat(70));
  console.log(
    `Payload Size: ${formatBytes(result.payloadSize)} (${result.payloadSize.toLocaleString()} bytes)`,
  );
  console.log(`Expected Status: ${result.expectedStatus}`);
  console.log(`Actual Status: ${result.statusCode || 'Error'}`);
  console.log(`Latency: ${result.latency} ms`);

  if (result.error) {
    console.log(`❌ Error: ${result.error}`);
  } else {
    console.log(`✅ Success: ${result.success ? 'PASS' : 'FAIL'}`);
  }

  if (result.headers) {
    console.log('\nResponse Headers:');
    Object.keys(result.headers).forEach((key) => {
      console.log(`  ${key}: ${result.headers[key]}`);
    });
  }

  if (result.body) {
    try {
      const parsed = JSON.parse(result.body);
      console.log('\nResponse Body:');
      console.log(JSON.stringify(parsed, null, 2));
    } catch (e) {
      console.log('\nResponse Body (raw):');
      console.log(
        result.body.substring(0, 500) + (result.body.length > 500 ? '...' : ''),
      );
    }
  }

  console.log('='.repeat(70));
}

async function runTests() {
  console.log('\n🚀 Starting Payload Size Limit Tests...\n');
  console.log('Configuration:');
  console.log(`  URL: ${options.url}`);
  console.log(`  Method: ${options.method}`);
  console.log(`  Max Allowed: ${formatBytes(MAX_PAYLOAD_SIZE)} (10 MB)`);
  console.log('');

  const tests = [
    {
      name: 'Test 1: Payload Under Limit (5 MB)',
      sizeMB: 5,
      expectedStatus: 200,
    },
    {
      name: 'Test 2: Payload At Limit (10 MB - 100 bytes)',
      sizeMB: 10,
      sizeBytes: 10 * 1024 * 1024 - 100, // 10MB minus 100 bytes to ensure under limit
      expectedStatus: 200,
    },
    {
      name: 'Test 3: Payload Over Limit (11 MB)',
      sizeMB: 11,
      expectedStatus: 413,
    },
    {
      name: 'Test 4: Payload Way Over Limit (15 MB)',
      sizeMB: 15,
      expectedStatus: 413,
    },
  ];

  // If custom size specified, run single test
  if (options.size !== 11) {
    const expectedStatus = options.size <= 10 ? 200 : 413;
    tests.length = 0;
    tests.push({
      name: `Custom Test: Payload ${options.size} MB`,
      sizeMB: options.size,
      expectedStatus,
    });
  }

  for (const test of tests) {
    const sizeBytes = test.sizeBytes || Math.floor(test.sizeMB * 1024 * 1024);
    const payload = generatePayload(sizeBytes);

    console.log(`\n⏳ Running: ${test.name}...`);
    const result = await makeRequest(payload, test.expectedStatus);
    printResult(test.name, result);

    // Small delay between tests
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.log('\n✅ All tests completed!\n');
}

// Run tests
runTests().catch((error) => {
  console.error('❌ Test failed:', error);
  process.exit(1);
});
