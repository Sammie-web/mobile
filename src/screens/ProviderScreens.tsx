import { Alert } from '../alerts';
import { ProviderWallet } from './ProviderWallet';
import { enableWebPush } from '../webPush';
import * as SecureStore from '../sessionStorage';
import { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Notifications from '../nativeNotifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, serializeApiError } from '../api';
import {
  Avatar,
  Button,
  Card,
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
import { palette, radius, shadow, spacing, type } from '../theme';
import type {
  AppNotification,
  Booking,
  ProviderDashboard,
  ProviderProfile,
  ProviderService,
  ServiceCategory,
  RootStackParamList,
} from '../types';

type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

const verificationLabels: Record<ProviderProfile['verification_status'], string> = {
  pending: 'Awaiting approval',
  verified: 'Approved',
  rejected: 'Changes requested',
  not_applicable: 'Not submitted',
};

export function ProviderDashboardScreen() {
  const { user } = useApp();
  const [dashboard, setDashboard] = useState<ProviderDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const refresh = useCallback(async () => {
    try {
      const response = await api.providerDashboard();
      setDashboard(response.data);
      setError('');
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      const timer = setInterval(() => void refresh(), 5000);
      return () => clearInterval(timer);
    }, [refresh]),
  );

  const toggleAvailability = async () => {
    if (!dashboard) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      let latitude = dashboard.profile.latitude;
      let longitude = dashboard.profile.longitude;
      if (!dashboard.profile.is_available && (latitude === null || longitude === null)) {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setError('Allow location access to go online and receive nearby requests.');
          return;
        }
        const position = await Location.getCurrentPositionAsync({});
        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
      }
      await api.setProviderAvailability({
        is_available: !dashboard.profile.is_available,
        ...(latitude === null || longitude === null ? {} : { latitude, longitude }),
        coverage_radius_km: dashboard.profile.coverage_radius_km,
      });
      setMessage(dashboard.profile.is_available ? 'You are now offline.' : 'You are online and ready for nearby requests.');
      await refresh();
    } catch (availabilityError) {
      setError(serializeApiError(availabilityError));
    } finally {
      setBusy(false);
    }
  };

  const decideOffer = async (offerId: number, decision: 'accept' | 'reject') => {
    setBusy(true);
    setError('');
    try {
      await api.providerOffersRespond(offerId, decision);
      setMessage(decision === 'accept' ? 'Request accepted. Check your active bookings.' : 'Request declined.');
      await refresh();
    } catch (offerError) {
      setError(serializeApiError(offerError));
    } finally {
      setBusy(false);
    }
  };

  const sendVerification = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await api.sendVerificationEmail();
      setMessage(response.message);
    } catch (verificationError) {
      setError(serializeApiError(verificationError));
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    setError('');
    setMessage('');
    if (!/^\d{4}$/.test(otpCode.trim())) {
      setError('Enter the 4-digit verification code from your email.');
      return;
    }
    setBusy(true);
    try {
      const response = await api.verifyEmail(otpCode.trim());
      setMessage(response.message);
      setOtpCode('');
      await refresh();
    } catch (verificationError) {
      setError(serializeApiError(verificationError));
    } finally {
      setBusy(false);
    }
  };

  if (!dashboard && loading) {
    return <Screen><Label>PROVIDER HOME</Label><Heading>Loading your dashboard\u2026</Heading></Screen>;
  }
  if (!dashboard) {
    return (
      <Screen>
        <Heading>Provider dashboard</Heading>
        <InlineNotice kind="error" message={error || 'Your dashboard could not be loaded.'} />
        <Button title="Try again" onPress={() => { setLoading(true); void refresh(); }} />
      </Screen>
    );
  }

  const { profile, stats } = dashboard;
  return (
    <Screen>
      <Label>NEYBOR FOR PROFESSIONALS</Label>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.businessName}>{profile.business_name || user?.name || 'Your business'}</Text>
          <Text style={styles.muted}>{user?.email}</Text>
        </View>
        <Avatar name={profile.business_name || profile.name} uri={profile.avatar_url} size={52} />
      </View>

      {/* Bolt driver "you're online" hero \u2014 dark, full-bleed status block */}
      <View style={styles.hero}>
        <View style={styles.statusRow}>
          <View style={styles.statusCopy}>
            <Text style={styles.heroTitle}>{profile.is_available ? 'You are online' : 'You are offline'}</Text>
            <Text style={styles.heroSub}>
              {profile.is_available ? 'Eligible nearby requests can reach you.' : 'Go online when you are ready for work.'}
            </Text>
          </View>
          <Pill label={profile.is_available ? 'Online' : 'Offline'} tone={profile.is_available ? 'green' : 'neutral'} />
        </View>
        <Button
          title={profile.is_available ? 'Go offline' : 'Go online'}
          variant={profile.is_available ? 'secondary' : 'primary'}
          loading={busy}
          disabled={profile.verification_status !== 'verified'}
          onPress={() => void toggleAvailability()}
        />
        {profile.verification_status !== 'verified' ? (
          <Text style={styles.heroNote}>Approval, verified email, identity document and an active service are required before going online.</Text>
        ) : null}
      </View>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {message ? <InlineNotice kind="success" message={message} /> : null}
      {!dashboard.email_verified ? (
        <Card>
          <SectionTitle title="Verify your contact email" />
          <Text style={styles.muted}>Verify your email address to submit your professional profile for approval.</Text>
          <Button title="Send 4-digit code" variant="secondary" loading={busy} onPress={() => void sendVerification()} />
          <TextField
            label="4-digit verification code"
            value={otpCode}
            onChangeText={(value) => setOtpCode(value.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="Enter the 4-digit code"
          />
          <Button title="Verify email" loading={busy} onPress={() => void verifyOtp()} />
        </Card>
      ) : null}
      <Card>
        <View style={styles.statusRow}>
          <View style={styles.statusCopy}>
            <SectionTitle title="Provider approval" />
            <Text style={styles.muted}>Your submitted profile is reviewed by Neybor administrators.</Text>
          </View>
          <Pill
            label={verificationLabels[profile.verification_status]}
            tone={profile.verification_status === 'verified' ? 'green' : profile.verification_status === 'rejected' ? 'red' : 'amber'}
          />
        </View>
        {profile.verification_status !== 'verified' ? (
          <Text style={styles.muted}>Complete your professional profile, services, service area and identity documents in Business.</Text>
        ) : null}
      </Card>
      <View style={styles.statGrid}>
        <Stat title="Incoming" value={stats.incoming_requests} />
        <Stat title="Active jobs" value={stats.active_bookings} />
        <Stat title="Completed" value={stats.completed_jobs} />
        <Stat title="Earnings" value={`\u20a6${stats.earnings.toLocaleString('en-NG')}`} />
      </View>
      <Card>
        <View style={styles.statusRow}>
          <SectionTitle title="Your reputation" />
          <Rating value={stats.rating_average} count={stats.review_count} />
        </View>
      </Card>
      {dashboard.reviews.length ? (
        <Card>
          <SectionTitle title="Recent reviews" />
          {dashboard.reviews.map((review) => (
            <View key={review.id} style={styles.review}>
              <View style={styles.statusRow}>
                <Text style={styles.cardTitle}>{review.customer_name}</Text>
                <Rating value={review.rating} />
              </View>
              {review.comment ? <Text style={styles.muted}>{review.comment}</Text> : null}
            </View>
          ))}
        </Card>
      ) : null}
      <SectionTitle title="New requests" />
      {dashboard.offers.length ? dashboard.offers.map((offer) => (
        <Card key={offer.id}>
          <View style={styles.statusRow}>
            <Text style={styles.cardTitle}>{offer.service.name}</Text>
            <Pill label={`${offer.distance_km.toFixed(1)} km`} tone="neutral" />
          </View>
          <Text style={styles.muted}>{offer.booking.customer_label ?? 'Neybor customer'} \u00b7 {offer.booking.location_preview}</Text>
          <Text style={styles.muted}>{offer.service.description}</Text>
          {offer.service.base_price !== null && offer.service.base_price !== undefined ? (
            <Text style={styles.muted}>
              Listed price: \u20a6{Number(offer.service.base_price).toLocaleString('en-NG')}
              {offer.service.price_unit ? ` / ${offer.service.price_unit}` : ''}
            </Text>
          ) : <Text style={styles.muted}>Pricing: to be agreed with customer</Text>}
          {offer.booking.scheduled_at ? (
            <Text style={styles.muted}>Requested for {new Date(offer.booking.scheduled_at).toLocaleString()}</Text>
          ) : <Text style={styles.muted}>Requested as soon as possible</Text>}
          {offer.booking.notes ? <Text style={styles.muted}>\u201c{offer.booking.notes}\u201d</Text> : null}
          <Text style={styles.muted}>The exact address and customer contact are shared after you accept.</Text>
          <OfferExpiry expiresAt={offer.expires_at} />
          <View style={styles.actionRow}>
            <View style={styles.action}><Button title="Accept request" loading={busy} disabled={new Date(offer.expires_at).getTime() <= Date.now()} onPress={() => void decideOffer(offer.id, 'accept')} /></View>
            <View style={styles.action}><Button title="Decline" variant="secondary" disabled={busy || new Date(offer.expires_at).getTime() <= Date.now()} onPress={() => void decideOffer(offer.id, 'reject')} /></View>
          </View>
        </Card>
      )) : (
        <EmptyState icon="pin" title="No new requests" body="When a matching customer request comes in, it will appear here." />
      )}
      <SectionTitle title="Active bookings" />
      {dashboard.bookings.length ? dashboard.bookings.slice(0, 4).map((booking) => (
        <BookingCard key={booking.id} booking={booking} />
      )) : <Text style={styles.muted}>Accepted work will appear here.</Text>}
    </Screen>
  );
}

