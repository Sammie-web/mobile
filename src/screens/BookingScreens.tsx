import { Alert } from '../alerts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import * as Location from 'expo-location';
import {
  Camera,
  Map,
  type CameraRef,
  type ViewStateChangeEvent,
} from '../maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, serializeApiError } from '../api';
import {
  AddressRow,
  Avatar,
  BottomSheet,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Heading,
  Icon,
  IconButton,
  InlineNotice,
  Label,
  MapCenterPin,
  Pill,
  RadarPulse,
  Rating,
  Row,
  Screen,
  SectionTitle,
  SegmentedControl,
  TextField,
} from '../components/ui';
import { useApp } from '../context';
import type {
  Booking,
  BookingStatus,
  RootStackParamList,
  SavedLocation,
  Service,
} from '../types';
import {
  mapRegionToZoom,
  mapViewStateToRegion,
  OPEN_MAP_STYLE,
  type MapRegion,
} from '../mapUtils';
import { palette, radius, shadow, spacing, type } from '../theme';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const BENIN: MapRegion = {
  latitude: 6.335,
  longitude: 5.6037,
  latitudeDelta: 0.045,
  longitudeDelta: 0.045,
};

const statusNames: Record<BookingStatus, string> = {
  pending_matching: 'Finding a professional',
  offered: 'Finding your Neybor',
  matched: 'Request accepted',
  matching: 'Finding your Neybor',
  requested: 'Request sent',
  accepted: 'Request accepted',
  en_route: 'Your Neybor is on the way',
  arrived: 'Your Neybor has arrived',
  in_progress: 'Service in progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_provider_available: 'No professionals available',
};

const activeStatuses: BookingStatus[] = [
  'pending_matching',
  'offered',
  'matched',
  'matching',
  'requested',
  'accepted',
  'en_route',
  'arrived',
  'in_progress',
  'no_provider_available',
];

// Statuses in which the rider may still cancel a request that is being matched.
const cancellableStatuses: BookingStatus[] = ['matching', 'pending_matching', 'offered'];

const statusTone = (status: BookingStatus): 'brand' | 'neutral' | 'warning' | 'danger' =>
  status === 'cancelled'
    ? 'danger'
    : status === 'completed'
      ? 'brand'
      : status === 'no_provider_available'
        ? 'warning'
        : 'neutral';

/* ================================================================== *
 * Booking history — Bolt "Your rides" list
 * ================================================================== */
export function BookingHistoryScreen() {
  const navigation = useNavigation<Navigation>();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'active' | 'past'>('active');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.bookings();
      setBookings(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void load(), [load]));

  const filtered = useMemo(
    () =>
      bookings.filter((booking) =>
        tab === 'past'
          ? !activeStatuses.includes(booking.status)
          : activeStatuses.includes(booking.status),
      ),
    [bookings, tab],
  );

  return (
    <Screen>
      <Row justify="space-between">
        <Heading subtitle="Everything you have booked, in one place.">Your bookings</Heading>
        <IconButton
          name="clock"
          accessibilityLabel="Reload bookings"
          onPress={() => void load()}
          size={40}
        />
      </Row>

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'past', label: 'Past' },
        ]}
      />

      {error ? <InlineNotice kind="error" message={error} /> : null}

      {loading ? (
        <Text style={styles.stateText}>Loading your bookings…</Text>
      ) : filtered.length ? (
        <View style={{ gap: spacing.md }}>
          {filtered.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onPress={() => navigation.navigate('Booking', { bookingId: booking.id })}
            />
          ))}
        </View>
      ) : !error ? (
        <EmptyState
          icon={tab === 'past' ? 'check' : 'route'}
          title={tab === 'past' ? 'No past bookings' : 'Nothing booked yet'}
          body={
            tab === 'past'
              ? 'Completed and cancelled services will appear here.'
              : 'When you request a service, you can follow it here.'
          }
          action={
            <Button
              title="Find a professional"
              onPress={() => navigation.navigate('MainTabs', { screen: 'Discover' })}
            />
          }
        />
      ) : (
        <Button title="Try again" onPress={() => void load()} />
      )}
    </Screen>
  );
}

/* ================================================================== *
 * Request flow — Bolt "Choose a ride" with fare estimate
 * ================================================================== */
