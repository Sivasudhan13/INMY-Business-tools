// Thermal Printer Integration:
// 1. Browser Print (58mm & 80mm formatted receipt window)
// 2. USB / Serial ESC/POS Thermal Printer (Web Serial API)
// 3. Bluetooth ESC/POS Thermal Printer (Web Bluetooth API - BLE GATT)

const ESC = 0x1b;
const GS = 0x1d;

let cachedBleDevice = null;
let cachedBleCharacteristic = null;

function padLine(left, right, width) {
  const l = String(left);
  const r = String(right);
  const space = Math.max(1, width - l.length - r.length);
  if (l.length + r.length >= width) {
    return `${l.slice(0, Math.max(1, width - r.length - 1))} ${r}`;
  }
  return `${l}${' '.repeat(space)}${r}`;
}

export function buildEscPosBytes(bill, partner, paperWidth = '80mm') {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const currency =
    partner?.settings?.currencySymbol === '₹'
      ? 'Rs.'
      : partner?.settings?.currencySymbol || 'Rs.';
  const divider = '-'.repeat(cols);
  const encoder = new TextEncoder();
  const chunks = [];

  const pushBytes = (...bytes) => chunks.push(new Uint8Array(bytes));
  const pushText = (text) => chunks.push(encoder.encode(`${text}\n`));

  // Initialize printer
  pushBytes(ESC, 0x40);
  // Center align
  pushBytes(ESC, 0x61, 0x01);
  // Bold on
  pushBytes(ESC, 0x45, 0x01);
  pushText(partner?.restaurantName || 'INMY Business');
  pushBytes(ESC, 0x45, 0x00);
  if (partner?.serviceType) pushText(partner.serviceType);
  if (partner?.address) pushText(partner.address);
  if (partner?.mobile) pushText(`Ph: ${partner.mobile}`);
  if (partner?.gstin) pushText(`GSTIN: ${partner.gstin}`);
  if (partner?.settings?.receiptHeader) pushText(partner.settings.receiptHeader);

  // Left align
  pushBytes(ESC, 0x61, 0x00);
  pushText(divider);
  pushText(`Invoice: ${bill.invoiceNumber}`);
  pushText(`Date: ${new Date(bill.createdAt || Date.now()).toLocaleString('en-IN')}`);
  if (bill.customerName) pushText(`Customer: ${bill.customerName}`);
  pushText(`Mobile: ${bill.customerMobile}`);
  if (bill.jobDetails) pushText(`Job/Note: ${bill.jobDetails}`);
  pushText(divider);

  for (const item of bill.items || []) {
    pushText(item.name);
    pushText(
      padLine(
        `  ${item.quantity} x ${currency}${Number(item.price).toFixed(2)}`,
        `${currency}${Number(item.lineTotal).toFixed(2)}`,
        cols
      )
    );
  }

  pushText(divider);
  pushText(padLine('Subtotal', `${currency}${Number(bill.subtotal).toFixed(2)}`, cols));
  if (Number(bill.discountAmount) > 0) {
    pushText(padLine('Discount', `-${currency}${Number(bill.discountAmount).toFixed(2)}`, cols));
  }
  if (Number(bill.taxAmount) > 0) {
    pushText(padLine(`Tax (${bill.taxRate || 0}%)`, `${currency}${Number(bill.taxAmount).toFixed(2)}`, cols));
  }

  pushBytes(ESC, 0x45, 0x01);
  pushText(padLine('TOTAL', `${currency}${Number(bill.totalAmount).toFixed(2)}`, cols));
  pushBytes(ESC, 0x45, 0x00);
  pushText(padLine('Payment', bill.paymentMethod || 'CASH', cols));
  pushText(divider);

  pushBytes(ESC, 0x61, 0x01);
  pushText(partner?.settings?.receiptFooter || 'Thank you! Visit Again!');
  pushText('\n\n\n');
  // Cut paper
  pushBytes(GS, 0x56, 0x41, 0x03);

  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export function printViaBrowser(bill, partner, paperWidth = '80mm') {
  const widthMm = paperWidth === '58mm' ? '58mm' : '80mm';
  const currency = partner?.settings?.currencySymbol || '₹';
  const dateStr = new Date(bill.createdAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const rowsHtml = (bill.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:3px 0;text-align:left;">
          <div style="font-weight:600;">${escapeHtml(item.name)}</div>
          <div style="font-size:11px;color:#444;">${item.quantity} x ${currency}${Number(item.price).toFixed(2)}</div>
        </td>
        <td style="padding:3px 0;text-align:right;vertical-align:top;font-weight:600;">
          ${currency}${Number(item.lineTotal).toFixed(2)}
        </td>
      </tr>`
    )
    .join('');

  const html = `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(bill.invoiceNumber)}</title>
      <style>
        @page { size: ${widthMm} auto; margin: 2mm; }
        body {
          width: ${widthMm};
          margin: 0 auto;
          padding: 4mm 2mm;
          font-family: 'Courier New', Courier, monospace;
          font-size: ${paperWidth === '58mm' ? '11px' : '12px'};
          color: #000;
        }
        .center { text-align: center; }
        .hr { border-top: 1px dashed #000; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; }
        .row { display: flex; justify-content: space-between; margin: 2px 0; }
        .bold { font-weight: 700; }
      </style>
    </head>
    <body>
      <div class="center">
        ${partner?.logoUrl ? `<img src="${escapeHtml(partner.logoUrl)}" style="max-height:44px;margin:0 auto 4px;display:block;" />` : ''}
        <div class="bold" style="font-size:15px;">${escapeHtml(partner?.restaurantName || 'INMY Business')}</div>
        ${partner?.serviceType ? `<div style="font-size:11px;">${escapeHtml(partner.serviceType)}</div>` : ''}
        ${partner?.address ? `<div>${escapeHtml(partner.address)}</div>` : ''}
        ${partner?.mobile ? `<div>Ph: ${escapeHtml(partner.mobile)}</div>` : ''}
        ${partner?.gstin ? `<div>GSTIN: ${escapeHtml(partner.gstin)}</div>` : ''}
        ${partner?.settings?.receiptHeader ? `<div style="margin-top:3px;">${escapeHtml(partner.settings.receiptHeader)}</div>` : ''}
      </div>
      <div class="hr"></div>
      <div>Invoice: <span class="bold">${escapeHtml(bill.invoiceNumber)}</span></div>
      <div>Date: ${escapeHtml(dateStr)}</div>
      ${bill.customerName ? `<div>Name: ${escapeHtml(bill.customerName)}</div>` : ''}
      <div>Mobile: ${escapeHtml(bill.customerMobile)}</div>
      ${bill.jobDetails ? `<div>Details: ${escapeHtml(bill.jobDetails)}</div>` : ''}
      <div class="hr"></div>
      <table>
        <thead>
          <tr style="border-bottom:1px dashed #000;">
            <th style="text-align:left;padding-bottom:3px;">Item</th>
            <th style="text-align:right;padding-bottom:3px;">Amt</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="hr"></div>
      <div class="row"><span>Subtotal</span><span>${currency}${Number(bill.subtotal).toFixed(2)}</span></div>
      ${Number(bill.discountAmount) > 0 ? `<div class="row"><span>Discount</span><span>-${currency}${Number(bill.discountAmount).toFixed(2)}</span></div>` : ''}
      ${Number(bill.taxAmount) > 0 ? `<div class="row"><span>Tax (${bill.taxRate || 0}%)</span><span>${currency}${Number(bill.taxAmount).toFixed(2)}</span></div>` : ''}
      ${Number(bill.platformFee) > 0 ? `<div class="row"><span>Platform Fee</span><span>${currency}${Number(bill.platformFee).toFixed(2)}</span></div>` : ''}
      <div class="hr"></div>
      <div class="row bold" style="font-size:14px;"><span>TOTAL</span><span>${currency}${Number(bill.totalAmount).toFixed(2)}</span></div>
      <div class="row"><span>Payment</span><span>${escapeHtml(bill.paymentMethod || 'CASH')}</span></div>
      <div class="hr"></div>
      <div class="center" style="margin-top:6px;">
        ${escapeHtml(partner?.settings?.receiptFooter || 'Thank you! Visit Again!')}
      </div>
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 300);
        };
      </script>
    </body>
  </html>`;

  const win = window.open('', '_blank', 'width=420,height=680');
  if (!win) {
    throw new Error('Popup blocked. Please allow popups to print the receipt.');
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export async function printViaUsbSerial(bill, partner, paperWidth = '80mm') {
  if (!window.isSecureContext) {
    throw new Error('USB/Serial printing requires HTTPS or localhost.');
  }
  if (!('serial' in navigator)) {
    throw new Error('Web Serial API is not supported in this browser. Use Chrome or Edge on desktop.');
  }
  const port = await navigator.serial.requestPort();
  await port.open({ baudRate: 9600 });
  const writer = port.writable.getWriter();
  try {
    const bytes = buildEscPosBytes(bill, partner, paperWidth);
    await writer.write(bytes);
  } finally {
    writer.releaseLock();
    await port.close();
  }
}

const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standard BLE Thermal Printer
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star / Generic BLE POS
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC Transparent UART
  '0000ff00-0000-1000-8000-00805f9b34fb', // Common 58mm/80mm BLE Printer
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / JDY BLE UART
  '0000ae30-0000-1000-8000-00805f9b34fb', // AE30 Thermal Printer
  '0000af30-0000-1000-8000-00805f9b34fb', // AF30 Thermal Printer
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', // Generic POS BLE
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveBleCharacteristic() {
  if (cachedBleDevice?.gatt?.connected && cachedBleCharacteristic) {
    return cachedBleCharacteristic;
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_PRINTER_SERVICES,
  });

  const server = await device.gatt.connect();
  let characteristic = null;

  for (const uuid of BLE_PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(uuid);
      const chars = await service.getCharacteristics();
      characteristic =
        chars.find((c) => c.properties.writeWithoutResponse) ||
        chars.find((c) => c.properties.write);
      if (characteristic) break;
    } catch {
      // try next known UUID
    }
  }

  // Fallback: scan all exposed primary services if printer uses a custom UUID
  if (!characteristic && typeof server.getPrimaryServices === 'function') {
    try {
      const services = await server.getPrimaryServices();
      for (const service of services) {
        const chars = await service.getCharacteristics();
        characteristic =
          chars.find((c) => c.properties.writeWithoutResponse) ||
          chars.find((c) => c.properties.write);
        if (characteristic) break;
      }
    } catch {
      // ignore fallback error
    }
  }

  if (!characteristic) {
    throw new Error(
      'No BLE GATT print service found. If your printer is Classic Bluetooth (SPP), pair it in Windows/Android Bluetooth settings and use "USB / Serial (COM Port)" or "Print Receipt (Browser)".'
    );
  }

  cachedBleDevice = device;
  cachedBleCharacteristic = characteristic;
  device.addEventListener('gattserverdisconnected', () => {
    cachedBleCharacteristic = null;
  });

  return characteristic;
}

export async function printViaBluetooth(bill, partner, paperWidth = '80mm') {
  if (!window.isSecureContext) {
    throw new Error('Bluetooth printing requires HTTPS or localhost.');
  }
  if (!('bluetooth' in navigator)) {
    throw new Error(
      'Web Bluetooth is not supported in this browser. Use Chrome/Edge on Desktop or Android, or use Browser Print.'
    );
  }

  let characteristic;
  try {
    characteristic = await resolveBleCharacteristic();
  } catch (err) {
    cachedBleDevice = null;
    cachedBleCharacteristic = null;
    throw err;
  }

  const bytes = buildEscPosBytes(bill, partner, paperWidth);
  // 20-byte chunks ensure compatibility with standard BLE 4.0/4.2 23-byte ATT MTU
  const chunkSize = 20;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.slice(i, i + chunkSize);
    if (characteristic.properties.writeWithoutResponse) {
      await characteristic.writeValueWithoutResponse(slice);
    } else {
      await characteristic.writeValue(slice);
    }
    await sleep(15);
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printKotViaBrowser(items, partner, tableNumber = 'Counter') {
  const dateStr = new Date().toLocaleString('en-IN', { timeStyle: 'short', dateStyle: 'short' });
  const rows = (items || [])
    .map(
      (i) =>
        `<tr><td style="padding:4px 0;font-weight:700;">${escapeHtml(i.name)}</td><td style="padding:4px 0;text-align:right;font-weight:700;">x${i.quantity}</td></tr>`
    )
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>KOT</title>
  <style>@page{size:80mm auto;margin:2mm;}body{width:76mm;margin:0 auto;font-family:'Courier New',monospace;font-size:13px;}</style>
  </head><body>
    <div style="text-align:center;font-weight:700;font-size:15px;">KITCHEN ORDER TICKET (KOT)</div>
    <div style="text-align:center;font-size:12px;">${escapeHtml(partner?.restaurantName || '')}</div>
    <div style="border-top:1px dashed #000;margin:6px 0;"></div>
    <div style="display:flex;justify-content:space-between;font-weight:700;"><span>Table: ${escapeHtml(tableNumber)}</span><span>${escapeHtml(dateStr)}</span></div>
    <div style="border-top:1px dashed #000;margin:6px 0;"></div>
    <table style="width:100%;border-collapse:collapse;">${rows}</table>
    <div style="border-top:1px dashed #000;margin:8px 0;"></div>
    <script>window.onload=function(){window.print();setTimeout(function(){window.close();},300);}</script>
  </body></html>`;

  const win = window.open('', '_blank', 'width=380,height=520');
  if (!win) throw new Error('Popup blocked. Allow popups to print KOT.');
  win.document.open();
  win.document.write(html);
  win.document.close();
}
