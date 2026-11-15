import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Linking,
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
import * as Location from 'expo-location';
import {
  Camera,
  Map,
  type CameraRef,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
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
  Rating,
  Screen,
  SectionTitle,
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

export function BookingHistoryScreen() {
  const navigation = useNavigation<Navigation>();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPast, setShowPast] = useState(false);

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
        showPast
          ? !activeStatuses.includes(booking.status)
          : activeStatuses.includes(booking.status),
      ),
    [bookings, showPast],
  );

  return (
    <Screen>
      <View style={styles.bookingHeader}>
        <Heading subtitle="See what’s happening and pick up where you left off.">
          Your bookings
        </Heading>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reload bookings"
          onPress={() => void load()}
          style={styles.refreshButton}
        >
          <Text style={styles.refreshText}>↻</Text>
        </Pressable>
      </View>
      <View style={styles.segmentRow}>
        <Segment title="Active" selected={!showPast} onPress={() => setShowPast(false)} />
        <Segment title="Past" selected={showPast} onPress={() => setShowPast(true)} />
      </View>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {loading ? (
        <Text style={styles.stateText}>Loading your bookings…</Text>
      ) : filtered.length ? (
        <View style={styles.bookingList}>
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
          icon={showPast ? '✓' : '⌖'}
          title={showPast ? 'No past bookings' : 'Nothing booked yet'}
          body={
            showPast
              ? 'Completed and cancelled services will appear here.'
              : 'When you request a service, you can follow it here.'
          }
          action={
            <Button
              title="Find a professional"
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'Discover' })
              }
            />
          }
        />
      ) : (
        <Button title="Try again" onPress={() => void load()} />
      )}
    </Screen>
  );
}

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
    return <Screen><Text style={styles.stateText}>Preparing your request…</Text></Screen>;
  }

  return (
    <Screen>
      <Heading subtitle="Share a few details. We’ll take it from here.">
        Request this service
      </Heading>
      {service ? (
        <Card>
          <Label>YOUR SERVICE</Label>
          <Text style={styles.cardTitle}>{service.name}</Text>
          <Text style={styles.cardSub}>
            {service.provider.business_name ?? service.provider.name}
          </Text>
          <Text style={styles.priceText}>
            {service.price_type === 'quote'
              ? 'Provider will share a quote'
              : `From ₦${Number(service.price_from ?? 0).toLocaleString('en-NG')}`}
          </Text>
        </Card>
      ) : null}

      <View style={styles.formSection}>
        <SectionTitle title="Where should they meet you?" />
        {savedLocations.map((saved) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: location?.id === saved.id }}
            key={saved.id}
            onPress={() => setLocation(saved)}
            style={[
              styles.locationOption,
              location?.id === saved.id && styles.locationOptionSelected,
            ]}
          >
            <Text style={styles.locationOptionIcon}>⌖</Text>
            <View style={styles.locationOptionCopy}>
              <Text style={styles.locationOptionLabel}>{saved.label}</Text>
              <Text style={styles.locationOptionAddress}>{saved.address}</Text>
            </View>
            <Text style={styles.radio}>
              {location?.id === saved.id ? '●' : '○'}
            </Text>
          </Pressable>
        ))}
        {location && !savedLocations.some((item) => item.id === location.id) ? (
          <Card>
            <Text style={styles.locationOptionLabel}>{location.label}</Text>
            <Text style={styles.locationOptionAddress}>{location.address}</Text>
          </Card>
        ) : null}
        <Button
          title={location ? 'Change location' : 'Choose a location'}
          variant="secondary"
          onPress={() => navigation.navigate('LocationPicker', { returnToRequest: true })}
        />
      </View>

      <View style={styles.formSection}>
        <SectionTitle title="When do you need help?" />
        <Segment
          title="As soon as possible"
          selected={schedule === 'asap'}
          onPress={() => setSchedule('asap')}
        />
        <Segment
          title="Tomorrow · 9:00 AM"
          selected={schedule === 'tomorrow'}
          onPress={() => setSchedule('tomorrow')}
        />
      </View>

      <TextField
        label="Anything else the professional should know? (optional)"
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
        title="Find a professional"
        loading={submitting}
        onPress={() => void submit()}
      />
      <Text style={styles.legal}>No payment is taken when you send a request.</Text>
    </Screen>
  );
}