export function CreateRequestScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Request'>>();
  const { user, location: selectedLocation } = useApp();
  const [service, setService] = useState<Service | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [location, setLocation] = useState<SavedLocation | null>(selectedLocation);
  const [notes, setNotes] = useState('');
  const [schedule, setSchedule] = useState<'asap' | 'tomorrow'>('asap');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [serviceResponse, locationResponse] = await Promise.all([
        api.service(route.params.serviceId),
        api.savedLocations(),
      ]);
      setService(serviceResponse.data);
      setSavedLocations(locationResponse.data);
      setLocation(
        selectedLocation?.id
          ? locationResponse.data.find((item) => item.id === selectedLocation.id) ??
              locationResponse.data.find((item) => item.is_default) ??
              locationResponse.data[0] ??
              selectedLocation
          : locationResponse.data.find((item) => item.is_default) ??
              locationResponse.data[0] ??
              selectedLocation,
      );
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [route.params.serviceId, selectedLocation, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!user) {
      navigation.navigate('Login', { serviceId: route.params.serviceId });
      return;
    }
    if (!service) {
      setError('This service could not be loaded. Please try again.');
      return;
    }
    if (!location) {
      setError('Choose the service location to continue.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const scheduledAt =
        schedule === 'tomorrow'
          ? (() => {
              const tomorrow = new Date();
              tomorrow.setDate(tomorrow.getDate() + 1);
              tomorrow.setHours(9, 0, 0, 0);
              return tomorrow.toISOString();
            })()
          : undefined;
      const response = await api.createBooking({
        service_id: service.id,
        saved_location_id: location.id > 0 ? location.id : undefined,
        address: location.address,
        latitude: location.latitude,
        longitude: location.longitude,
        scheduled_at: scheduledAt,
        notes: notes.trim() || undefined,
      });
      navigation.replace('Matching', { bookingId: response.data.id });
    } catch (requestError) {
      setError(serializeApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <Screen>
        <Heading subtitle="Sign in to send a request and track your booking.">
          Almost there
        </Heading>
        <Button
          title="Sign in to continue"
          onPress={() => navigation.navigate('Login', { serviceId: route.params.serviceId })}
        />
        <Button
          title="Create an account"
          variant="secondary"
          onPress={() => navigation.navigate('Register')}
        />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen>
        <Text style={styles.stateText}>Preparing your request…</Text>
      </Screen>
    );
  }

  const fareLabel = service
    ? service.price_type === 'quote'
      ? 'Quote on request'
      : `₦${Number(service.price_from ?? 0).toLocaleString('en-NG')}`
    : '—';

  return (
    <Screen>
      <Heading subtitle="Confirm the details and we will find your Neybor.">
        Request this service
      </Heading>

      {/* Route card — Bolt's pickup/dropoff block */}
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <AddressRow
          label="PICKUP"
          value={location?.address ?? 'Choose where they should meet you'}
          onPress={() => navigation.navigate('LocationPicker', { returnToRequest: true })}
        />
        <Divider inset={26} />
        <AddressRow
          label="SERVICE"
          value={
            service
              ? `${service.name} · ${service.provider.business_name ?? service.provider.name}`
              : 'Loading service'
          }
          tone="end"
        />
      </Card>

      {/* Saved places */}
      {savedLocations.length ? (
        <View style={{ gap: spacing.sm }}>
          <Label>SAVED PLACES</Label>
          <View style={styles.chipWrap}>
            {savedLocations.map((saved) => (
              <Chip
                key={saved.id}
                label={saved.label}
                selected={location?.id === saved.id}
                onPress={() => setLocation(saved)}
                icon="pin"
              />
            ))}
          </View>
        </View>
      ) : null}

      {/* Service selection card — Bolt's ride options */}
      {service ? (
        <View style={{ gap: spacing.sm }}>
          <Label>YOUR SERVICE</Label>
          <View style={styles.optionCard}>
            <View style={styles.optionIcon}>
              <Icon name="user" size={20} color={palette.brandInk} weight={2.2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.optionTitle}>{service.name}</Text>
              <Text style={styles.optionMeta}>
                {service.provider.business_name ?? service.provider.name}
                {service.provider.is_verified ? ' · Verified' : ''}
              </Text>
              <Rating
                value={service.provider.rating}
                count={service.provider.review_count}
                compact
              />
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={styles.optionPrice}>{fareLabel}</Text>
              <Text style={styles.optionPriceNote}>
                {service.price_type === 'quote' ? 'estimate' : 'from'}
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {/* When */}
      <View style={{ gap: spacing.sm }}>
        <Label>WHEN</Label>
        <SegmentedControl
          value={schedule}
          onChange={setSchedule}
          options={[
            { value: 'asap', label: 'As soon as possible' },
            { value: 'tomorrow', label: 'Tomorrow · 9:00' },
          ]}
        />
      </View>

      <TextField
        label="Notes for the professional (optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder="Add helpful details about the job"
        multiline
        textAlignVertical="top"
        style={styles.notes}
        maxLength={1000}
      />

      {error ? <InlineNotice kind="error" message={error} /> : null}

      <Button
        title={submitting ? 'Sending request…' : 'Find a professional'}
        loading={submitting}
        onPress={() => void submit()}
      />
      <Text style={styles.legal}>No payment is taken when you send a request.</Text>
    </Screen>
  );
}

/* ================================================================== *
 * Location picker — Bolt "move the map" address selection
 * ================================================================== */
export function LocationPickerScreen() {
  const navigation = useNavigation<Navigation>();
  const insets = useSafeAreaInsets();
  const { user, location, setLocation: setGlobalLocation } = useApp();
  const [region, setRegion] = useState<MapRegion>(() =>
    location
      ? { ...BENIN, latitude: location.latitude, longitude: location.longitude }
      : BENIN,
  );
  const [address, setAddress] = useState(location?.address ?? 'Benin City, Edo State');
  const [label, setLabel] = useState(location?.label ?? 'Home');
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const cameraRef = useRef<CameraRef>(null);

  const locateMe = async () => {
    setError('');
    setLoadingLocation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setError('Allow location access in your device settings to use your current position.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        ...region,
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
      setRegion(next);
      cameraRef.current?.easeTo({
        center: [next.longitude, next.latitude],
        zoom: mapRegionToZoom(next),
        duration: 350,
      });
      if (Platform.OS === 'web') {
        setMessage('Location found. Enter your street address below.');
        return;
      }
      const [place] = await Location.reverseGeocodeAsync({
        latitude: next.latitude,
        longitude: next.longitude,
      });
      if (place) {
        setAddress(
          [place.street, place.district, place.city, place.region].filter(Boolean).join(', '),
        );
      }
    } catch (locationError) {
      setError(serializeApiError(locationError));
    } finally {
      setLoadingLocation(false);
    }
  };

  const updateAddressFromMap = async (latitude: number, longitude: number) => {
    setRegion((current) => ({ ...current, latitude, longitude }));
    if (Platform.OS === 'web') {
      setMessage('Pin placed. Enter the street address below.');
      return;
    }
    try {
      const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (place) {
        setAddress(
          [place.street, place.district, place.city, place.region].filter(Boolean).join(', '),
        );
      }
    } catch {
      setMessage('Pin placed. Add the street address below if it needs more detail.');
    }
  };

  const onMapRegionChange = (viewState: ViewStateChangeEvent) => {
    const nextRegion = mapViewStateToRegion(viewState);
    setRegion(nextRegion);
    if (viewState.userInteraction) {
      void updateAddressFromMap(nextRegion.latitude, nextRegion.longitude);
    }
  };

  const save = async () => {
    if (!address.trim()) {
      setError('Enter the address where your service should take place.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      let saved: SavedLocation = {
        id: 0,
        label: label.trim() || 'My place',
        address: address.trim(),
        latitude: region.latitude,
        longitude: region.longitude,
        is_default: true,
      };
      if (user) {
        const response = await api.saveLocation(saved);
        saved = response.data;
      }
      await setGlobalLocation(saved);
      navigation.goBack();
    } catch (saveError) {
      setError(serializeApiError(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.mapRoot}>
      <Map
        accessibilityLabel="Choose service address on map"
        mapStyle={OPEN_MAP_STYLE}
        onRegionDidChange={(event) => onMapRegionChange(event.nativeEvent)}
        onPress={(event) => {
          const [longitude, latitude] = event.nativeEvent.lngLat;
          cameraRef.current?.easeTo({
            center: [longitude, latitude],
            zoom: mapRegionToZoom(region),
            duration: 250,
          });
          void updateAddressFromMap(latitude, longitude);
        }}
        style={StyleSheet.absoluteFill}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: [region.longitude, region.latitude],
            zoom: mapRegionToZoom(region),
          }}
        />
      </Map>

      <View style={[styles.mapTopBar, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton
          name="close"
          accessibilityLabel="Close location picker"
          onPress={() => navigation.goBack()}
          size={40}
        />
        <View style={styles.mapTopTitle}>
          <Text style={styles.mapTopTitleText}>Set your location</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.centerPinLayer} pointerEvents="none">
        <MapCenterPin label={address ? address.split(',')[0] : undefined} />
      </View>

      <View style={[styles.mapControls, { bottom: 300 + insets.bottom }]}>
        <IconButton
          name="pin"
          accessibilityLabel="Use my current location"
          onPress={() => void locateMe()}
          size={44}
        />
      </View>

      <BottomSheet peek={300} expandedHeight={420}>
        <View style={{ gap: spacing.md }}>
          <Text style={styles.sheetTitle}>Confirm your address</Text>
          <Text style={styles.sheetSub}>
            Move the map to place the pin exactly where the professional should meet you.
          </Text>
          <TextField
            label="Address"
            value={address}
            onChangeText={setAddress}
            placeholder="Street, area, city"
            multiline
          />
          {user ? (
            <TextField
              label="Save this place as"
              value={label}
              onChangeText={setLabel}
              placeholder="Home, Work, etc."
            />
          ) : null}
          {error ? <InlineNotice kind="error" message={error} /> : null}
          {message ? <InlineNotice kind="success" message={message} /> : null}
          <Button
            title={loadingLocation ? 'Finding you…' : user ? 'Save location' : 'Use this location'}
            loading={saving || loadingLocation}
            onPress={() => void save()}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

/* ================================================================== *
 * Matching — Bolt "finding your driver" radar
 * ================================================================== */
export function MatchingScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Matching'>>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const noProviderAvailable = booking?.status === 'no_provider_available';
  const waitingForOffer = booking?.matching?.stage === 'awaiting_provider';
  // Cancellation is only offered while the request is still being matched, or
  // when no provider was available. Once a professional is matched the rider
  // must go through the booking detail screen instead.
  const canCancel =
    noProviderAvailable || (booking ? cancellableStatuses.includes(booking.status) : false);

  const refresh = useCallback(async () => {
    try {
      const response = await api.booking(route.params.bookingId);
      setBooking(response.data);
      setError('');
      if (
        response.data.provider &&
        ['matched', 'accepted', 'in_progress', 'completed'].includes(response.data.status)
      ) {
        navigation.replace('Booking', { bookingId: response.data.id });
      }
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [navigation, route.params.bookingId]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 3000);
    return () => clearInterval(timer);
  }, [refresh]);

  const retry = async () => {
    setActionLoading(true);
    setError('');
    try {
      const response = await api.retryMatching(route.params.bookingId);
      setBooking(response.data);
      if (response.data.status === 'matched') {
        navigation.replace('Booking', { bookingId: response.data.id });
      }
    } catch (retryError) {
      const message = serializeApiError(retryError);
      await refresh();
      setError(message);
    } finally {
      setActionLoading(false);
    }
  };

  const cancel = async () => {
    if (!canCancel) return;
    setActionLoading(true);
    setError('');
    try {
      await api.cancelBooking(route.params.bookingId, 'Customer cancelled');
      navigation.replace('Booking', { bookingId: route.params.bookingId });
    } catch (cancelError) {
      const message = serializeApiError(cancelError);
      await refresh();
      setError(message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <View style={styles.matchRoot}>
      <View style={styles.matchCanvas}>
        <RadarPulse size={260} />
        <Text style={styles.matchHeadline}>
          {noProviderAvailable ? 'No one available right now' : 'Finding your Neybor'}
        </Text>
        <Text style={styles.matchSub}>
          {noProviderAvailable
            ? 'No eligible professional could take this request. Try again or cancel.'
            : waitingForOffer
              ? 'A professional is reviewing your request.'
              : 'Contacting verified professionals near you.'}
        </Text>
      </View>

      <BottomSheet peek={280} expandedHeight={460}>
        <View style={{ gap: spacing.md }}>
          {booking ? (
            <>
              <Row justify="space-between">
                <View style={{ flex: 1, gap: 2 }}>
                  <Label>REQUEST #{booking.id}</Label>
                  <Text style={styles.sheetTitle}>{booking.service.name}</Text>
                </View>
                <Pill
                  label={noProviderAvailable ? 'No match' : 'Searching'}
                  tone={noProviderAvailable ? 'warning' : 'brand'}
                />
              </Row>

              <View style={styles.routeBlock}>
                <AddressRow label="PICKUP" value={booking.requested_address} />
                <Divider inset={26} />
                <AddressRow
                  label="WHEN"
                  value={
                    booking.scheduled_at
                      ? new Date(booking.scheduled_at).toLocaleString()
                      : 'As soon as possible'
                  }
                  tone="end"
                />
              </View>

              <Row gap={spacing.sm}>
                <View style={styles.statChip}>
                  <Text style={styles.statValue}>{booking.matching?.attempt ?? 1}</Text>
                  <Text style={styles.statLabel}>attempt</Text>
                </View>
                <View style={styles.statChip}>
                  <Text style={styles.statValue}>{booking.matching?.offers_sent ?? 0}</Text>
                  <Text style={styles.statLabel}>contacted</Text>
                </View>
                <View style={styles.statChip}>
                  <Text style={styles.statValue}>
                    {booking.service.price_type === 'quote'
                      ? '—'
                      : `₦${Number(booking.service.price_from ?? 0).toLocaleString('en-NG')}`}
                  </Text>
                  <Text style={styles.statLabel}>estimate</Text>
                </View>
              </Row>
            </>
          ) : (
            <Text style={styles.stateText}>
              {loading ? 'Loading your request…' : 'Preparing your request…'}
            </Text>
          )}

          {error ? <InlineNotice kind="error" message={error} /> : null}

          {noProviderAvailable ? (
            <Button title="Try matching again" loading={actionLoading} onPress={() => void retry()} />
          ) : (
            <Button
              title="View booking details"
              variant="secondary"
              onPress={() => navigation.replace('Booking', { bookingId: route.params.bookingId })}
            />
          )}
          {canCancel ? (
            <Button
              title="Cancel request"
              variant="text"
              loading={actionLoading}
              onPress={() => void cancel()}
            />
          ) : null}
        </View>
      </BottomSheet>
    </View>
  );
}

/* ================================================================== *
 * Booking detail — Bolt in-trip state
 * ================================================================== */
export function BookingDetailScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Booking'>>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      setError('');
      try {
        const response = await api.booking(route.params.bookingId);
        setBooking(response.data);
      } catch (loadError) {
        setError(serializeApiError(loadError));
      } finally {
        setLoading(false);
      }
    },
    [route.params.bookingId],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
      const interval = setInterval(() => void load(true), 10_000);
      return () => clearInterval(interval);
    }, [load]),
  );

  const runAction = async (action: () => Promise<unknown>) => {
    setActionLoading(true);
    setError('');
    try {
      await action();
      await load();
    } catch (actionError) {
      setError(serializeApiError(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  const cancel = () => {
    Alert.alert(
      'Cancel this request?',
      'The professional will be notified that you no longer need this service.',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel request',
          style: 'destructive',
          onPress: () =>
            void runAction(() =>
              api.cancelBooking(route.params.bookingId, 'Customer cancelled'),
            ),
        },
      ],
    );
  };

  const retryMatching = async () => {
    setActionLoading(true);
    setError('');
    try {
      await api.retryMatching(route.params.bookingId);
      navigation.replace('Matching', { bookingId: route.params.bookingId });
    } catch (retryError) {
      setError(serializeApiError(retryError));
      await load();
    } finally {
      setActionLoading(false);
    }
  };

  const startCheckout = async (gateway: 'paystack' | 'flutterwave') => {
    setActionLoading(true);
    setError('');
    try {
      const response = await api.checkoutBooking(route.params.bookingId, gateway);
      setBooking((current) =>
        current
          ? {
              ...current,
              payment_id: response.data.id,
              payment_status: response.data.status,
              payment_gateway: gateway,
            }
          : current,
      );
      await Linking.openURL(response.data.checkout_url);
    } catch (checkoutError) {
      setError(serializeApiError(checkoutError));
      await load();
    } finally {
      setActionLoading(false);
    }
  };

  const verifyPayment = async () => {
    const paymentId = booking?.payment_id;
    if (!paymentId) return;
    await runAction(() => api.verifyPayment(paymentId));
  };

  if (loading) {
    return (
      <Screen>
        <Text style={styles.stateText}>Loading booking…</Text>
      </Screen>
    );
  }
  if (error && !booking) {
    return (
      <Screen>
        <InlineNotice kind="error" message={error} />
        <Button title="Try again" onPress={() => void load()} />
      </Screen>
    );
  }
  if (!booking) {
    return (
      <Screen>
        <EmptyState title="Booking not found" body="It may have been removed." />
      </Screen>
    );
  }

  const providerName = booking.provider?.business_name ?? booking.provider?.name;
  const canCancel = booking.can_cancel ?? activeStatuses.includes(booking.status);
  const canReview = booking.can_review ?? booking.status === 'completed';
  const inTrip = ['en_route', 'arrived', 'in_progress'].includes(booking.status);

  return (
    <Screen>
      {/* Status hero — Bolt's trip status banner */}
      <View style={styles.statusHero}>
        <Row justify="space-between">
          <Label style={{ color: palette.brandInk }}>BOOKING #{booking.id}</Label>
          <Pill label={statusNames[booking.status]} tone={statusTone(booking.status)} />
        </Row>
        <Text style={styles.statusHeadline}>{statusNames[booking.status]}</Text>
        <Text style={styles.statusSub}>
          {inTrip
            ? 'Your professional is on the job. Keep this screen open for live updates.'
            : booking.status === 'completed'
              ? 'This service is complete. Thanks for using Neybor.'
              : 'We will keep this page updated as your booking progresses.'}
        </Text>
      </View>

      {/* Professional card */}
      {booking.provider ? (
        <Card onPress={() => navigation.navigate('Provider', { providerId: booking.provider!.id })}>
          <Row gap={spacing.md}>
            <Avatar
              name={providerName ?? 'Professional'}
              uri={booking.provider.avatar_url}
              size={52}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.cardTitle}>{providerName}</Text>
              <Rating value={booking.provider.rating} count={booking.provider.review_count} />
            </View>
            <Icon name="chevronRight" size={18} color={palette.faint} />
          </Row>
          {inTrip ? (
            <Row gap={spacing.sm} style={{ marginTop: spacing.md }}>
              <Button
                title="Call"
                variant="secondary"
                size="md"
                icon="phone"
                style={{ flex: 1 }}
                onPress={() => {
                  const phone = booking.provider?.phone;
                  if (phone) void Linking.openURL(`tel:${phone}`);
                }}
              />
              <Button
                title="Message"
                variant="secondary"
                size="md"
                style={{ flex: 1 }}
                onPress={() => navigation.navigate('Support')}
              />
            </Row>
          ) : null}
        </Card>
      ) : (
        <Card>
          <Text style={styles.cardTitle}>We are looking for an available pro</Text>
          <Text style={styles.cardSub}>We will let you know when someone responds.</Text>
        </Card>
      )}

      {/* Route block */}
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <AddressRow label="PICKUP" value={booking.requested_address} />
        <Divider inset={26} />
        <AddressRow
          label="WHEN"
          value={
            booking.scheduled_at
              ? new Date(booking.scheduled_at).toLocaleString()
              : 'As soon as possible'
          }
          tone="end"
        />
      </Card>

      {booking.notes ? (
        <Card>
          <Label>YOUR NOTE</Label>
          <Text style={[styles.cardSub, { marginTop: 4 }]}>{booking.notes}</Text>
        </Card>
      ) : null}

      {/* Progress timeline */}
      <View style={{ gap: spacing.md }}>
        <SectionTitle title="Service progress" />
        {(booking.events ?? [{ status: booking.status, created_at: booking.created_at }]).map(
          (event, index) => (
            <View key={`${event.status}-${event.created_at}`} style={styles.timelineItem}>
              <View style={styles.timelineRail}>
                <View style={[styles.timelineDot, index === 0 && styles.timelineDotActive]} />
                {index < (booking.events?.length ?? 1) - 1 ? (
                  <View style={styles.timelineLine} />
                ) : null}
              </View>
              <View style={styles.timelineCopy}>
                <Text style={styles.timelineTitle}>{statusNames[event.status]}</Text>
                <Text style={styles.timelineDate}>
                  {new Date(event.created_at).toLocaleString()}
                </Text>
                {event.note ? <Text style={styles.cardSub}>{event.note}</Text> : null}
              </View>
            </View>
          ),
        )}
      </View>

      {error ? <InlineNotice kind="error" message={error} /> : null}

      {/* Payment */}
      {booking.status === 'completed' && booking.quote_amount != null ? (
        <Card>
          <Row justify="space-between">
            <Text style={styles.cardTitle}>Payment</Text>
            {booking.payment_status === 'paid' ? <Pill label="Paid" tone="brand" /> : null}
          </Row>
          <Text style={styles.fareTotal}>₦{booking.quote_amount.toLocaleString()}</Text>
          {booking.payment_status === 'paid' ? null : booking.payment_id ? (
            <>
              {booking.payment_gateway ? (
                <Button
                  title={`Continue with ${booking.payment_gateway === 'paystack' ? 'Paystack' : 'Flutterwave'}`}
                  loading={actionLoading}
                  onPress={() => void startCheckout(booking.payment_gateway!)}
                />
              ) : null}
              <Button
                title="I've completed checkout — verify payment"
                variant="secondary"
                loading={actionLoading}
                onPress={() => void verifyPayment()}
              />
            </>
          ) : booking.payments_available ? (
            <>
              <Button
                title="Pay with Paystack"
                loading={actionLoading}
                onPress={() => void startCheckout('paystack')}
              />
              <Button
                title="Pay with Flutterwave"
                variant="secondary"
                loading={actionLoading}
                onPress={() => void startCheckout('flutterwave')}
              />
            </>
          ) : (
            <Text style={styles.cardSub}>Online payments are not currently enabled.</Text>
          )}
        </Card>
      ) : null}

      {booking.status === 'no_provider_available' ? (
        <Button
          title="Try matching again"
          loading={actionLoading}
          onPress={() => void retryMatching()}
        />
      ) : null}
      {booking.status === 'in_progress' ? (
        <Text style={styles.cardSub}>
          Your professional will mark the service complete when the work is finished.
        </Text>
      ) : null}
      {canReview ? (
        <Button
          title="Rate your experience"
          onPress={() =>
            navigation.navigate('Review', {
              bookingId: booking.id,
              providerName: providerName ?? 'your professional',
            })
          }
        />
      ) : null}
      {booking.status === 'completed' && !canReview ? (
        <Button
          title="Find another service"
          variant="secondary"
          onPress={() => navigation.navigate('MainTabs', { screen: 'Discover' })}
        />
      ) : null}
      {canCancel ? (
        <Button
          title="Cancel request"
          variant="text"
          loading={actionLoading}
          onPress={cancel}
        />
      ) : null}
    </Screen>
  );
}

/* ================================================================== *
 * Review
 * ================================================================== */
export function ReviewScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Review'>>();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      await api.reviewBooking(route.params.bookingId, rating, comment.trim());
      navigation.replace('Booking', { bookingId: route.params.bookingId });
    } catch (reviewError) {
      setError(serializeApiError(reviewError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Heading subtitle={`How was your experience with ${route.params.providerName}?`}>
        Leave a review
      </Heading>
      <View style={styles.ratingPicker}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${value} star${value === 1 ? '' : 's'}`}
            accessibilityState={{ selected: rating === value }}
            key={value}
            onPress={() => setRating(value)}
            style={styles.starButton}
          >
            <Text style={[styles.star, value <= rating && styles.starSelected]}>★</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.ratingPrompt}>
        {
          ['', 'We will help make it right.', 'It could be better.', 'Good service.', 'Great experience!', 'Excellent!'][
            rating
          ]
        }
      </Text>
      <TextField
        label="Share a few details (optional)"
        value={comment}
        onChangeText={setComment}
        placeholder="What should others know?"
        multiline
        maxLength={1000}
        textAlignVertical="top"
        style={styles.notes}
      />
      {error ? <InlineNotice kind="error" message={error} /> : null}
      <Button title="Submit review" loading={loading} onPress={() => void submit()} />
    </Screen>
  );
}

/* ================================================================== *
 * Shared pieces
 * ================================================================== */
function BookingCard({ booking, onPress }: { booking: Booking; onPress: () => void }) {
  const providerName = booking.provider?.business_name ?? booking.provider?.name;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.bookingCard, pressed && { opacity: 0.85 }]}
    >
      <Row justify="space-between" align="flex-start">
        <View style={{ flex: 1, gap: 3 }}>
          <Label>BOOKING #{booking.id}</Label>
          <Text style={styles.bookingService}>{booking.service.name}</Text>
        </View>
        <Pill label={statusNames[booking.status]} tone={statusTone(booking.status)} />
      </Row>
      <Divider />
      <Row gap={spacing.md}>
        {providerName ? (
          <Avatar name={providerName} uri={booking.provider?.avatar_url} size={34} />
        ) : (
          <View style={styles.pendingAvatar}>
            <Icon name="search" size={15} color={palette.muted} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.cardSub}>{providerName ?? 'Finding a professional'}</Text>
          <Text numberOfLines={1} style={styles.cardSub}>
            {booking.requested_address}
          </Text>
        </View>
        <Icon name="chevronRight" size={18} color={palette.faint} />
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stateText: {
    ...type.small,
    color: palette.muted,
    textAlign: 'center',
    paddingVertical: spacing.xxl,
  },
  legal: { ...type.caption, color: palette.muted, textAlign: 'center' },
  notes: { minHeight: 100, paddingTop: spacing.md },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },

  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: palette.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: palette.ink,
    padding: spacing.md + 2,
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: palette.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: { ...type.bodyStrong, color: palette.ink },
  optionMeta: { ...type.small, color: palette.muted },
  optionPrice: { ...type.subheading, color: palette.ink },
  optionPriceNote: { ...type.caption, color: palette.muted },

  bookingCard: {
    backgroundColor: palette.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.line,
    padding: spacing.lg,
    gap: spacing.md,
  },
  bookingService: { ...type.bodyStrong, color: palette.ink },
  pendingAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { ...type.bodyStrong, color: palette.ink },
  cardSub: { ...type.small, color: palette.muted },

  mapRoot: { flex: 1, backgroundColor: palette.canvas },
  mapTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  mapTopTitle: {
    flex: 1,
    backgroundColor: palette.white,
    borderRadius: radius.pill,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.control,
  },
  mapTopTitleText: { ...type.smallStrong, color: palette.ink },
  centerPinLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 120,
  },
  mapControls: { position: 'absolute', right: spacing.lg },
  sheetTitle: { ...type.heading, color: palette.ink },
  sheetSub: { ...type.small, color: palette.muted },

  matchRoot: { flex: 1, backgroundColor: palette.ink },
  matchCanvas: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
    paddingBottom: 200,
  },
  matchHeadline: { ...type.title, color: palette.white, textAlign: 'center' },
  matchSub: { ...type.small, color: 'rgba(255,255,255,0.7)', textAlign: 'center' },

  routeBlock: {
    backgroundColor: palette.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  statChip: {
    flex: 1,
    backgroundColor: palette.surfaceAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  statValue: { ...type.subheading, color: palette.ink },
  statLabel: { ...type.caption, color: palette.muted },

  statusHero: {
    backgroundColor: palette.brandSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  statusHeadline: { ...type.title, color: palette.ink },
  statusSub: { ...type.small, color: palette.inkSoft },
  fareTotal: { ...type.display, color: palette.ink, marginVertical: spacing.xs },

  timelineItem: { minHeight: 53, flexDirection: 'row', gap: spacing.md },
  timelineRail: { width: 14, alignItems: 'center' },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: palette.lineStrong,
    marginTop: 3,
  },
  timelineDotActive: { backgroundColor: palette.brand },
  timelineLine: { flex: 1, width: 1, backgroundColor: palette.line, marginTop: 4 },
  timelineCopy: { flex: 1, gap: 3, paddingBottom: spacing.md },
  timelineTitle: { ...type.smallStrong, color: palette.ink },
  timelineDate: { ...type.caption, color: palette.muted },

  ratingPicker: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  starButton: { padding: spacing.xs },
  star: { color: palette.lineStrong, fontSize: 38 },
  starSelected: { color: palette.ink },
  ratingPrompt: {
    textAlign: 'center',
    ...type.bodyStrong,
    color: palette.ink,
  },
});