export function ProviderJobsScreen() {
  const [status, setStatus] = useState<'active' | 'completed'>('active');
  const [jobs, setJobs] = useState<Booking[]>([]);
  const [amount, setAmount] = useState('');
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const response = await api.providerBookings(status);
      setJobs(response.data);
      setError('');
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [status]);
  useFocusEffect(useCallback(() => { setLoading(true); void refresh(); }, [refresh]));

  const updateStatus = async (job: Booking, nextStatus: Booking['status'], quote?: number) => {
    setBusy(true);
    setError('');
    try {
      await api.updateProviderBooking(job.id, nextStatus, quote);
      setCompletingId(null);
      setAmount('');
      await refresh();
    } catch (updateError) {
      setError(serializeApiError(updateError));
    } finally {
      setBusy(false);
    }
  };

  const cancelBooking = async (job: Booking) => {
    if (cancelReason.trim().length < 10) {
      setError('Give the customer at least 10 characters explaining why you need to cancel.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.cancelProviderBooking(job.id, cancelReason.trim());
      setCancellingId(null);
      setCancelReason('');
      await refresh();
    } catch (cancelError) {
      setError(serializeApiError(cancelError));
    } finally {
      setBusy(false);
    }
  };

  const openDirections = async (job: Booking) => {
    const destination = job.latitude !== null && job.latitude !== undefined
      && job.longitude !== null && job.longitude !== undefined
      ? `${job.latitude},${job.longitude}`
      : job.requested_address;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    try {
      await Linking.openURL(url);
    } catch (navigationError) {
      setError(serializeApiError(navigationError));
    }
  };

  return (
    <Screen>
      <Label>YOUR WORK</Label>
      <Heading subtitle="Track requests you accepted and jobs you have completed.">Bookings</Heading>
      <View style={styles.actionRow}>
        <View style={styles.action}><Button title="Active" variant={status === 'active' ? 'primary' : 'secondary'} onPress={() => setStatus('active')} /></View>
        <View style={styles.action}><Button title="Completed" variant={status === 'completed' ? 'primary' : 'secondary'} onPress={() => setStatus('completed')} /></View>
      </View>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {loading ? <Text style={styles.muted}>Loading bookings\u2026</Text> : jobs.length ? jobs.map((job) => (
        <Card key={job.id}>
          <View style={styles.statusRow}>
            <Text style={styles.cardTitle}>{job.service.name}</Text>
            <Pill label={bookingStatusLabel(job.status)} tone={job.status === 'completed' ? 'green' : 'amber'} />
          </View>
          <Text style={styles.muted}>Customer: {job.customer?.name ?? 'Neybor customer'}</Text>
          {job.customer?.phone ? <Text style={styles.muted}>Phone: {job.customer.phone}</Text> : null}
          <Text style={styles.muted}>{job.requested_address}</Text>
          {job.scheduled_at ? <Text style={styles.muted}>Scheduled: {new Date(job.scheduled_at).toLocaleString()}</Text> : null}
          {job.notes ? <Text style={styles.muted}>Notes: {job.notes}</Text> : null}
          {job.quote_amount !== null && job.quote_amount !== undefined ? <Text style={styles.cardTitle}>\u20a6{job.quote_amount.toLocaleString('en-NG')}</Text> : null}
          {job.events?.length ? (
            <View style={styles.jobTimeline}>
              {job.events.map((event, index) => (
                <Text key={`${event.status}-${event.created_at}-${index}`} style={styles.muted}>
                  \u2022 {bookingStatusLabel(event.status)} \u00b7 {new Date(event.created_at).toLocaleString()}
                  {event.note ? ` \u2014 ${event.note}` : ''}
                </Text>
              ))}
            </View>
          ) : null}
          {status === 'active' && job.status === 'matched' ? (
            <Button title="Confirm booking" loading={busy} onPress={() => void updateStatus(job, 'accepted')} />
          ) : null}
          {status === 'active' && job.status === 'accepted' ? (
            <>
              <Button title="Navigate to customer" variant="secondary" onPress={() => void openDirections(job)} />
              <Button title="Mark on the way" loading={busy} onPress={() => void updateStatus(job, 'en_route')} />
            </>
          ) : null}
          {status === 'active' && job.status === 'en_route' ? (
            <>
              <Button title="Open directions" variant="secondary" onPress={() => void openDirections(job)} />
              <Button title="Mark arrival" loading={busy} onPress={() => void updateStatus(job, 'arrived')} />
            </>
          ) : null}
          {status === 'active' && job.status === 'arrived' ? (
            <Button title="Start service" loading={busy} onPress={() => void updateStatus(job, 'in_progress')} />
          ) : null}
          {status === 'active' && job.status === 'in_progress' ? (
            completingId === job.id ? (
              <>
                <TextField label="Agreed final job amount (\u20a6)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
                <Button title="Confirm completion" loading={busy} onPress={() => {
                  const value = Number(amount);
                  if (!Number.isFinite(value) || value < 0) {
                    setError('Enter a valid final job amount.');
                    return;
                  }
                  void updateStatus(job, 'completed', value);
                }} />
                <Button title="Keep working" variant="text" disabled={busy} onPress={() => setCompletingId(null)} />
              </>
            ) : <Button title="Complete job" variant="secondary" onPress={() => setCompletingId(job.id)} />
          ) : null}
          {status === 'active' && ['matched', 'accepted', 'en_route'].includes(job.status) ? (
            cancellingId === job.id ? (
              <>
                <TextField
                  label="Reason for cancelling (shared with the customer)"
                  value={cancelReason}
                  onChangeText={setCancelReason}
                  multiline
                  maxLength={1000}
                  placeholder="Explain why you cannot take this booking."
                />
                <Text style={styles.muted}>Cancellation before arrival sends the request back to matching. Cancellation is not available after arrival or once service has started.</Text>
                <Button title="Confirm cancellation and rematch" variant="danger" loading={busy} onPress={() => void cancelBooking(job)} />
                <Button title="Keep booking" variant="text" disabled={busy} onPress={() => { setCancellingId(null); setCancelReason(''); }} />
              </>
            ) : <Button title="Cancel booking" variant="text" disabled={busy} onPress={() => { setCancellingId(job.id); setCancelReason(''); }} />
          ) : null}
        </Card>
      )) : <EmptyState title={status === 'active' ? 'No active bookings' : 'No completed jobs yet'} body="Your booking history will show here." />}
    </Screen>
  );
}

