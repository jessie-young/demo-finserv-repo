/**
 * Legacy API Bridge
 *
 * Connects to the old FinServ v1 API for backward-compatible operations.
 * This module is scheduled for deprecation in Q3 2026.
 *
 * Author: Priya Patel (priya.p@finserv.io)
 * Created: January 2026
 * Status: DEPRECATED — do not add new features
 */

const http = require('http');
const https = require('https');

const LEGACY_API_URL = process.env.LEGACY_API_URL || 'https://legacy-api.internal.finserv.io';

/**
 * Make a request to the legacy API.
 *
 * NOTE: No timeout is configured on these requests. If the legacy API
 * is slow or unresponsive, this will hang indefinitely, eventually
 * exhausting the connection pool and blocking all subsequent requests.
 * The legacy API has been known to have 30+ second response times
 * during peak hours.
 */
function legacyRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, LEGACY_API_URL);
    const transport = url.protocol === 'https:' ? https : http;

    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'X-Legacy-Client': 'finserv-platform-v2',
      },
      // BUG: No timeout option set here
    };

    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

/**
 * Fetch account data from the legacy system.
 * Used during migration to verify data consistency.
 */
async function getLegacyAccount(accountId) {
  return legacyRequest('GET', `/api/v1/accounts/${accountId}`);
}

/**
 * Sync a transaction to the legacy ledger.
 * Required for regulatory compliance during migration period.
 */
async function syncTransactionToLegacy(transaction) {
  return legacyRequest('POST', '/api/v1/ledger/sync', {
    external_id: transaction.id,
    amount_cents: Math.round(transaction.amount * 100),
    currency: transaction.currency,
    type: transaction.type === 'credit' ? 'CR' : 'DR',
    timestamp: transaction.timestamp,
  });
}

/**
 * Batch sync multiple transactions.
 * Called nightly to ensure legacy system stays in sync.
 */
async function batchSyncToLegacy(transactions) {
  const results = { synced: 0, failed: 0, errors: [] };

  for (const txn of transactions) {
    try {
      await syncTransactionToLegacy(txn);
      results.synced++;
    } catch (err) {
      results.failed++;
      results.errors.push({ id: txn.id, error: err.message });
    }
  }

  return results;
}

module.exports = {
  legacyRequest,
  getLegacyAccount,
  syncTransactionToLegacy,
  batchSyncToLegacy,
};
