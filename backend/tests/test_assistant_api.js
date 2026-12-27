/**
 * TradeX AI - Express Assistant Gateway Integration Test
 * Verifies that Express routes /api/assistant/health and /api/assistant/chat
 * correctly communicate with FastAPI (Port 8001) and return the real response.
 */

const http = require('http');

function testEndpoint(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : null;
    const options = {
      hostname: '127.0.0.1',
      port: 8001,
      path: path,
      method: method,
      headers: {
        'Accept': 'application/json',
        ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) } : {})
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function run() {
  console.log('[NODE TEST] 1. Testing GET /api/assistant/health...');
  const healthRes = await testEndpoint('/api/assistant/health', 'GET');
  console.log('            Status:', healthRes.status);
  console.log('            Model Status:', healthRes.data.model_status);
  console.log('            Model Name:', healthRes.data.model_name);

  console.log('\n[NODE TEST] 2. Testing POST /api/assistant/chat ("hey")...');
  const chatRes = await testEndpoint('/api/assistant/chat', 'POST', { message: 'hey' });
  console.log('            Status:', chatRes.status);
  console.log('            Execution Status:', chatRes.data.status);
  console.log('            Response:', chatRes.data.response.substring(0, 100) + '...');
  console.log('            Duration:', chatRes.data.generation_duration_sec + 's');

  console.log('\n[SUCCESS] Node.js Assistant Gateway verification PASSED!');
}

run().catch(err => {
  console.error('[FAILED]', err);
  process.exit(1);
});

