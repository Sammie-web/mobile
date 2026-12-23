import { Alert } from '../alerts';
import { enableWebPush } from '../webPush';
import * as SecureStore from '../sessionStorage';
import { useCallback, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import * as Notifications from '../nativeNotifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { api, serializeApiError } from '../api';
import {
  Avatar,
  Button,
  Card,
  colors,
  Divider,
  EmptyState,
  Heading,
  InlineNotice,
  Label,
  Pill,
  Screen,
  SectionTitle,
  TextField,
} from '../components/ui';
import { useApp } from '../context';
import type {
  AppNotification,
  RootStackParamList,
  SavedLocation,
  SupportTicket,
} from '../types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function AccountScreen() {
  const navigation = useNavigation<Navigation>();
  const { user, signOut, refreshUser } = useApp();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const updateProfile = async () => {
    if (name.trim().length < 2) {
      setError('Enter your name so your professional knows who to meet.');
      return;
    }
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await api.updateProfile({ name: name.trim(), phone: phone.trim() });
      await refreshUser();
      setEditing(false);
      setMessage('Your profile has been updated.');
    } catch (updateError) {
      setError(serializeApiError(updateError));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign out of Neybor?', 'You can sign in again at any time.', [
      { text: 'Stay signed in', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => void signOut(),
      },
    ]);
  };

  if (!user) {
    return (
      <Screen>
        <Label>YOUR NEYBOR ACCOUNT</Label>
        <Heading subtitle="Sign in to manage your bookings, saved places and profile.">
          Welcome to Neybor
        </Heading>
        <Button
          title="Sign in"
          onPress={() => navigation.navigate('Login')}
        />
        <Button
          title="Create an account"
          variant="secondary"
          onPress={() => navigation.navigate('Register')}
        />
        <Divider />
        <MenuRow
          icon="?"
          title="Help & support"
          onPress={() => navigation.navigate('Support')}
        />
        <MenuRow
          icon="⚙"
          title="App settings"
          onPress={() => navigation.navigate('Settings')}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Label>YOUR ACCOUNT</Label>
      <View style={styles.profileHeader}>
        <Avatar name={user.name} uri={user.avatar_url} size={66} />
        <View style={styles.profileCopy}>
          <Text style={styles.profileName}>{user.name}</Text>
          <Text style={styles.profileEmail}>{user.email}</Text>
          {!user.email_verified_at && !user.email_verified ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('VerifyAccount')}
            >
              <Text style={styles.verifyLink}>Verify your email ›</Text>
            </Pressable>
          ) : (
            <Text style={styles.verifiedEmail}>✓ Email verified</Text>
          )}
        </View>
      </View>

      {error ? <InlineNotice kind="error" message={error} /> : null}
      {message ? <InlineNotice kind="success" message={message} /> : null}

      {editing ? (
        <Card>
          <TextField
            label="Full name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            textContentType="name"
          />
          <TextField
            label="Phone number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder="+234 800 000 0000"
          />
          <Button
            title="Save changes"
            loading={loading}
            onPress={() => void updateProfile()}
          />
          <Button
            title="Cancel"
            variant="text"
            onPress={() => {
              setName(user.name);
              setPhone(user.phone ?? '');
              setEditing(false);
            }}
          />
        </Card>
      ) : (
        <MenuRow
          icon="✎"
          title="Edit personal details"
          onPress={() => setEditing(true)}
        />
      )}

      <View style={styles.menuGroup}>
        <SectionTitle title="Your Neybor" />
        <Card style={styles.menuCard}>
          <MenuRow
            icon="pin"
            title="Saved locations"
            detail="Home, work and other places"
            onPress={() => navigation.navigate('SavedLocations')}
          />
          <Divider />
          <MenuRow
            icon="▣"
            title="Booking history"
            detail="Services you’ve requested"
            onPress={() => navigation.navigate('MainTabs', { screen: 'Bookings' })}
          />
          <Divider />
          <MenuRow
            icon="bell"
            title="Notifications"
            onPress={() => navigation.navigate('Notifications')}
          />
          <Divider />
          <MenuRow
            icon="⚙"
            title="Settings"
            onPress={() => navigation.navigate('Settings')}
          />
        </Card>
      </View>

      <View style={styles.menuGroup}>
        <SectionTitle title="Need a hand?" />
        <Card style={styles.menuCard}>
          <MenuRow
            icon="?"
            title="Help & support"
            detail="We’re here when you need us"
            onPress={() => navigation.navigate('Support')}
          />
        </Card>
      </View>
      <Button title="Sign out" variant="text" onPress={handleSignOut} />
      <Text style={styles.version}>NEYBOR · MADE FOR YOUR NEIGHBOURHOOD</Text>
    </Screen>
  );
}

