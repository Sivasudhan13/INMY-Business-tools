const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

let cachedBucket = null;

function getS3Config() {
  const accessKeyId = (process.env.AWS_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.AWS_SECRET_ACCESS_KEY || '').trim();
  const endpoint = (process.env.AWS_ENDPOINT_URL_S3 || 'https://t3.storage.dev').trim().replace(/\/+$/, '');
  const region = (process.env.AWS_REGION || 'auto').trim();
  const bucket = (process.env.AWS_S3_BUCKET || '').trim();
  return {
    enabled: Boolean(accessKeyId && secretAccessKey && endpoint),
    accessKeyId,
    secretAccessKey,
    endpoint,
    region,
    bucket,
  };
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function signS3Request({ method, urlStr, body = Buffer.alloc(0), contentType = '' }) {
  const cfg = getS3Config();
  const u = new URL(urlStr);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);

  const headers = {
    host: u.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) {
    headers['content-type'] = contentType;
  }

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    u.pathname,
    u.search ? u.search.slice(1) : '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, cfg.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    ...headers,
    Authorization: authorization,
  };
}

async function resolveBucket() {
  const cfg = getS3Config();
  if (cfg.bucket) return cfg.bucket;
  if (cachedBucket) return cachedBucket;

  // Try listing existing buckets
  const listHeaders = signS3Request({ method: 'GET', urlStr: `${cfg.endpoint}/` });
  const listRes = await fetch(`${cfg.endpoint}/`, { method: 'GET', headers: listHeaders });
  if (listRes.ok) {
    const xml = await listRes.text();
    const match = xml.match(/<Name>([^<]+)<\/Name>/);
    if (match && match[1]) {
      cachedBucket = match[1].trim();
      return cachedBucket;
    }
  }

  // Create default bucket if none exists
  const defaultBucket = 'inmy-pos-uploads';
  const createHeaders = signS3Request({ method: 'PUT', urlStr: `${cfg.endpoint}/${defaultBucket}` });
  const createRes = await fetch(`${cfg.endpoint}/${defaultBucket}`, {
    method: 'PUT',
    headers: createHeaders,
  });
  if (createRes.ok || createRes.status === 409) {
    cachedBucket = defaultBucket;
    return cachedBucket;
  }

  throw new Error('Could not resolve or create S3 bucket');
}

async function uploadFileToS3(file, folder = 'general') {
  if (!file) return '';
  const cfg = getS3Config();
  const localFallback = `/uploads/${file.filename}`;
  if (!cfg.enabled) return localFallback;

  try {
    const bucket = await resolveBucket();
    const key = `${folder}/${file.filename || path.basename(file.path)}`;
    const body = fs.readFileSync(file.path);
    const contentType = file.mimetype || 'application/octet-stream';
    const urlStr = `${cfg.endpoint}/${bucket}/${key}`;

    const headers = signS3Request({
      method: 'PUT',
      urlStr,
      body,
      contentType,
    });

    const res = await fetch(urlStr, {
      method: 'PUT',
      headers,
      body,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[S3 Upload Failed]', res.status, errText);
      return localFallback;
    }

    // Remove temporary local file after successful cloud upload
    try {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    } catch {
      // ignore cleanup error
    }

    return `/uploads/cloud/${key}`;
  } catch (err) {
    console.error('[S3 Upload Error]', err.message);
    return localFallback;
  }
}

async function getFileFromS3(key) {
  const cfg = getS3Config();
  if (!cfg.enabled) return null;

  const bucket = await resolveBucket();
  const cleanKey = String(key || '').replace(/^\/+/, '');
  const urlStr = `${cfg.endpoint}/${bucket}/${cleanKey}`;
  const headers = signS3Request({ method: 'GET', urlStr });

  const res = await fetch(urlStr, { method: 'GET', headers });
  if (!res.ok) return null;

  const arrayBuffer = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: res.headers.get('content-type') || 'application/octet-stream',
  };
}

async function uploadBufferToS3(buffer, filename, contentType = 'application/pdf', folder = 'bills') {
  const cfg = getS3Config();
  if (!cfg.enabled) {
    const uploadDir = path.join(__dirname, '..', '..', 'uploads', folder);
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const safeName = `${Date.now()}-${path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    fs.writeFileSync(path.join(uploadDir, safeName), buffer);
    return `/uploads/${folder}/${safeName}`;
  }

  try {
    const bucket = await resolveBucket();
    const safeName = `${Date.now()}-${path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const key = `${folder}/${safeName}`;
    const urlStr = `${cfg.endpoint}/${bucket}/${key}`;
    const headers = signS3Request({ method: 'PUT', urlStr, body: buffer, contentType });
    const res = await fetch(urlStr, { method: 'PUT', headers, body: buffer });
    if (!res.ok) throw new Error(`S3 status ${res.status}`);
    return `/uploads/cloud/${key}`;
  } catch (err) {
    console.error('[S3 Buffer Upload Error]', err.message);
    return null;
  }
}

module.exports = {
  getS3Config,
  uploadFileToS3,
  uploadBufferToS3,
  getFileFromS3,
};