export function ProviderBusinessScreen() {
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('');
  const [coverage, setCoverage] = useState('15');
  const [serviceName, setServiceName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [priceUnit, setPriceUnit] = useState('job');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<number | undefined>();
  const [documentType, setDocumentType] = useState('national_id');
  const [portfolioCaption, setPortfolioCaption] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [profileResponse, categoriesResponse] = await Promise.all([
        api.providerProfile(),
        api.providerCategories(),
      ]);
      const next = profileResponse.data;
      setProfile(next);
      setBusinessName(next.business_name ?? '');
      setPhone(next.phone ?? '');
      setBio(next.bio ?? '');
      setSkills(next.skills.join(', '));
      setCoverage(String(next.coverage_radius_km));
      setCategories(categoriesResponse.data);
      setCategoryId((current) => current ?? categoriesResponse.data[0]?.id ?? null);
      setError('');
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const saveProfile = async () => {
    const coverageValue = Number(coverage);
    if (!Number.isFinite(coverageValue) || coverageValue < 1 || coverageValue > 200) {
      setError('Coverage radius must be between 1 and 200 kilometres.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await api.updateProviderProfile({
        business_name: businessName.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        skills: skills.split(',').map((skill) => skill.trim()).filter(Boolean),
        coverage_radius_km: coverageValue,
      });
      setProfile(response.data);
      setMessage('Professional profile saved.');
    } catch (saveError) {
      setError(serializeApiError(saveError));
    } finally {
      setBusy(false);
    }
  };

  const pickImage = async (): Promise<ImagePicker.ImagePickerAsset | null> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Allow photo library access to upload images.');
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });
    return result.canceled ? null : result.assets[0] ?? null;
  };

  const uploadPhoto = async () => {
    setBusy(true);
    setError('');
    try {
      const image = await pickImage();
      if (!image) return;
      await api.uploadProviderPhoto(image.uri, image.fileName ?? 'provider-profile.jpg');
      setMessage('Profile photo updated.');
      await refresh();
    } catch (uploadError) {
      setError(serializeApiError(uploadError));
    } finally {
      setBusy(false);
    }
  };

  const uploadIdentity = async () => {
    setBusy(true);
    setError('');
    try {
      const image = await pickImage();
      if (!image) return;
      await api.uploadProviderIdentity(image.uri, image.fileName ?? 'identity-document.jpg', documentType);
      setMessage('Identity document securely submitted for review.');
      await refresh();
    } catch (uploadError) {
      setError(serializeApiError(uploadError));
    } finally {
      setBusy(false);
    }
  };

  const uploadPortfolio = async () => {
    setBusy(true);
    setError('');
    try {
      const image = await pickImage();
      if (!image) return;
      await api.uploadPortfolioItem(image.uri, image.fileName ?? 'portfolio.jpg', portfolioCaption.trim());
      setPortfolioCaption('');
      setMessage('Portfolio photo added.');
      await refresh();
    } catch (uploadError) {
      setError(serializeApiError(uploadError));
    } finally {
      setBusy(false);
    }
  };

  const saveService = async () => {
    if (!categoryId) {
      setError('Choose a service category.');
      return;
    }
    if (price.trim() && (!Number.isFinite(Number(price)) || Number(price) < 0)) {
      setError('Enter a valid non-negative service price, or leave it blank for a quote.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.saveProviderService({
        id: editingServiceId,
        category_id: categoryId,
        name: serviceName.trim(),
        description: description.trim(),
        base_price: price.trim() ? Number(price) : null,
        price_unit: priceUnit.trim() || null,
        is_active: true,
      });
      setServiceName('');
      setDescription('');
      setPrice('');
      setPriceUnit('job');
      setEditingServiceId(undefined);
      setMessage('Service saved.');
      await refresh();
    } catch (saveError) {
      setError(serializeApiError(saveError));
    } finally {
      setBusy(false);
    }
  };

  const setServiceLocation = async () => {
    setBusy(true);
    setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setError('Allow location access to set the service coverage centre.');
        return;
      }
      const location = await Location.getCurrentPositionAsync({});
      const response = await api.updateProviderProfile({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      setProfile(response.data);
      setMessage('Service location updated.');
    } catch (locationError) {
      setError(serializeApiError(locationError));
    } finally {
      setBusy(false);
    }
  };

  const submitApproval = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await api.submitProviderForApproval();
      setMessage(response.message);
      await refresh();
    } catch (submitError) {
      setError(serializeApiError(submitError));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Screen><Heading>Loading your business profile\u2026</Heading></Screen>;
  return (
    <Screen>
      <Label>YOUR PROFESSIONAL PROFILE</Label>
      <Heading subtitle="Help customers understand your expertise and the work you do.">Business</Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {message ? <InlineNotice kind="success" message={message} /> : null}
      {!profile?.email_verified ? (
        <InlineNotice kind="info" message="Verify your email from the Dashboard before requesting provider approval." />
      ) : null}
      <Card>
        <View style={styles.photoRow}>
          <Avatar name={businessName || profile?.name || 'Provider'} uri={profile?.avatar_url} size={72} />
          <View style={styles.statusCopy}>
            <Text style={styles.cardTitle}>{businessName || 'Add your business name'}</Text>
            <Text style={styles.muted}>Your public professional identity</Text>
          </View>
        </View>
        <Button title="Choose profile photo" variant="secondary" loading={busy} onPress={() => void uploadPhoto()} />
        <TextField label="Business / professional name" value={businessName} onChangeText={setBusinessName} placeholder="e.g. Efe Electrical Services" maxLength={255} />
        <TextField label="Contact phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+234 800 000 0000" />
        <TextField label="Professional biography" value={bio} onChangeText={setBio} multiline textAlignVertical="top" style={styles.multiline} placeholder="Describe your experience and what customers can expect." maxLength={3000} />
        <TextField label="Skills (comma separated)" value={skills} onChangeText={setSkills} placeholder="Electrical repairs, wiring, installations" />
        <TextField label="Coverage radius (km)" value={coverage} onChangeText={setCoverage} keyboardType="decimal-pad" />
        <Text style={styles.muted}>
          {profile?.latitude !== null && profile?.latitude !== undefined
            ? `Service centre set \u00b7 ${profile.coverage_radius_km} km coverage`
            : 'Set your service centre so matching can find you nearby.'}
        </Text>
        <Button title="Set current service location" variant="secondary" loading={busy} onPress={() => void setServiceLocation()} />
        <Button title="Save professional details" loading={busy} onPress={() => void saveProfile()} />
      </Card>
      <Card>
        <SectionTitle title="Identity verification" />
        <Text style={styles.muted}>Your ID is stored privately and is only available to authorized administrators reviewing your application.</Text>
        <View style={styles.actionRow}>
          {[
            ['national_id', 'National ID'],
            ['drivers_license', 'Driver licence'],
            ['voters_card', 'Voter card'],
            ['passport', 'Passport'],
          ].map(([value, label]) => (
            <View key={value} style={styles.action}>
              <Button title={label} variant={documentType === value ? 'primary' : 'secondary'} onPress={() => setDocumentType(value)} />
            </View>
          ))}
        </View>
        <Text style={styles.muted}>
          {profile?.has_identity_document ? `Document submitted: ${profile.identity_document_type?.replace('_', ' ')}` : 'No identity document submitted yet.'}
        </Text>
        <Button title={profile?.has_identity_document ? 'Replace identity photo' : 'Upload identity photo'} variant="secondary" loading={busy} onPress={() => void uploadIdentity()} />
      </Card>
      <Card>
        <SectionTitle title="Your services" />
        {profile?.services.map((service) => (
          <View key={service.id} style={styles.serviceRow}>
            <View style={styles.statusCopy}>
              <Text style={styles.cardTitle}>{service.name}</Text>
              <Text style={styles.muted}>{service.category?.name ?? 'Service'} \u00b7 {service.base_price === null ? 'Quote' : `\u20a6${Number(service.base_price).toLocaleString('en-NG')} ${service.price_unit ?? ''}`}</Text>
              <Text style={styles.muted} numberOfLines={2}>{service.description}</Text>
            </View>
            <View style={styles.serviceActions}>
              <Pressable onPress={() => {
                setEditingServiceId(service.id);
                setCategoryId(service.category_id);
                setServiceName(service.name);
                setDescription(service.description);
                setPrice(service.base_price === null ? '' : String(service.base_price));
                setPriceUnit(service.price_unit ?? 'job');
              }}><Text style={styles.actionText}>Edit</Text></Pressable>
              {service.is_active ? <Pressable onPress={() => Alert.alert('Deactivate service?', 'This hides the service from discovery.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Deactivate', style: 'destructive', onPress: async () => {
                  try { await api.deactivateProviderService(service.id); await refresh(); }
                  catch (deactivateError) { setError(serializeApiError(deactivateError)); }
                } },
              ])}><Text style={[styles.actionText, styles.destructive]}>Hide</Text></Pressable> : <Pill label="Inactive" tone="neutral" />}
            </View>
          </View>
        ))}
        <SectionTitle title={editingServiceId ? 'Edit service' : 'Add a service'} />
        <Text style={styles.muted}>Choose a category</Text>
        <View style={styles.actionRow}>
          {categories.map((category) => (
            <View key={category.id} style={styles.action}>
              <Button title={category.name} variant={categoryId === category.id ? 'primary' : 'secondary'} onPress={() => setCategoryId(category.id)} />
            </View>
          ))}
        </View>
        <TextField label="Service name" value={serviceName} onChangeText={setServiceName} placeholder="e.g. Home electrical repairs" />
        <TextField label="Service description" value={description} onChangeText={setDescription} multiline textAlignVertical="top" style={styles.multiline} placeholder="Describe what is included." />
        <TextField label="Starting price (\u20a6; leave blank for quote)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0" />
        <TextField label="Pricing unit" value={priceUnit} onChangeText={setPriceUnit} placeholder="job, hour, visit" />
        <Button title={editingServiceId ? 'Update service' : 'Publish service'} loading={busy} onPress={() => void saveService()} />
        {editingServiceId ? <Button title="Cancel editing" variant="text" onPress={() => {
          setEditingServiceId(undefined); setServiceName(''); setDescription(''); setPrice('');
        }} /> : null}
      </Card>
      <Card>
        <SectionTitle title="Portfolio" />
        <Text style={styles.muted}>Share examples of completed work. Do not include customer addresses or personal details.</Text>
        <TextField label="Photo caption (optional)" value={portfolioCaption} onChangeText={setPortfolioCaption} placeholder="e.g. Kitchen wiring installation" />
        <Button title="Add portfolio photo" variant="secondary" loading={busy} onPress={() => void uploadPortfolio()} />
        {profile?.portfolio.map((item) => (
          <View key={item.id} style={styles.portfolioRow}>
            <Image source={{ uri: item.image_url }} style={styles.portfolioImage} />
            <View style={styles.statusCopy}>
              <Text style={styles.muted}>{item.caption || 'Work sample'}</Text>
              <Pressable onPress={() => Alert.alert('Remove portfolio image?', 'This image will no longer appear on your profile.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Remove', style: 'destructive', onPress: async () => {
                  try { await api.deletePortfolioItem(item.id); await refresh(); }
                  catch (removeError) { setError(serializeApiError(removeError)); }
                } },
              ])}><Text style={[styles.actionText, styles.destructive]}>Remove</Text></Pressable>
            </View>
          </View>
        ))}
      </Card>
      {profile?.verification_status !== 'verified' ? (
        <Button title="Submit profile for approval" loading={busy} onPress={() => void submitApproval()} />
      ) : null}
    </Screen>
  );
}