export function SavedLocationsScreen() {
  const navigation = useNavigation<Navigation>();
  const { user, location, setLocation } = useApp();
  const [locations, setLocations] = useState<SavedLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await api.savedLocations();
      setLocations(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => void load(), [load]));

  const remove = (saved: SavedLocation) => {
    Alert.alert('Remove saved location?', saved.address, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setError('');
          try {
            await api.deleteLocation(saved.id);
            if (location?.id === saved.id) {
              await setLocation(null);
            }
            await load();
          } catch (removeError) {
            setError(serializeApiError(removeError));
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <Heading subtitle="Choose a saved address or add a new place.">
        Saved locations
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {location?.id === 0 ? (
        <Card>
          <Label>CURRENT LOCATION</Label>
          <Text style={styles.locationTitle}>{location.label}</Text>
          <Text style={styles.profileEmail}>{location.address}</Text>
        </Card>
      ) : null}
      {loading ? (
        <Text style={styles.stateText}>Loading saved locations…</Text>
      ) : locations.length ? (
        locations.map((saved) => (
          <Card key={saved.id}>
            <View style={styles.savedTop}>
              <View style={styles.locationIcon}>
                <Text style={styles.locationIconText}>⌖</Text>
              </View>
              <View style={styles.savedCopy}>
                <View style={styles.savedName}>
                  <Text style={styles.locationTitle}>{saved.label}</Text>
                  {saved.is_default ? <Pill label="Default" /> : null}
                </View>
                <Text style={styles.profileEmail}>{saved.address}</Text>
              </View>
            </View>
            <View style={styles.savedActions}>
              {!saved.is_default ? (
                <Button
                  title="Set as default"
                  variant="secondary"
                  onPress={async () => {
                    try {
                      const response = await api.setDefaultLocation(saved.id);
                      await setLocation(response.data);
                      await load();
                    } catch (error) {
                      setError(serializeApiError(error));
                    }
                  }}
                />
              ) : null}
              <Button
                title="Remove"
                variant="text"
                onPress={() => remove(saved)}
              />
            </View>
          </Card>
        ))
      ) : !error ? (
        <EmptyState
          icon="pin"
          title="Save your go-to places"
          body="Add your home or work address for faster service requests."
        />
      ) : null}
      <Button
        title="Add a location"
        onPress={() => navigation.navigate('LocationPicker')}
      />
    </Screen>
  );
}

export function NotificationsScreen() {
  const navigation = useNavigation<Navigation>();
  const { user } = useApp();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await api.notifications();
      setNotifications(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => void load(), [load]));

  const openNotification = async (item: AppNotification) => {
    if (!item.read_at) {
      try {
        await api.readNotification(item.id);
        setNotifications((current) =>
          current.map((notification) =>
            notification.id === item.id
              ? { ...notification, read_at: new Date().toISOString() }
              : notification,
          ),
        );
      } catch (readError) {
        setError(serializeApiError(readError));
        return;
      }
    }
    const bookingId = item.data?.booking_id;
    if (typeof bookingId === 'number') {
      navigation.navigate('Booking', { bookingId });
    }
  };

  return (
    <Screen>
      <Heading subtitle="Updates about your requests and services.">
        Notifications
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {loading ? (
        <Text style={styles.stateText}>Loading notifications…</Text>
      ) : notifications.length ? (
        <View style={styles.notificationList}>
          {notifications.map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.id}
              onPress={() => void openNotification(item)}
              style={({ pressed }) => [
                styles.notification,
                !item.read_at && styles.unreadNotification,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.notificationGlyph}>
                <Text style={styles.notificationGlyphText}>↗</Text>
              </View>
              <View style={styles.notificationCopy}>
                <Text style={styles.notificationTitle}>{item.title}</Text>
                <Text style={styles.profileEmail}>{item.body}</Text>
                <Text style={styles.dateText}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
              {!item.read_at ? <View style={styles.unreadDot} /> : null}
            </Pressable>
          ))}
        </View>
      ) : !error ? (
        <EmptyState
          icon="bell"
          title="You’re all caught up"
          body="Booking updates and service messages will appear here."
        />
      ) : null}
    </Screen>
  );
}

