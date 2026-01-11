/**
 * Migration utilities for the legacy-to-v2 data migration.
 *
 * These functions help transform data between the old v1 schema
 * and the new v2 schema used by the platform.
 *
 * Author: Priya Patel
 * Status: DEPRECATED
 */

/**
 * Convert a legacy v1 account object to v2 format.
 */
function convertLegacyAccount(legacyAccount) {
  return {
    id: `ACC-${legacyAccount.account_number.substring(0, 8).toUpperCase()}`,
    userId: legacyAccount.owner_id,
    name: legacyAccount.display_name || 'Unnamed Account',
    balance: legacyAccount.balance_cents / 100,
    currency: legacyAccount.currency_code,
    status: mapLegacyStatus(legacyAccount.status_code),
    createdAt: new Date(legacyAccount.created_timestamp * 1000),
    updatedAt: new Date(legacyAccount.modified_timestamp * 1000),
  };
}

function mapLegacyStatus(code) {
  const statusMap = {
    'A': 'active',
    'F': 'frozen',
    'C': 'closed',
    'S': 'frozen', // 'suspended' maps to 'frozen' in v2
  };
  return statusMap[code] || 'active';
}

/**
 * Convert a legacy v1 transaction to v2 format.
 */
function convertLegacyTransaction(legacyTxn) {
  return {
    id: legacyTxn.txn_id,
    accountId: `ACC-${legacyTxn.account_number.substring(0, 8).toUpperCase()}`,
    type: legacyTxn.txn_type === 'CR' ? 'credit' : 'debit',
    amount: legacyTxn.amount_cents / 100,
    currency: legacyTxn.currency_code,
    description: legacyTxn.memo || '',
    category: mapLegacyCategory(legacyTxn.category_code),
    timestamp: new Date(legacyTxn.timestamp * 1000),
  };
}

function mapLegacyCategory(code) {
  const categories = {
    'PAY': 'payroll',
    'VND': 'vendor',
    'UTL': 'utilities',
    'TAX': 'taxes',
    'FEE': 'fees',
    'INT': 'interest',
    'TRF': 'transfer',
    'OTH': 'other',
  };
  return categories[code] || 'other';
}

module.exports = {
  convertLegacyAccount,
  convertLegacyTransaction,
  mapLegacyStatus,
  mapLegacyCategory,
};
