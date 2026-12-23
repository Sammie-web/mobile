// Expo native push tokens are unavailable in browsers. In-app activity still works.
export const setNotificationHandler = () => {};
export const AndroidImportance = { HIGH: 4 };
export const setNotificationChannelAsync = async () => null;
export const addNotificationResponseReceivedListener = () => ({ remove() {} });
export const getPermissionsAsync = async () => ({ status: 'denied' });
export const requestPermissionsAsync = async () => ({ status: 'denied' });
export const getExpoPushTokenAsync = async (): Promise<{ data: string }> => {
  throw new Error('Native push notifications are unavailable in the browser.');
};