export function SettingsScreen() {
  const { user } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const enableNotifications = async () => {
    setError('');
    setMessage('');
    if (!user) {
      setError('Sign in to connect notifications to your account.');
      return;
    }
    if (Platform.OS === 'web') {
      setLoading(true);
      try {
        await enableWebPush();
        setMessage('Browser notifications are enabled.');
      } catch (pushError) {
        setError(serializeApiError(pushError));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!Device.isDevice) {
      setError('Push notifications require a physical device.');
      return;
    }
    setLoading(true);
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('bookings', {
          name: 'Booking updates', importance: Notifications.AndroidImportance.HIGH,
        });
      }
      const existing = await Notifications.getPermissionsAsync();
      const permission =
        existing.status === 'granted'
          ? existing
          : await Notifications.requestPermissionsAsync();
      if (permission.status !== 'granted') {
        setError('Notifications are off. You can enable them in your device settings.');
        return;
      }
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId;
      if (!projectId) {
        setError('Push notifications need an EAS project ID. Configure EAS_PROJECT_ID and rebuild the app.');
        return;
      }
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      await api.registerPushToken(token, Device.osName?.toLowerCase() === 'ios' ? 'ios' : 'android');
      await SecureStore.setItemAsync('neybor.push.token', token);
      setMessage('Push notifications are enabled on this device.');
    } catch (pushError) {
      setError(serializeApiError(pushError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Heading subtitle="Make Neybor work the way you like.">
        Settings
      </Heading>
      <Card>
        <SectionTitle title="Notifications" />
        <Text style={styles.profileEmail}>
          Get updates when a professional responds or your service status changes.
        </Text>
        <Button
          title="Enable push notifications"
          variant="secondary"
          loading={loading}
          onPress={() => void enableNotifications()}
        />
        {error ? <InlineNotice kind="error" message={error} /> : null}
        {message ? <InlineNotice kind="success" message={message} /> : null}
      </Card>
      <Card>
        <SectionTitle title="Privacy & safety" />
        <Text style={styles.profileEmail}>
          Your precise location is used to find nearby professionals and share
          your service address only when you submit a request.
        </Text>
      </Card>
      <Card>
        <SectionTitle title="About Neybor" />
        <Text style={styles.profileEmail}>
          NEYBOR · Connecting neighbours with trusted local professionals.
        </Text>
      </Card>
    </Screen>
  );
}

export function SupportScreen() {
  const navigation = useNavigation<Navigation>();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { user } = useApp();

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await api.supportTickets();
      setTickets(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => void load(), [load]));

  const submit = async () => {
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setError('Add a subject and a few details so our team can help.');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.createSupportTicket({
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      setSuccess('Your message is with our support team. We’ll be in touch.');
      await load();
    } catch (submitError) {
      setError(serializeApiError(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Heading subtitle="Tell us what happened and our team will follow up.">
        How can we help?
      </Heading>
      <Card>
        <TextField
          label="What do you need help with?"
          value={subject}
          onChangeText={setSubject}
          placeholder="e.g. Question about a booking"
          maxLength={150}
        />
        <TextField
          label="Message"
          value={message}
          onChangeText={setMessage}
          placeholder="Share a few details..."
          multiline
          maxLength={2000}
          textAlignVertical="top"
          style={styles.supportMessage}
        />
        {error ? <InlineNotice kind="error" message={error} /> : null}
        {success ? <InlineNotice kind="success" message={success} /> : null}
        <Button
          title="Send message"
          loading={submitting}
          onPress={() => void submit()}
        />
      </Card>
      <View style={styles.menuGroup}>
        <SectionTitle title="Your support requests" />
        {loading ? (
          <Text style={styles.stateText}>Loading your messages…</Text>
        ) : tickets.length ? (
          tickets.map((ticket) => (
            <Card key={ticket.id}>
              <View style={styles.ticketTop}>
                <Text style={styles.ticketSubject}>{ticket.subject}</Text>
                <Pill
                  label={ticket.status.replace('_', ' ')}
                  tone={ticket.status === 'resolved' ? 'green' : 'amber'}
                />
              </View>
              <Text style={styles.profileEmail}>{ticket.message}</Text>
              <Text style={styles.dateText}>
                {new Date(ticket.created_at).toLocaleDateString()}
              </Text>
            </Card>
          ))
        ) : !error ? (
          <Text style={styles.profileEmail}>Your messages to us will appear here.</Text>
        ) : null}
      </View>
    </Screen>
  );
}

function MenuRow({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: string;
  title: string;
  detail?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
    >
      <View style={styles.menuIcon}>
        <Text style={styles.menuIconText}>{icon}</Text>
      </View>
      <View style={styles.menuCopy}>
        <Text style={styles.menuTitle}>{title}</Text>
        {detail ? <Text style={styles.menuDetail}>{detail}</Text> : null}
      </View>
      <Text style={styles.menuChevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  profileCopy: { flex: 1, gap: 5 },
  profileName: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  profileEmail: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  verifyLink: { color: colors.amber, fontWeight: '800', fontSize: 12, marginTop: 1 },
  verifiedEmail: { color: colors.green, fontWeight: '700', fontSize: 11 },
  menuGroup: { gap: 11, marginTop: 8 },
  menuCard: { paddingVertical: 3 },
  menuRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  pressed: { opacity: 0.75 },
  menuIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  menuIconText: { color: colors.green, fontSize: 18, fontWeight: '800' },
  menuCopy: { flex: 1, gap: 3 },
  menuTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  menuDetail: { color: colors.muted, fontSize: 11 },
  menuChevron: { color: colors.muted, fontSize: 23 },
  version: { color: colors.muted, fontSize: 9, textAlign: 'center', letterSpacing: 1, paddingTop: 8 },
  locationTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  savedTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  locationIcon: { width: 40, height: 40, borderRadius: 15, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  locationIconText: { color: colors.green, fontSize: 21, fontWeight: '800' },
  savedCopy: { flex: 1, gap: 4 },
  savedName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savedActions: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  stateText: { color: colors.muted, textAlign: 'center', paddingVertical: 24 },
  notificationList: { gap: 9 },
  notification: { flexDirection: 'row', gap: 11, alignItems: 'flex-start', borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 14 },
  unreadNotification: { borderColor: '#b5d3c1', backgroundColor: '#f4faf5' },
  notificationGlyph: { width: 36, height: 36, borderRadius: 13, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  notificationGlyphText: { color: colors.green, fontSize: 18, fontWeight: '800' },
  notificationCopy: { flex: 1, gap: 4 },
  notificationTitle: { color: colors.ink, fontWeight: '800', fontSize: 13 },
  dateText: { color: colors.muted, fontSize: 10 },
  unreadDot: { width: 8, height: 8, borderRadius: 5, backgroundColor: colors.green, marginTop: 5 },
  supportMessage: { minHeight: 100, paddingTop: 12 },
  ticketTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 9 },
  ticketSubject: { flex: 1, color: colors.ink, fontWeight: '800', fontSize: 14 },
});