export function ProviderActivityScreen() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const response = await api.providerNotifications();
      setNotifications(response.data);
      setError('');
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  const markRead = async (notification: AppNotification) => {
    try {
      await api.readProviderNotification(notification.id);
      await refresh();
    } catch (readError) {
      setError(serializeApiError(readError));
    }
  };
  return (
    <Screen>
      <Label>UPDATES</Label>
      <Heading subtitle="Booking and account updates from Neybor.">Notifications</Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {loading ? <Text style={styles.muted}>Loading notifications\u2026</Text> : notifications.length ? notifications.map((notification) => (
        <Card key={notification.id} onPress={() => notification.read_at ? undefined : void markRead(notification)}>
          <View style={styles.statusRow}>
            <Text style={styles.cardTitle}>{notification.title}</Text>
            {!notification.read_at ? <Pill label="New" tone="amber" /> : null}
          </View>
          <Text style={styles.muted}>{notification.body}</Text>
          <Text style={styles.dateText}>{new Date(notification.created_at).toLocaleString()}</Text>
        </Card>
      )) : <EmptyState title="You are all caught up" body="Important booking and account updates will appear here." />}
    </Screen>
  );
}

export function ProviderSettingsScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { user, signOut } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const completeSignOut = async () => {
    try {
      await signOut();
    } catch (signOutError) {
      setError(serializeApiError(signOutError));
    }
    navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
  };
  const enablePush = async () => {
    if (Platform.OS === 'web') {
      setBusy(true);
      setError('');
      try {
        await enableWebPush();
        setMessage('Browser notifications are enabled.');
      } catch (pushError) {
        setError(serializeApiError(pushError));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!Device.isDevice) {
      setError('Push request alerts require a physical device.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('bookings', {
          name: 'Booking updates', importance: Notifications.AndroidImportance.HIGH,
        });
      }
      const current = await Notifications.getPermissionsAsync();
      const permission = current.status === 'granted'
        ? current
        : await Notifications.requestPermissionsAsync();
      if (permission.status !== 'granted') {
        setError('Enable notifications in your device settings to receive booking updates.');
        return;
      }
      const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
      if (!projectId) {
        setError('Push alerts need an EAS project ID. Configure EAS_PROJECT_ID and rebuild the app.');
        return;
      }
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      await api.registerProviderPushToken(token, Device.osName?.toLowerCase() === 'ios' ? 'ios' : 'android');
      await SecureStore.setItemAsync('neybor.push.token', token);
      setMessage('Push notifications are enabled on this device.');
    } catch (pushError) {
      setError(serializeApiError(pushError));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <ProviderWallet />
      <Label>ACCOUNT & PREFERENCES</Label>
      <Heading subtitle="Manage alerts and account access for your professional workspace.">Settings</Heading>
      <Card>
        <SectionTitle title="Provider account" />
        <Text style={styles.cardTitle}>{user?.name}</Text>
        <Text style={styles.muted}>{user?.email}</Text>
        <Text style={styles.muted}>Customer requests are only matched to approved, eligible providers.</Text>
      </Card>
      <Card>
        <SectionTitle title="Push notifications" />
        <Text style={styles.muted}>Receive an alert when a nearby customer request is offered to you.</Text>
        {error ? <InlineNotice kind="error" message={error} /> : null}
        {message ? <InlineNotice kind="success" message={message} /> : null}
        <Button title="Enable push notifications" variant="secondary" loading={busy} onPress={() => void enablePush()} />
      </Card>
      <Button title="Sign out" variant="danger" onPress={() => Alert.alert('Sign out?', 'You can sign in again any time.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => void completeSignOut() },
      ])} />
    </Screen>
  );
}

