const crypto = require('crypto');
const Bill = require('../models/Bill');

async function generateUniqueInvoiceNumber(partnerId, prefix = 'INV') {
  const cleanPrefix = (prefix || 'INV').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'INV';
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePart = `${yyyy}${mm}${dd}`;

  for (let attempt = 0; attempt < 10; attempt++) {
    const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `${cleanPrefix}-${datePart}-${randomPart}`;
    const exists = await Bill.exists({ partnerId, invoiceNumber: candidate });
    if (!exists) {
      return candidate;
    }
  }

  return `${cleanPrefix}-${datePart}-${Date.now().toString().slice(-5)}`;
}

module.exports = { generateUniqueInvoiceNumber };
