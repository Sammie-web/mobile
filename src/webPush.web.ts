async function apiRequest(path: string, method: string, body?: unknown) {
  // Use the same authenticated API client as the rest of the app.
  const { webPushRequest } = await import('./api');
  return webPushRequest(path, method, body);
}

export async function enableWebPush(): Promise<void> {
  if (!window.isSecureContext || !('serviceWorker' in navigator) ||
      !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Web Push is unavailable here. On iPhone, add Neybor to the Home Screen and open it there.');
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notification permission was not granted.');
  const { public_key } = await apiRequest('/web-push/config', 'GET') as { public_key: string | null };
  if (!public_key) throw new Error('Web Push is not configured on the server yet.');
  const registration = await navigator.serviceWorker.ready;
  const padding = '='.repeat((4 - public_key.length % 4) % 4);
  const raw = atob((public_key + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const key = Uint8Array.from(raw, (character) => character.charCodeAt(0));
  const subscription = await registration.pushManager.getSubscription() ??
    await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await apiRequest('/web-push/subscriptions', 'POST', subscription.toJSON());
}

export async function removeWebPush(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await apiRequest('/web-push/subscriptions', 'DELETE', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}