function BookingCard({ booking }: { booking: Booking }) {
  return (
    <Card>
      <View style={styles.statusRow}>
        <Text style={styles.cardTitle}>{booking.service.name}</Text>
        <Pill label={bookingStatusLabel(booking.status)} tone="amber" />
      </View>
      <Text style={styles.muted}>{booking.customer?.name ?? 'Neybor customer'} \u00b7 {booking.requested_address}</Text>
    </Card>
  );
}

function OfferExpiry({ expiresAt }: { expiresAt: string }) {
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)),
  );
  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingSeconds(Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  return (
    <Text style={[styles.muted, remainingSeconds === 0 && styles.destructive]}>
      {remainingSeconds > 0
        ? `Respond within ${remainingSeconds} seconds`
        : 'Offer expired. Waiting for the server to update matching.'}
    </Text>
  );
}

function bookingStatusLabel(status: Booking['status']): string {
  const labels: Partial<Record<Booking['status'], string>> = {
    matched: 'Request accepted',
    accepted: 'Booking confirmed',
    en_route: 'On the way',
    arrived: 'Arrived',
    in_progress: 'Service in progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
    pending_matching: 'Finding another provider',
    no_provider_available: 'No provider available',
  };
  return labels[status] ?? status.replaceAll('_', ' ');
}

