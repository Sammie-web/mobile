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
  TextInput,
  View,
} from 'react-native';
import { api, serializeApiError } from '../api';
import ServiceCard from '../components/ServiceCard';
import {
  Avatar,
  Button,
  Card,
  colors,
  EmptyState,
  InlineNotice,
  Label,
  Rating,
  SectionTitle,
} from '../components/ui';
import { useApp } from '../context';
import type { RootStackParamList, Service, ServiceCategory } from '../types';
import {
  mapRegionToZoom,
  mapViewStateToRegion,
  OPEN_MAP_STYLE,
  type MapRegion,
} from '../mapUtils';

const BENIN_CITY: MapRegion = {
  latitude: 6.335,
  longitude: 5.6037,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

const quickCategories = [
  { title: 'Plumbing', icon: '⌁' },
  { title: 'Cleaning', icon: '✧' },
  { title: 'Electrical', icon: 'ϟ' },
  { title: 'Beauty', icon: '✿' },
];

export default function HomeScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { location, setLocation, user } = useApp();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [region, setRegion] = useState<MapRegion>(() =>
    location
      ? {
          ...BENIN_CITY,
          latitude: location.latitude,
          longitude: location.longitude,
        }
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
      if (
        location.latitude !== region.latitude ||
        location.longitude !== region.longitude
      ) {
        cameraRef.current?.easeTo({
          center: [location.longitude, location.latitude],
          zoom: mapRegionToZoom(nextRegion),
          duration: 350,
        });
      }
      setLocationMessage(`Showing professionals near ${location.label}.`);
    }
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

  const refreshNearby = () => {
    setLocationMessage('');
    void loadNearby(region);
  };

  const onMapRegionChange = (viewState: ViewState) => {
    const nextRegion = mapViewStateToRegion(viewState);
    setRegion(nextRegion);
    setSelectedService(null);
  };

  const openCategory = (category: ServiceCategory) =>
    navigation.navigate('Category', {
      categoryId: category.id,
      title: category.name,
    });

  const displayCategories = categories.length
    ? categories.slice(0, 4)
    : quickCategories.map((category, index) => ({
        id: -(index + 1),
        name: category.title,
        slug: category.title.toLowerCase(),
        icon: category.icon,
      }));

  return (
    <ScrollView
      nestedScrollEnabled
      style={styles.root}
      contentContainerStyle={styles.homeScroll}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.top}>
        <View style={styles.topRow}>
          <View>
            <Label>
              {user?.name
                ? `GOOD TO SEE YOU, ${user.name.split(' ')[0].toUpperCase()}`
                : 'GOOD HELP, CLOSER'}
            </Label>
            <Text style={styles.greeting}>Find a trusted pro.</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={() => navigation.navigate('Notifications')}
            style={styles.bell}
          >
            <Text style={styles.bellText}>♧</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose a service location"
          onPress={() => navigation.navigate('LocationPicker')}
          style={styles.locationButton}
        >
          <Text style={styles.locationPin}>⌖</Text>
          <View style={styles.locationCopy}>
            <Text style={styles.locationCaption}>YOUR LOCATION</Text>
            <Text numberOfLines={1} style={styles.locationName}>
              {location?.label
                ? `${location.label} · ${location.address}`
                : 'Benin City, Edo State'}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Search')}
          style={styles.searchBox}
        >
          <Text style={styles.searchGlyph}>⌕</Text>
          <TextInput
            accessibilityLabel="Search nearby services"
            editable={false}
            onPressIn={() => navigation.navigate('Search')}
            placeholder="What service do you need?"
            placeholderTextColor="#87918a"
            style={styles.searchInput}
          />
          <View style={styles.searchAction}>
            <Text style={styles.searchActionText}>SEARCH</Text>
          </View>
        </Pressable>
      </View>

      <View style={styles.quickCategories}>
        {displayCategories.map((category, index) => (
          <Pressable
            accessibilityRole="button"
            key={category.id}
            onPress={() => {
              if (category.id > 0) {
                openCategory(category);
              } else {
                navigation.navigate('Search', { query: category.name });
              }
            }}
            style={({ pressed }) => [
              styles.quickCategory,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.quickCategoryIcon}>
              {category.icon ?? quickCategories[index]?.icon ?? '✦'}
            </Text>
            <Text numberOfLines={1} style={styles.quickCategoryName}>
              {category.name}
            </Text>
          </Pressable>
        ))}
      </View>

      {locationMessage ? <InlineNotice message={locationMessage} /> : null}
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {categoryError ? (
        <InlineNotice kind="error" message={categoryError} />
      ) : null}

      <View style={styles.sectionHeader}>
        <SectionTitle
          title="Explore the map"
          action="Refresh"
          onAction={refreshNearby}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh map around my current location"
          onPress={useCurrentLocation}
          style={styles.recenter}
        >
          <Text style={styles.recenterText}>◎ My location</Text>
        </Pressable>
      </View>

      <View style={styles.mapWrap}>
        <Map
          accessibilityLabel="Interactive map of nearby service professionals. Move the map to explore another area."
          mapStyle={OPEN_MAP_STYLE}
          onRegionDidChange={(event) => onMapRegionChange(event.nativeEvent)}
          compass
          style={styles.map}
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
            if (latitude == null || longitude == null) {
              return null;
            }
            const providerName =
              service.provider.business_name ?? service.provider.name;
            return (
              <Marker
                accessibilityLabel={`${providerName}, ${service.name}${service.provider.is_available === undefined ? '' : service.provider.is_available ? ', available' : ', currently unavailable'}`}
                id={String(service.provider.id)}
                key={service.provider.id}
                lngLat={[longitude, latitude]}
                onPress={() => setSelectedService(service)}
              >
                <View
                  style={[
                    styles.marker,
                    service.provider.is_available === false &&
                      styles.markerUnavailable,
                  ]}
                >
                  {service.provider.is_available === true ? (
                    <View style={styles.availableDot} />
                  ) : null}
                  <Text style={styles.markerText}>
                    {service.category.icon ?? '✦'}
                  </Text>
                </View>
              </Marker>
            );
          })}
        </Map>
        <View pointerEvents="none" style={styles.mapHint}>
          <Text style={styles.mapHintText}>Move the map to explore nearby</Text>
        </View>
        {loading ? (
          <View
            accessibilityLiveRegion="polite"
            style={styles.mapLoading}
          >
            <ActivityIndicator color={colors.green} size="small" />
            <Text style={styles.mapLoadingText}>Updating this area</Text>
          </View>
        ) : null}
        {services.length === 0 && !loading ? (
          <View pointerEvents="none" style={styles.mapEmpty}>
            <Text style={styles.mapEmptyTitle}>
              Your neighbourhood, at a glance
            </Text>
            <Text style={styles.mapEmptyBody}>
              Nearby verified pros will show up here. Try moving the map.
            </Text>
          </View>
        ) : null}
        {selectedService ? (
          <View style={styles.mapPreview}>
            <Card style={styles.previewCard}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View ${selectedService.provider.business_name ?? selectedService.provider.name}'s profile`}
                onPress={() =>
                  navigation.navigate('Provider', {
                    providerId: selectedService.provider.id,
                  })
                }
                style={styles.previewProvider}
              >
                <Avatar
                  name={
                    selectedService.provider.business_name ??
                    selectedService.provider.name
                  }
                  uri={selectedService.provider.avatar_url}
                  size={44}
                />
                <View style={styles.previewCopy}>
                  <Text numberOfLines={1} style={styles.previewName}>
                    {selectedService.provider.business_name ??
                      selectedService.provider.name}
                    {selectedService.provider.is_verified ? '  ✓' : ''}
                  </Text>
                  <Text numberOfLines={1} style={styles.previewService}>
                    {selectedService.name} · {selectedService.category.name}
                  </Text>
                  {selectedService.provider.rating !== undefined &&
                  selectedService.provider.rating !== null ? (
                    <Rating
                      value={selectedService.provider.rating}
                      count={selectedService.provider.review_count}
                    />
                  ) : selectedService.provider.distance_km != null ? (
                    <Text style={styles.previewDistance}>
                      {selectedService.provider.distance_km.toFixed(1)} km away
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.previewArrow}>›</Text>
              </Pressable>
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
                  {selectedService.provider.is_available
                    ? 'Available'
                    : 'Unavailable'}
                </Text>
              ) : null}
              <View style={styles.previewActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    navigation.navigate('Provider', {
                      providerId: selectedService.provider.id,
                    })
                  }
                  style={styles.previewProfileButton}
                >
                  <Text style={styles.previewProfileText}>View profile</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    navigation.navigate('Service', {
                      serviceId: selectedService.id,
                    })
                  }
                  style={styles.previewServiceButton}
                >
                  <Text style={styles.previewServiceButtonText}>
                    View service
                  </Text>
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close provider preview"
                onPress={() => setSelectedService(null)}
                style={styles.previewClose}
              >
                <Text style={styles.previewCloseText}>×</Text>
              </Pressable>
            </Card>
          </View>
        ) : null}
        {!selectedService && providers.length ? (
          <View style={styles.mapCount} accessibilityLiveRegion="polite">
            <Text style={styles.mapCountText}>
              {providers.length} {providers.length === 1 ? 'professional' : 'professionals'} nearby
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.serviceHeader}>
        <SectionTitle
          title="Services on this map"
          action="See all"
          onAction={() => navigation.navigate('Search')}
        />
      </View>
      {loading ? (
        <ActivityIndicator color={colors.green} style={styles.loading} />
      ) : services.length ? (
        <View style={styles.serviceList}>
          {services.slice(0, 4).map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              onPress={() =>
                navigation.navigate('Service', { serviceId: service.id })
              }
            />
          ))}
        </View>
      ) : !error ? (
        <Card>
          <EmptyState
            icon="⌖"
            title="The neighbourhood is getting started"
            body="There aren’t any listed services nearby just yet. Explore categories or check again soon."
            action={
              <Button
                title="Browse all services"
                onPress={() => navigation.navigate('Search')}
                variant="secondary"
              />
            }
          />
        </Card>
      ) : (
        <Button
          title="Try again"
          variant="secondary"
          onPress={refreshNearby}
        />
      )}
      {!categories.length ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Categories')}
          style={styles.allCategories}
        >
          <Text style={styles.allCategoriesText}>
            Browse all service categories ›
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  homeScroll: { paddingBottom: 20 },
  top: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 16 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greeting: {
    marginTop: 6,
    color: colors.ink,
    fontSize: 27,
    lineHeight: 33,
    fontWeight: '800',
  },
  bell: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  bellText: { color: colors.green, fontSize: 23, fontWeight: '700' },
  locationButton: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  locationPin: { color: colors.green, fontSize: 20, fontWeight: '800' },
  locationCopy: { flex: 1, gap: 2 },
  locationCaption: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  locationName: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  chevron: { color: colors.muted, fontSize: 22 },
  searchBox: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    paddingHorizontal: 13,
    gap: 8,
  },
  searchGlyph: { color: colors.green, fontSize: 24 },
  searchInput: { flex: 1, color: colors.ink, fontSize: 14, paddingVertical: 0 },
  searchAction: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.mint,
  },
  searchActionText: {
    color: colors.greenDark,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  quickCategories: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 9,
  },
  quickCategory: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
    padding: 9,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  quickCategoryIcon: { color: colors.green, fontSize: 21, fontWeight: '700' },
  quickCategoryName: { color: colors.ink, fontSize: 10, fontWeight: '700' },
  pressed: { opacity: 0.75 },
  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 3,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recenter: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
  },
  recenterText: { color: colors.green, fontSize: 11, fontWeight: '700' },
  mapWrap: {
    height: 390,
    marginHorizontal: 20,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    position: 'relative',
  },
  map: { ...StyleSheet.absoluteFill },
  mapHint: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    backgroundColor: '#ffffffed',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  mapHintText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  mapLoading: {
    position: 'absolute',
    top: 50,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.white,
    borderRadius: 18,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  mapLoadingText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  mapCount: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: colors.white,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mapCountText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  mapEmpty: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    backgroundColor: '#eaf2ecaa',
  },
  mapEmptyTitle: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 16,
    textAlign: 'center',
  },
  mapEmptyBody: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
  },
  marker: {
    width: 34,
    height: 34,
    backgroundColor: colors.greenDark,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  markerText: { color: colors.white, fontWeight: '900', fontSize: 12 },
  markerUnavailable: { backgroundColor: colors.muted },
  availableDot: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 6,
    backgroundColor: '#45b66b',
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  mapPreview: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  previewCard: { padding: 12, paddingRight: 38, gap: 10 },
  previewProvider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previewCopy: { flex: 1, gap: 3 },
  previewName: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  previewService: { color: colors.muted, fontSize: 11 },
  previewDistance: { color: colors.muted, fontSize: 10 },
  previewArrow: { color: colors.green, fontSize: 23, fontWeight: '700' },
  availability: {
    alignSelf: 'flex-start',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 10,
    fontWeight: '800',
  },
  availabilityOn: { backgroundColor: '#e5f5e9', color: '#236e3c' },
  availabilityOff: { backgroundColor: '#eef0ee', color: colors.muted },
  previewActions: { flexDirection: 'row', gap: 8 },
  previewProfileButton: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.mint,
  },
  previewProfileText: { color: colors.greenDark, fontSize: 12, fontWeight: '800' },
  previewServiceButton: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.green,
  },
  previewServiceButtonText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  previewClose: {
    position: 'absolute',
    right: 7,
    top: 7,
    width: 28,
    height: 28,
    borderRadius: 15,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCloseText: { color: colors.ink, fontSize: 20, lineHeight: 23 },
  serviceHeader: {
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 12,
  },
  serviceList: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
  loading: { paddingVertical: 24 },
  allCategories: { alignSelf: 'center', padding: 14 },
  allCategoriesText: { color: colors.green, fontWeight: '700', fontSize: 13 },
});
