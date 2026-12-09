import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import {
  Camera,
  Map,
  Marker,
  UserLocation,
  type CameraRef,
  type ViewState,
} from '@maplibre/maplibre-react-native';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, serializeApiError } from '../api';
import {
  Avatar,
  BottomSheet,
  Button,
  Chip,
  Icon,
  IconButton,
  InlineNotice,
  Label,
  Rating,
  Row,
  StatusDot,
} from '../components/ui';
import { useApp } from '../context';
import type { RootStackParamList, Service, ServiceCategory } from '../types';
import {
  mapRegionToZoom,
  mapViewStateToRegion,
  OPEN_MAP_STYLE,
  type MapRegion,
} from '../mapUtils';
import { layout, palette, radius, shadow, spacing, type } from '../theme';

const BENIN_CITY: MapRegion = {
  latitude: 6.335,
  longitude: 5.6037,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

/** Fallback category rail when the catalogue has not loaded yet. */
const quickCategories = [
  { title: 'Plumbing', icon: 'pin' },
  { title: 'Cleaning', icon: 'star' },
  { title: 'Electrical', icon: 'settings' },
  { title: 'Beauty', icon: 'camera' },
];

export default function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { location, setLocation, user } = useApp();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [region, setRegion] = useState<MapRegion>(() =>
    location
      ? { ...BENIN_CITY, latitude: location.latitude, longitude: location.longitude }
      : BENIN_CITY,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [locationMessage, setLocationMessage] = useState('');
  const requestId = useRef(0);
  const cameraRef = useRef<CameraRef>(null);

  const loadNearby = useCallback(async (center: MapRegion) => {
    const currentRequestId = ++requestId.current;
    const latitudeSpan = center.latitudeDelta;
    const longitudeSpan =
      center.longitudeDelta * Math.cos((center.latitude * Math.PI) / 180);
    const radiusKm = Math.min(
      200,
      Math.max(2, Math.ceil(Math.max(latitudeSpan, longitudeSpan) * 55.5)),
    );
    setLoading(true);
    setError('');
    try {
      const response = await api.services({
        latitude: center.latitude,
        longitude: center.longitude,
        radius_km: radiusKm,
      });
      if (currentRequestId === requestId.current) {
        setServices(response.data);
      }
    } catch (loadError) {
      if (currentRequestId === requestId.current) {
        setError(serializeApiError(loadError));
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      api
        .categories()
        .then((response) => {
          if (active) {
            setCategories(response.data);
            setCategoryError('');
          }
        })
        .catch((loadError: unknown) => {
          if (active) {
            setCategoryError(serializeApiError(loadError));
          }
        });
      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadNearby(region);
    }, 450);
    return () => clearTimeout(timer);
  }, [loadNearby, region]);

  useEffect(() => {
    if (location) {
      const nextRegion = {
        ...region,
        latitude: location.latitude,
        longitude: location.longitude,
      };
      setRegion(nextRegion);
      if (location.latitude !== region.latitude || location.longitude !== region.longitude) {
        cameraRef.current?.easeTo({
          center: [location.longitude, location.latitude],
          zoom: mapRegionToZoom(nextRegion),
          duration: 350,
        });
      }
      setLocationMessage(`Showing professionals near ${location.label}.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const providers = useMemo(() => {
    const seen = new Set<number>();
    return services.filter((service) => {
      const providerId = service.provider.id;
      if (
        providerId <= 0 ||
        service.provider.latitude == null ||
        service.provider.longitude == null ||
        seen.has(providerId)
      ) {
        return false;
      }
      seen.add(providerId);
      return true;
    });
  }, [services]);

  const useCurrentLocation = async () => {
    setLocationMessage('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setLocationMessage(
          location
            ? `Location access is off. Still showing professionals near ${location.label}.`
            : 'Location access is off. Showing professionals around Benin City instead.',
        );
        return;
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const nextRegion = {
        ...region,
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
        latitudeDelta: 0.025,
        longitudeDelta: 0.025,
      };
      setRegion(nextRegion);
      cameraRef.current?.easeTo({
        center: [nextRegion.longitude, nextRegion.latitude],
        zoom: mapRegionToZoom(nextRegion),
        duration: 350,
      });
      await setLocation({
        id: 0,
        label: 'Current location',
        address: 'My current location',
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
        is_default: true,
      });
      setSelectedService(null);
      setLocationMessage('Showing professionals near your current location.');
    } catch (locationError) {
      setLocationMessage(serializeApiError(locationError));
    }
  };

  const onMapRegionChange = (viewState: ViewState) => {
    const nextRegion = mapViewStateToRegion(viewState);
    setRegion(nextRegion);
    setSelectedService(null);
  };

  const openCategory = (category: ServiceCategory) =>
    navigation.navigate('Category', { categoryId: category.id, title: category.name });

  const displayCategories = categories.length
    ? categories.slice(0, 6)
    : quickCategories.map((category, index) => ({
        id: -(index + 1),
        name: category.title,
        slug: category.title.toLowerCase(),
        icon: category.icon,
      }));

  const firstName = user?.name?.split(' ')[0];
  const pickupLabel = location?.label
    ? `${location.label} · ${location.address}`
    : 'Benin City, Edo State';

  return (
    <View style={styles.root}>
      {/* ---------------- Map canvas ---------------- */}
      <Map
        accessibilityLabel="Interactive map of nearby service professionals. Move the map to explore another area."
        mapStyle={OPEN_MAP_STYLE}
        onRegionDidChange={(event) => onMapRegionChange(event.nativeEvent)}
        compass={false}
        logo={false}
        style={StyleSheet.absoluteFill}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: [region.longitude, region.latitude],
            zoom: mapRegionToZoom(region),
          }}
        />
        <UserLocation accuracy animated />
        {providers.map((service) => {
          const { latitude, longitude } = service.provider;
          if (latitude == null || longitude == null) return null;
          const providerName = service.provider.business_name ?? service.provider.name;
          const active = selectedService?.provider.id === service.provider.id;
          return (
            <Marker
              accessibilityLabel={`${providerName}, ${service.name}`}
              id={String(service.provider.id)}
              key={service.provider.id}
              lngLat={[longitude, latitude]}
              onPress={() => setSelectedService(service)}
            >
              <View style={[styles.marker, active && styles.markerActive]}>
                <Icon
                  name="user"
                  size={16}
                  color={active ? palette.ink : palette.white}
                  weight={2.2}
                />
              </View>
            </Marker>
          );
        })}
      </Map>

      {/* Map hint — original copy, now a floating pill over the canvas */}
      <View pointerEvents="none" style={[styles.mapHint, { top: insets.top + 64 }]}>
        <Text style={styles.mapHintText}>Move the map to explore nearby</Text>
      </View>

      {services.length === 0 && !loading ? (
        <View pointerEvents="none" style={styles.mapEmpty}>
          <Text style={styles.mapEmptyTitle}>Your neighbourhood, at a glance</Text>
          <Text style={styles.mapEmptyBody}>
            Nearby verified pros will show up here. Try moving the map.
          </Text>
        </View>
      ) : null}

      {/* ---------------- Floating top bar ---------------- */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open your account"
            onPress={() => navigation.navigate('MainTabs', { screen: 'Account' })}
            style={styles.avatarButton}
          >
            <Avatar name={user?.name ?? 'Neybor'} uri={user?.avatar_url} size={40} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a service location"
            onPress={() => navigation.navigate('LocationPicker')}
            style={styles.locationPill}
          >
            <StatusDot online />
            <View style={styles.locationCopy}>
              <Text style={styles.locationCaption}>YOUR LOCATION</Text>
              <Text numberOfLines={1} style={styles.locationPillText}>
                {pickupLabel}
              </Text>
            </View>
            <Icon name="chevronDown" size={14} color={palette.inkSoft} />
          </Pressable>

          <IconButton
            name="bell"
            accessibilityLabel="Notifications"
            onPress={() => navigation.navigate('Notifications')}
            size={40}
          />
        </View>
      </View>

      {/* ---------------- Map controls ---------------- */}
      <View style={[styles.mapControls, { bottom: layout.sheetPeek + insets.bottom + spacing.lg }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh map around my current location"
          onPress={() => void useCurrentLocation()}
          style={({ pressed }) => [styles.recenterButton, pressed && { opacity: 0.9 }]}
        >
          <Text style={styles.recenterText}>◎ My location</Text>
        </Pressable>
      </View>

      {/* ---------------- Bottom sheet ---------------- */}
      <BottomSheet peek={layout.sheetPeek} expandedHeight={560}>
        <View style={styles.sheetBody}>
          <Label>
            {firstName
              ? `GOOD TO SEE YOU, ${firstName.toUpperCase()}`
              : 'GOOD HELP, CLOSER'}
          </Label>
          <Text style={styles.greeting}>Find a trusted pro.</Text>

          {/* Destination / service search — the Bolt "Where to?" field */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search nearby services"
            onPress={() => navigation.navigate('Search')}
            style={({ pressed }) => [styles.searchField, pressed && { opacity: 0.9 }]}
          >
            <View style={styles.searchDot} />
            <Text style={styles.searchPlaceholder}>What service do you need?</Text>
            <View style={styles.searchGo}>
              <Text style={styles.searchGoText}>SEARCH</Text>
            </View>
          </Pressable>

          {/* Category rail */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRail}
          >
            {displayCategories.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                onPress={() => {
                  if (category.id > 0) {
                    openCategory(category as ServiceCategory);
                  } else {
                    navigation.navigate('Search', { query: category.name });
                  }
                }}
              />
            ))}
            <Chip
              label="Browse all service categories ›"
              onPress={() => navigation.navigate('Categories')}
              icon="list"
            />
          </ScrollView>

          {locationMessage ? <InlineNotice message={locationMessage} /> : null}
          {error ? <InlineNotice kind="error" message={error} /> : null}
          {categoryError ? <InlineNotice kind="error" message={categoryError} /> : null}

          {/* Map section — original "Explore the map" / "Refresh" copy */}
          <Row justify="space-between" style={{ marginTop: spacing.xs }}>
            <Text style={styles.sectionHeading}>Explore the map</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadNearby(region)}
              hitSlop={8}
            >
              <Text style={styles.seeAll}>Refresh</Text>
            </Pressable>
          </Row>

          {/* Nearby professionals — Bolt's "nearby drivers" list */}
          <Row justify="space-between">
            <Text style={styles.sectionHeading}>
              {providers.length
                ? `${providers.length} ${providers.length === 1 ? 'professional' : 'professionals'} nearby`
                : 'Services on this map'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('Search')}
              hitSlop={8}
            >
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </Row>

          {loading ? (
            <Row gap={spacing.sm} style={{ paddingVertical: spacing.lg }}>
              <ActivityIndicator color={palette.brand} size="small" />
              <Text style={[type.small, { color: palette.muted }]}>Updating this area</Text>
            </Row>
          ) : services.length ? (
            <View style={{ gap: spacing.sm }}>
              {services.slice(0, 3).map((service) => {
                const name = service.provider.business_name ?? service.provider.name;
                return (
                  <Pressable
                    key={service.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${service.name} by ${name}`}
                    onPress={() => navigation.navigate('Service', { serviceId: service.id })}
                    style={({ pressed }) => [styles.providerRow, pressed && { opacity: 0.85 }]}
                  >
                    <Avatar name={name} uri={service.provider.avatar_url} size={44} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Row gap={4}>
                        <Text numberOfLines={1} style={styles.providerName}>
                          {name}
                        </Text>
                        {service.provider.is_verified ? (
                          <Text style={styles.verified} accessibilityLabel="Verified provider">
                            ✓
                          </Text>
                        ) : null}
                      </Row>
                      <Text numberOfLines={1} style={styles.providerMeta}>
                        {service.name}
                        {service.provider.distance_km != null
                          ? ` · ${service.provider.distance_km.toFixed(1)} km away`
                          : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 3 }}>
                      <Text style={styles.providerPrice}>
                        {service.price_type === 'quote'
                          ? 'Get a quote'
                          : `From ₦${Number(service.price_from ?? 0).toLocaleString('en-NG')}`}
                      </Text>
                      <Rating
                        value={service.provider.rating}
                        count={service.provider.review_count}
                        compact
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : !error ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>The neighbourhood is getting started</Text>
              <Text style={styles.emptyBody}>
                There aren’t any listed services nearby just yet. Explore categories or check again soon.
              </Text>
              <Button
                title="Browse all services"
                variant="secondary"
                size="md"
                onPress={() => navigation.navigate('Search')}
              />
            </View>
          ) : (
            <Button
              title="Try again"
              variant="secondary"
              size="md"
              onPress={() => void loadNearby(region)}
            />
          )}
        </View>
      </BottomSheet>

      {/* ---------------- Selected marker card ---------------- */}
      {selectedService ? (
        <View style={[styles.previewWrap, { bottom: layout.sheetPeek + insets.bottom + spacing.lg }]}>
          <View style={styles.previewCard}>
            <Row justify="space-between" align="flex-start">
              <Row gap={spacing.md} style={{ flex: 1 }}>
                <Avatar
                  name={selectedService.provider.business_name ?? selectedService.provider.name}
                  uri={selectedService.provider.avatar_url}
                  size={44}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={1} style={styles.providerName}>
                    {selectedService.provider.business_name ?? selectedService.provider.name}
                  </Text>
                  <Text numberOfLines={1} style={styles.providerMeta}>
                    {selectedService.name} · {selectedService.category.name}
                  </Text>
                  {selectedService.provider.is_available !== undefined ? (
                    <Text
                      accessibilityLabel={
                        selectedService.provider.is_available
                          ? 'Provider available'
                          : 'Provider currently unavailable'
                      }
                      style={[
                        styles.availability,
                        selectedService.provider.is_available
                          ? styles.availabilityOn
                          : styles.availabilityOff,
                      ]}
                    >
                      {selectedService.provider.is_available ? 'Available' : 'Unavailable'}
                    </Text>
                  ) : null}
                </View>
              </Row>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close provider preview"
                onPress={() => setSelectedService(null)}
                hitSlop={10}
              >
                <Icon name="close" size={16} color={palette.muted} />
              </Pressable>
            </Row>
            <Row gap={spacing.sm} style={{ marginTop: spacing.md }}>
              <Button
                title="View profile"
                variant="secondary"
                size="md"
                style={{ flex: 1 }}
                onPress={() =>
                  navigation.navigate('Provider', {
                    providerId: selectedService.provider.id,
                  })
                }
              />
              <Button
                title="View service"
                size="md"
                style={{ flex: 1 }}
                onPress={() =>
                  navigation.navigate('Service', { serviceId: selectedService.id })
                }
              />
            </Row>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.canvas },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatarButton: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: palette.white,
    ...shadow.control,
  },
  locationPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: palette.white,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md + 2,
    height: 40,
    ...shadow.control,
  },
  locationCopy: { flex: 1, gap: 1 },
  locationCaption: {
    ...type.overline,
    color: palette.muted,
  },
  locationPillText: {
    ...type.smallStrong,
    color: palette.ink,
  },

  mapControls: { position: 'absolute', right: spacing.lg },
  recenterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.white,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    height: 40,
    ...shadow.control,
  },
  recenterText: { ...type.smallStrong, color: palette.ink },

  marker: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.ink,
    borderWidth: 3,
    borderColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.control,
  },
  markerActive: { backgroundColor: palette.brand, transform: [{ scale: 1.12 }] },

  sheetBody: { gap: spacing.md, paddingBottom: spacing.sm },
  greeting: { ...type.title, color: palette.ink },

  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: palette.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.line,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    height: 56,
  },
  searchDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: palette.brand,
  },
  searchPlaceholder: { flex: 1, ...type.bodyStrong, color: palette.faint },
  searchGo: {
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchGoText: {
    ...type.overline,
    color: palette.white,
  },

  chipRail: { gap: spacing.sm, paddingRight: spacing.lg },

  sectionHeading: { ...type.subheading, color: palette.ink },
  seeAll: { ...type.smallStrong, color: palette.brandInk },

  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
  },
  providerName: { ...type.bodyStrong, color: palette.ink, flexShrink: 1 },
  verified: { ...type.caption, color: palette.brand },
  providerMeta: { ...type.small, color: palette.muted },
  providerPrice: { ...type.smallStrong, color: palette.ink },

  emptyCard: {
    backgroundColor: palette.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  emptyTitle: { ...type.bodyStrong, color: palette.ink },
  emptyBody: { ...type.small, color: palette.muted },

  previewWrap: { position: 'absolute', left: spacing.lg, right: spacing.lg },

  mapHint: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: palette.white,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 1,
    ...shadow.control,
  },
  mapHintText: { ...type.caption, color: palette.ink },
  mapEmpty: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    paddingBottom: 180,
  },
  mapEmptyTitle: {
    ...type.bodyStrong,
    color: palette.ink,
    textAlign: 'center',
  },
  mapEmptyBody: {
    ...type.small,
    color: palette.muted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  availability: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    ...type.caption,
  },
  availabilityOn: { backgroundColor: palette.successSoft, color: palette.success },
  availabilityOff: { backgroundColor: palette.surfaceAlt, color: palette.muted },
  previewCard: {
    backgroundColor: palette.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadow.card,
  },
});