function Stat({ title, value }: { title: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerCopy: { flex: 1, gap: 2 },
  businessName: { ...type.title, color: palette.ink },
  cardTitle: { ...type.bodyStrong, color: palette.ink },
  muted: { ...type.small, color: palette.muted },
  dateText: { ...type.caption, color: palette.muted },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  statusCopy: { flex: 1, gap: spacing.xs },

  hero: {
    backgroundColor: palette.ink,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  heroTitle: { ...type.heading, color: palette.white },
  heroSub: { ...type.small, color: 'rgba(255,255,255,0.72)' },
  heroNote: { ...type.caption, color: 'rgba(255,255,255,0.6)' },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: {
    width: '48%',
    minHeight: 92,
    justifyContent: 'center',
    gap: 2,
    backgroundColor: palette.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.line,
    padding: spacing.lg,
  },
  statValue: { ...type.title, color: palette.ink },
  statLabel: { ...type.caption, color: palette.muted },
  review: { gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { flexGrow: 1, flexBasis: '45%' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  multiline: { minHeight: 110, paddingTop: spacing.md },
  serviceRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
  serviceActions: { alignItems: 'flex-end', gap: spacing.md },
  actionText: { ...type.smallStrong, color: palette.brandInk },
  destructive: { color: palette.danger },
  portfolioRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  portfolioImage: { width: 68, height: 68, borderRadius: radius.md, backgroundColor: palette.brandSoft },
  jobTimeline: { gap: spacing.xs, paddingVertical: spacing.xs },
});