export function LocationPickerScreen() {
  const navigation = useNavigation<Navigation>();
  const { user, location, setLocation: setGlobalLocation } = useApp();
  const [region, setRegion] = useState<MapRegion>(() =>
    location
      ? {
          ...BENIN,
          latitude: location.latitude,
          longitude: location.longitude,
        }
      : BENIN,
  );
  const [address, setAddress] = useState(
    location?.address ?? 'Benin City, Edo State',
  );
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
      const [place] = await Location.reverseGeocodeAsync({
        latitude: next.latitude,
        longitude: next.longitude,
      });
      if (place) {
        setAddress(
          [place.street, place.district, place.city, place.region]
            .filter(Boolean)
            .join(', '),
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
    try {
      const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (place) {
        setAddress(
          [place.street, place.district, place.city, place.region]
            .filter(Boolean)
            .join(', '),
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
    <Screen style={styles.locationScreen}>
      <Heading subtitle="Choose where you’d like your service.">
        Set your location
      </Heading>
      <View style={styles.locationMapWrap}>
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
          style={styles.locationMap}
        >
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: [region.longitude, region.latitude],
              zoom: mapRegionToZoom(region),
            }}
          />
        </Map>
        <View pointerEvents="none" style={styles.locationMapPinContainer}>
          <View style={styles.locationMapPin} />
        </View>
        <View style={styles.mapHint}>
          <Text style={styles.mapHintText}>Move the pin to your service address</Text>
        </View>
      </View>
      <Button
        title={loadingLocation ? 'Finding you…' : 'Use my current location'}
        variant="secondary"
        loading={loadingLocation}
        onPress={() => void locateMe()}
      />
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
        title={user ? 'Save location' : 'Use this location'}
        loading={saving}
        onPress={() => void save()}
      />
    </Screen>
  );
}

export function MatchingScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Matching'>>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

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

  const noProviderAvailable = booking?.status === 'no_provider_available';
  const waitingForOffer = booking?.matching?.stage === 'awaiting_provider';

  return (
    <Screen style={styles.matchingScreen}>
      <View style={styles.matchingIcon}>
        <Text style={styles.matchingGlyph}>{noProviderAvailable ? '!' : '⌖'}</Text>
      </View>
      <Label>{noProviderAvailable ? 'MATCHING UPDATE' : 'REQUEST SENT'}</Label>
      <Heading
        subtitle={
          noProviderAvailable
            ? 'No eligible, available professionals could take this request right now.'
            : 'We’re contacting available professionals who offer this service and cover your location.'
        }
      >
        {noProviderAvailable ? 'No providers available' : 'Finding your Neybor'}
      </Heading>
      {booking ? (
        <Card>
          <Label>REQUEST DETAILS</Label>
          <Text style={styles.cardTitle}>{booking.service.name}</Text>
          <Text style={styles.cardSub}>
            {booking.service.price_type === 'quote'
              ? 'Pricing: request a quote'
              : `Pricing: from ₦${Number(booking.service.price_from ?? 0).toLocaleString('en-NG')}`}
          </Text>
          <Text style={styles.cardSub}>Service location: {booking.requested_address}</Text>
          <Text style={styles.cardSub}>
            {booking.scheduled_at
              ? `Requested for ${new Date(booking.scheduled_at).toLocaleString()}`
              : 'Requested as soon as possible'}
          </Text>
          {booking.notes ? (
            <Text style={styles.cardSub}>Your note: {booking.notes}</Text>
          ) : null}
          <Text style={styles.cardSub}>
            Matching attempt {booking.matching?.attempt ?? 1}
            {booking.matching?.offers_sent
              ? ` · ${booking.matching.offers_sent} professional${booking.matching.offers_sent === 1 ? '' : 's'} contacted`
              : ''}
          </Text>
        </Card>
      ) : null}
      {!noProviderAvailable ? (
        <View accessibilityLiveRegion="polite" style={styles.matchProgress}>
          <MatchingStep
            complete={waitingForOffer}
            active={booking?.matching?.stage === 'searching'}
            title="Checking service and location"
            detail="Finding verified professionals who offer this service and cover your area."
          />
          <MatchingStep
            complete={Boolean(booking?.provider)}
            active={waitingForOffer}
            title="Contacting available professionals"
            detail={
              waitingForOffer
                ? `A professional has ${booking?.matching?.offer_expires_at ? `until ${new Date(booking.matching.offer_expires_at).toLocaleTimeString()}` : 'a short time'} to respond.`
                : 'We’ll contact eligible professionals one at a time.'
            }
          />
          <MatchingStep
            complete={booking?.status === 'matched' && Boolean(booking.provider)}
            active={false}
            title="Confirming your Neybor"
            detail="Your match is confirmed only after a professional accepts."
          />
        </View>
      ) : null}
      {error ? <InlineNotice kind="error" message={error} /> : null}
      <Text style={styles.stateText}>
        {loading
          ? 'Loading your request…'
          : noProviderAvailable
            ? 'Your request is saved. You can try matching again or cancel it.'
            : waitingForOffer
              ? 'Waiting for the professional to respond. If they decline or time out, we’ll contact the next eligible person.'
              : 'Your request is being matched using service, availability and coverage.'}
      </Text>
      {noProviderAvailable ? (
        <Button
          title="Try matching again"
          loading={actionLoading}
          onPress={() => void retry()}
        />
      ) : (
        <Button
          title="View booking details"
          variant="secondary"
          onPress={() => navigation.replace('Booking', { bookingId: route.params.bookingId })}
        />
      )}
      {!noProviderAvailable && ['matching', 'pending_matching', 'offered'].includes(booking?.status ?? '') ? (
        <Button
          title="Cancel request"
          variant="danger"
          loading={actionLoading}
          onPress={() => void cancel()}
        />
      ) : null}
      {noProviderAvailable ? (
        <Button
          title="Cancel request"
          variant="danger"
          loading={actionLoading}
          onPress={() => void cancel()}
        />
      ) : null}
      <Button
        title="Go to home"
        variant="text"
        onPress={() => navigation.navigate('MainTabs', { screen: 'Discover' })}
      />
    </Screen>
  );
}

function MatchingStep({
  complete,
  active,
  title,
  detail,
}: {
  complete: boolean;
  active: boolean;
  title: string;
  detail: string;
}) {
  return (
    <View style={styles.matchStep}>
      <View
        accessibilityLabel={complete ? 'Complete' : active ? 'In progress' : 'Waiting'}
        style={[
          styles.matchStepDot,
          complete && styles.matchStepDotComplete,
          active && styles.matchStepDotActive,
        ]}
      >
        <Text style={styles.matchStepDotText}>
          {complete ? '✓' : active ? '•' : ''}
        </Text>
      </View>
      <View style={styles.matchStepCopy}>
        <Text style={styles.matchStepTitle}>{title}</Text>
        <Text style={styles.matchStepDetail}>{detail}</Text>
      </View>
    </View>
  );
}

export function BookingDetailScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Booking'>>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
    }
    setError('');
    try {
      const response = await api.booking(route.params.bookingId);
      setBooking(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [route.params.bookingId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const interval = setInterval(() => void load(true), 10_000);
      return () => clearInterval(interval);
    }, [load]),
  );

  const cancel = () => {
    Alert.alert(
      'Cancel this request?',
      'The professional will be notified that you no longer need this service.',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel request',
          style: 'destructive',
          onPress: () => void runAction(async () => api.cancelBooking(route.params.bookingId, 'Customer cancelled')),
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

  const startCheckout = async (gateway: 'paystack' | 'flutterwave') => {
    setActionLoading(true);
    setError('');
    try {
      const response = await api.checkoutBooking(route.params.bookingId, gateway);
      setBooking((current) => current ? {
        ...current,
        payment_id: response.data.id,
        payment_status: response.data.status,
        payment_gateway: gateway,
      } : current);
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
    return <Screen><Text style={styles.stateText}>Loading booking…</Text></Screen>;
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
    return <Screen><EmptyState title="Booking not found" body="It may have been removed." /></Screen>;
  }

  const providerName = booking.provider?.business_name ?? booking.provider?.name;
  const canCancel = booking.can_cancel ?? activeStatuses.includes(booking.status);
  const canReview = booking.can_review ?? booking.status === 'completed';

  return (
    <Screen>
      <View style={styles.bookingTitleRow}>
        <View style={styles.bookingTitleCopy}>
          <Label>BOOKING #{booking.id}</Label>
          <Heading>{booking.service.name}</Heading>
        </View>
        <Pill
          label={statusNames[booking.status]}
          tone={
            booking.status === 'cancelled'
              ? 'red'
              : booking.status === 'completed'
                ? 'green'
                : 'amber'
          }
        />
      </View>

      {booking.provider ? (
        <Card>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate('Provider', { providerId: booking.provider!.id })
            }
            style={styles.providerCard}
          >
            <Avatar
              name={providerName ?? 'Professional'}
              uri={booking.provider.avatar_url}
              size={50}
            />
            <View style={styles.providerInfo}>
              <Text style={styles.cardTitle}>{providerName}</Text>
              <Rating
                value={booking.provider.rating}
                count={booking.provider.review_count}
              />
            </View>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </Card>
      ) : (
        <Card>
          <Text style={styles.cardTitle}>We’re looking for an available pro</Text>
          <Text style={styles.cardSub}>We’ll let you know when someone responds.</Text>
        </Card>
      )}

      <Card>
        <Text style={styles.cardTitle}>Service location</Text>
        <Text style={styles.cardSub}>{booking.requested_address}</Text>
        {booking.scheduled_at ? (
          <Text style={styles.cardSub}>
            {new Date(booking.scheduled_at).toLocaleString()}
          </Text>
        ) : (
          <Text style={styles.cardSub}>As soon as possible</Text>
        )}
      </Card>

      <View style={styles.formSection}>
        <SectionTitle title="Service progress" />
        {(booking.events ?? [{ status: booking.status, created_at: booking.created_at }]).map(
          (event, index) => (
            <View key={`${event.status}-${event.created_at}`} style={styles.timelineItem}>
              <View style={styles.timelineRail}>
                <View
                  style={[
                    styles.timelineDot,
                    index === 0 && styles.timelineDotActive,
                  ]}
                />
                {index < (booking.events?.length ?? 1) - 1 ? (
                  <View style={styles.timelineLine} />
                ) : null}
              </View>
              <View style={styles.timelineCopy}>
                <Text style={styles.timelineTitle}>{statusNames[event.status]}</Text>
                <Text style={styles.timelineDate}>
                  {new Date(event.created_at).toLocaleString()}
                </Text>
                {event.note ? (
                  <Text style={styles.cardSub}>{event.note}</Text>
                ) : null}
              </View>
            </View>
          ),
        )}
      </View>
      {booking.notes ? (
        <Card>
          <Text style={styles.cardTitle}>Your note</Text>
          <Text style={styles.cardSub}>{booking.notes}</Text>
        </Card>
      ) : null}
      {error ? <InlineNotice kind="error" message={error} /> : null}

      {booking.status === 'completed' && booking.quote_amount != null ? (
        <Card>
          <Text style={styles.cardTitle}>Payment</Text>
          <Text style={styles.cardSub}>
            Agreed total: ₦{booking.quote_amount.toLocaleString()}
          </Text>
          {booking.payment_status === 'paid' ? (
            <Pill label="Paid" tone="green" />
          ) : booking.payment_id ? (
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
        <Text style={styles.cardSub}>Your professional will mark the service complete when the work is finished.</Text>
      ) : null}
      {canCancel ? (
        <Button
          title="Cancel request"
          variant="danger"
          loading={actionLoading}
          onPress={cancel}
        />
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
    </Screen>
  );
}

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
            <Text style={[styles.star, value <= rating && styles.starSelected]}>
              ★
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.ratingPrompt}>
        {['', 'We’ll help make it right.', 'It could be better.', 'Good service.', 'Great experience!', 'Excellent!'][rating]}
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
      <Button
        title="Submit review"
        loading={loading}
        onPress={() => void submit()}
      />
    </Screen>
  );
}

function BookingCard({
  booking,
  onPress,
}: {
  booking: Booking;
  onPress: () => void;
}) {
  const providerName = booking.provider?.business_name ?? booking.provider?.name;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.bookingCard, pressed && styles.pressed]}
    >
      <View style={styles.bookingCardTop}>
        <View style={styles.bookingCardTitle}>
          <Label>BOOKING #{booking.id}</Label>
          <Text style={styles.bookingService}>{booking.service.name}</Text>
        </View>
        <Pill
          label={statusNames[booking.status]}
          tone={
            booking.status === 'cancelled'
              ? 'red'
              : booking.status === 'completed'
                ? 'green'
                : 'amber'
          }
        />
      </View>
      <Divider />
      <View style={styles.bookingCardBottom}>
        <View style={styles.bookingProvider}>
          {providerName ? (
            <Avatar
              name={providerName}
              uri={booking.provider?.avatar_url}
              size={33}
            />
          ) : null}
          <View style={styles.bookingInfo}>
            <Text style={styles.cardSub}>
              {providerName ?? 'Finding a professional'}
            </Text>
            <Text style={styles.cardSub} numberOfLines={1}>
              {booking.requested_address}
            </Text>
          </View>
        </View>
        <Text style={styles.arrow}>›</Text>
      </View>
    </Pressable>
  );
}

