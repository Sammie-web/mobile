export async function enableWebPush(): Promise<void> {
  throw new Error('Use native push notifications on this device.');
}

export async function removeWebPush(): Promise<void> {}
