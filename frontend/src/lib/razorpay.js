import { apiRequest } from './api';

let sdkPromise = null;

export function loadRazorpaySdk() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      sdkPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return sdkPromise;
}

export async function payWithRazorpay({ type, packageId, packageKey }) {
  const loaded = await loadRazorpaySdk();
  if (!loaded || !window.Razorpay) {
    throw new Error('Failed to load Razorpay Checkout SDK. Please check your internet connection.');
  }

  const orderRes = await apiRequest('/subscriptions/razorpay/create-order', {
    method: 'POST',
    role: 'partner',
    body: { type, packageId, packageKey },
  });

  return new Promise((resolve, reject) => {
    const options = {
      key: orderRes.keyId,
      amount: orderRes.amount,
      currency: orderRes.currency || 'INR',
      name: orderRes.platformName || 'INMY Business',
      description: orderRes.description || 'Partner Subscription Payment',
      order_id: orderRes.order.id,
      prefill: orderRes.prefill || {},
      theme: { color: '#ea580c' },
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled.')),
      },
      handler: async (response) => {
        try {
          const verifyRes = await apiRequest('/subscriptions/razorpay/verify', {
            method: 'POST',
            role: 'partner',
            body: {
              ...response,
              type,
              packageId,
              packageKey,
            },
          });
          resolve(verifyRes);
        } catch (err) {
          reject(err);
        }
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Razorpay payment failed.'));
    });
    rzp.open();
  });
}