function Segment({
  title,
  selected,
  onPress,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.segment, selected && styles.segmentSelected]}
    >
      <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bookingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  refreshButton: { width: 42, height: 42, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  refreshText: { color: colors.green, fontSize: 24 },
  segmentRow: { flexDirection: 'row', backgroundColor: '#e9ede9', padding: 4, borderRadius: 14, gap: 4 },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  segmentSelected: { backgroundColor: colors.white },
  segmentText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  segmentTextSelected: { color: colors.greenDark },
  stateText: { color: colors.muted, fontSize: 13, textAlign: 'center', paddingVertical: 28 },
  bookingList: { gap: 12 },
  bookingCard: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 18, padding: 15, gap: 12 },
  pressed: { opacity: 0.75 },
  bookingCardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  bookingCardTitle: { flex: 1, gap: 5 },
  bookingService: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  bookingCardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bookingProvider: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 },
  bookingInfo: { flex: 1, gap: 3 },
  cardTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  cardSub: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  priceText: { color: colors.green, fontWeight: '800', fontSize: 13 },
  formSection: { gap: 10 },
  locationOption: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  locationOptionSelected: { borderColor: colors.green, backgroundColor: '#f1f7f2' },
  locationOptionIcon: { color: colors.green, fontSize: 22 },
  locationOptionCopy: { flex: 1, gap: 3 },
  locationOptionLabel: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  locationOptionAddress: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  radio: { color: colors.green, fontSize: 17 },
  notes: { minHeight: 100, paddingTop: 13 },
  legal: { color: colors.muted, fontSize: 11, textAlign: 'center' },
  locationScreen: { gap: 14 },
  locationMapWrap: { height: 300, overflow: 'hidden', borderRadius: 20, borderWidth: 1, borderColor: colors.line, position: 'relative' },
  locationMap: { ...StyleSheet.absoluteFill },
  locationMapPinContainer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  locationMapPin: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: colors.white, backgroundColor: colors.green, elevation: 4 },
  mapHint: { position: 'absolute', top: 10, left: 10, right: 10, alignItems: 'center' },
  mapHintText: { color: colors.ink, fontSize: 12, fontWeight: '700', backgroundColor: '#ffffffee', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8 },
  matchingScreen: { gap: 12, paddingTop: 25 },
  matchingIcon: { width: 74, height: 74, borderRadius: 40, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 4 },
  matchingGlyph: { color: colors.green, fontSize: 36, fontWeight: '800' },
  matchProgress: { gap: 14, paddingVertical: 6 },
  matchStep: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  matchStepDot: { width: 24, height: 24, borderRadius: 13, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  matchStepDotComplete: { backgroundColor: colors.green, borderColor: colors.green },
  matchStepDotActive: { borderColor: colors.green, backgroundColor: colors.mint },
  matchStepDotText: { color: colors.white, fontSize: 13, fontWeight: '900' },
  matchStepCopy: { flex: 1, gap: 3 },
  matchStepTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  matchStepDetail: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  bookingTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  bookingTitleCopy: { flex: 1, gap: 6 },
  providerCard: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  providerInfo: { flex: 1, gap: 4 },
  arrow: { color: colors.muted, fontSize: 24 },
  timelineItem: { minHeight: 53, flexDirection: 'row', gap: 12 },
  timelineRail: { width: 14, alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 6, backgroundColor: '#cbd5ce', marginTop: 3 },
  timelineDotActive: { backgroundColor: colors.green },
  timelineLine: { flex: 1, width: 1, backgroundColor: colors.line, marginTop: 4 },
  timelineCopy: { flex: 1, gap: 4, paddingBottom: 12 },
  timelineTitle: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  timelineDate: { color: colors.muted, fontSize: 11 },
  ratingPicker: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 10 },
  starButton: { padding: 4 },
  star: { color: '#cdd5cf', fontSize: 38 },
  starSelected: { color: '#d5962c' },
  ratingPrompt: { textAlign: 'center', color: colors.greenDark, fontWeight: '700', fontSize: 14 },
});
