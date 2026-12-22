import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { api, serializeApiError } from '../api';
import ServiceCard from '../components/ServiceCard';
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
  Rating,
  Screen,
  SectionTitle,
} from '../components/ui';
import type {
  RootStackParamList,
  Review,
  Service,
  ServiceCategory,
} from '../types';
import { useApp } from '../context';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function SearchScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Search'>>();
  const { location, setLocation } = useApp();
  const [query, setQuery] = useState(route.params?.query ?? '');
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [sortBy, setSortBy] = useState<
    'relevance' | 'nearby' | 'rating' | 'price'
  >('relevance');
  const [searchFocused, setSearchFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [retrySearch, setRetrySearch] = useState(0);
  const [retryCategories, setRetryCategories] = useState(0);
  const requestId = useRef(0);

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
    }, [retryCategories]),
  );

  useEffect(() => {
    setQuery(route.params?.query ?? '');
    setCategoryId(undefined);
  }, [route.params?.query]);

  useEffect(() => {
    const currentRequestId = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await api.services({
          search: query.trim() || undefined,
          category_id: categoryId,
          latitude: location?.latitude,
          longitude: location?.longitude,
          radius_km: location ? 25 : undefined,
        });
        if (currentRequestId === requestId.current) {
          setServices(response.data);
        }
      } catch (searchError) {
        if (currentRequestId === requestId.current) {
          setError(serializeApiError(searchError));
          setServices([]);
        }
      } finally {
        if (currentRequestId === requestId.current) {
          setLoading(false);
        }
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [categoryId, location, query, retrySearch]);

  const suggestions = (() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery || !searchFocused) {
      return [];
    }
    const categorySuggestions = categories
      .filter(
        (category) =>
          category.name.toLocaleLowerCase().includes(normalizedQuery) ||
          category.description?.toLocaleLowerCase().includes(normalizedQuery),
      )
      .slice(0, 4)
      .map((category) => ({
        key: `category-${category.id}`,
        label: category.name,
        category,
      }));
    const serviceSuggestions = services
      .filter(
        (service) =>
          service.name.toLocaleLowerCase().includes(normalizedQuery) &&
          !categorySuggestions.some(
            (suggestion) =>
              suggestion.label.toLocaleLowerCase() ===
              service.name.toLocaleLowerCase(),
          ),
      )
      .slice(0, 4)
      .map((service) => ({
        key: `service-${service.id}`,
        label: service.name,
        service,
      }));
    return [...categorySuggestions, ...serviceSuggestions].slice(0, 5);
  })();

  const sortedServices = [...services].sort((first, second) => {
    if (sortBy === 'nearby') {
      return (
        (first.provider.distance_km ?? Number.POSITIVE_INFINITY) -
        (second.provider.distance_km ?? Number.POSITIVE_INFINITY)
      );
    }
    if (sortBy === 'rating') {
      return (
        (second.provider.rating ?? -1) - (first.provider.rating ?? -1) ||
        (second.provider.review_count ?? 0) -
          (first.provider.review_count ?? 0)
      );
    }
    if (sortBy === 'price') {
      return (
        (first.price_from ?? Number.POSITIVE_INFINITY) -
        (second.price_from ?? Number.POSITIVE_INFINITY)
      );
    }
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const relevance = (service: Service) => {
      if (!normalizedQuery) {
        return 0;
      }
      const name = service.name.toLocaleLowerCase();
      const categoryName = service.category.name.toLocaleLowerCase();
      if (name === normalizedQuery) {
        return 0;
      }
      if (name.startsWith(normalizedQuery)) {
        return 1;
      }
      if (name.includes(normalizedQuery)) {
        return 2;
      }
      if (categoryName.includes(normalizedQuery)) {
        return 3;
      }
      return 4;
    };
    return relevance(first) - relevance(second);
  });

  const sortOptions: Array<{
    id: 'relevance' | 'nearby' | 'rating' | 'price';
    label: string;
  }> = [
    { id: 'relevance', label: 'Best match' },
    { id: 'nearby', label: 'Nearest' },
    { id: 'rating', label: 'Top rated' },
    { id: 'price', label: 'Lowest price' },
  ];

  useEffect(() => {
    if (!location && sortBy === 'nearby') {
      setSortBy('relevance');
    }
  }, [location, sortBy]);

  return (
    <Screen>
      <View style={styles.searchTop}>
        <Text style={styles.searchGlyph}>⌕</Text>
        <TextInput
          accessibilityLabel="Search services and categories"
          autoFocus
          onChangeText={setQuery}
          onFocus={() => setSearchFocused(true)}
          onSubmitEditing={() => {
            setQuery((value) => value.trim());
            setSearchFocused(false);
          }}
          placeholder="Electricians, plumbers, cleaners…"
          placeholderTextColor="#87918a"
          returnKeyType="search"
          style={styles.searchInput}
          value={query}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={query ? 'Clear search' : 'Search'}
          onPress={() => setQuery('')}
          style={styles.clearButton}
        >
          <Text style={styles.clearText}>{query ? '×' : ' '}</Text>
        </Pressable>
      </View>
      {suggestions.length ? (
        <View accessibilityLabel="Search suggestions" style={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <Pressable
              accessibilityRole="button"
              key={suggestion.key}
              onPress={() => {
                if ('category' in suggestion) {
                  setCategoryId(suggestion.category.id);
                  setQuery(suggestion.category.name);
                  setSearchFocused(false);
                } else {
                  setQuery(suggestion.service.name);
                  setSearchFocused(false);
                }
              }}
              style={styles.suggestion}
            >
              <Text style={styles.suggestionGlyph}>
                {'category' in suggestion ? suggestion.category.icon ?? '⌕' : '⌕'}
              </Text>
              <Text style={styles.suggestionText}>{suggestion.label}</Text>
              <Text style={styles.suggestionMeta}>
                {'category' in suggestion ? 'Category' : 'Service'}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Heading subtitle="Browse real services offered by verified local professionals.">
        Search services
      </Heading>
      <View style={styles.locationRow}>
        <View style={styles.locationSummary}>
          <Text style={styles.locationSummaryTitle}>
            {location ? 'NEARBY SEARCH' : 'SEARCH AREA'}
          </Text>
          <Text numberOfLines={1} style={styles.locationSummaryDetail}>
            {location
              ? `Within 25 km of ${location.label}`
              : 'All areas · Set a location for nearby results'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={location ? 'Change search location' : 'Choose search location'}
          onPress={() => navigation.navigate('LocationPicker')}
          style={styles.locationChange}
        >
          <Text style={styles.locationChangeText}>
            {location ? 'Change' : 'Set'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.categoryHeader}>
        <SectionTitle title="Categories" />
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Categories')}
        >
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>
      {categoryError ? (
        <>
          <InlineNotice kind="error" message={categoryError} />
          <Button
            title="Retry loading categories"
            variant="secondary"
            onPress={() => setRetryCategories((current) => current + 1)}
          />
        </>
      ) : null}
      <ScrollView
        horizontal
        contentContainerStyle={styles.categoryFilters}
        showsHorizontalScrollIndicator={false}
      >
        <FilterChip
          label="All"
          selected={categoryId === undefined}
          onPress={() => setCategoryId(undefined)}
        />
        {categories.map((category) => (
          <FilterChip
            key={category.id}
            label={category.name}
            selected={categoryId === category.id}
            onPress={() => {
              setSearchFocused(false);
              setCategoryId((current) =>
                current === category.id ? undefined : category.id,
              );
              setQuery('');
            }}
          />
        ))}
      </ScrollView>
      <View style={styles.sortHeader}>
        <SectionTitle title="Results" />
        <Text style={styles.resultCount}>
          {loading ? 'Updating…' : `${services.length} found`}
        </Text>
      </View>
      <ScrollView
        horizontal
        contentContainerStyle={styles.sortFilters}
        showsHorizontalScrollIndicator={false}
      >
        {sortOptions.map((option) => (
          <FilterChip
            key={option.id}
            label={option.label}
            selected={sortBy === option.id}
            onPress={() => setSortBy(option.id)}
            disabled={option.id === 'nearby' && !location}
          />
        ))}
      </ScrollView>
      {error ? (
        <>
          <InlineNotice kind="error" message={error} />
          <Button
            title="Try search again"
            variant="secondary"
            onPress={() => setRetrySearch((current) => current + 1)}
          />
        </>
      ) : null}
      {loading ? (
        <View accessibilityLiveRegion="polite" style={styles.loadingState}>
          <Text style={styles.stateText}>Searching available services…</Text>
        </View>
      ) : sortedServices.length ? (
        <View style={styles.serviceList}>
          {sortedServices.map((service) => (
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
        <EmptyState
          icon="search"
          title={query || categoryId ? 'No services found here' : 'What do you need help with?'}
          body={
            location
              ? 'Try another service or category, or expand beyond the 25 km nearby search by clearing your location.'
              : query || categoryId
                ? 'Try a different service or category. You can also choose a location to search nearby.'
                : 'Search services such as electricians, plumbers, cleaners, mechanics or barbers.'
          }
          action={
            location ? (
              <Button
                title="Search all areas"
                variant="secondary"
                onPress={() => void setLocation(null)}
              />
            ) : query || categoryId ? (
              <Button
                title="Browse categories"
                variant="secondary"
                onPress={() => navigation.navigate('Categories')}
              />
            ) : undefined
          }
        />
      ) : null}
    </Screen>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.filterChip,
        selected && styles.filterChipSelected,
        disabled && styles.filterChipDisabled,
      ]}
    >
      <Text
        style={[
          styles.filterChipText,
          selected && styles.filterChipTextSelected,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function CategoriesScreen() {
  const navigation = useNavigation<Navigation>();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.categories();
      setCategories(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <Screen>
      <Heading subtitle="Explore trusted help by the job you need done.">
        All services
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {loading ? (
        <Text style={styles.stateText}>Loading categories…</Text>
      ) : categories.length ? (
        <View style={styles.categoryGrid}>
          {categories.map((category, index) => (
            <Pressable
              accessibilityRole="button"
              key={category.id}
              onPress={() =>
                navigation.navigate('Category', {
                  categoryId: category.id,
                  title: category.name,
                })
              }
              style={({ pressed }) => [
                styles.categoryCard,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.categoryIcon}>
                {category.icon ?? ['⌁', '✿', 'ϟ', '✦'][index % 4]}
              </Text>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryCount}>
                {category.services_count ?? 0} services
              </Text>
            </Pressable>
          ))}
        </View>
      ) : !error ? (
        <EmptyState
          icon="star"
          title="Categories are on their way"
          body="Check again soon as local professionals join Neybor."
        />
      ) : (
        <Button title="Try again" onPress={() => void load()} />
      )}
    </Screen>
  );
}

export function CategoryScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Category'>>();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.services({ category_id: route.params.categoryId });
      setServices(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [route.params.categoryId]);

  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <Screen>
      <Heading subtitle={`Available professionals for ${route.params.title.toLowerCase()}.`}>
        {route.params.title}
      </Heading>
      {error ? <InlineNotice kind="error" message={error} /> : null}
      {loading ? (
        <Text style={styles.stateText}>Finding services…</Text>
      ) : services.length ? (
        <View style={styles.serviceList}>
          {services.map((service) => (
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
        <EmptyState
          title={`No ${route.params.title.toLowerCase()} services nearby yet`}
          body="Try another category or check back as more professionals join."
          action={
            <Button
              title="Explore categories"
              variant="secondary"
              onPress={() => navigation.navigate('Categories')}
            />
          }
        />
      ) : (
        <Button title="Try again" onPress={() => void load()} />
      )}
    </Screen>
  );
}

export function ServiceDetailScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Service'>>();
  const [service, setService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.service(route.params.serviceId);
      setService(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [route.params.serviceId]);

  useFocusEffect(useCallback(() => void load(), [load]));

  if (loading) {
    return <Screen><Text style={styles.stateText}>Loading service…</Text></Screen>;
  }
  if (error || !service) {
    return (
      <Screen>
        <InlineNotice kind="error" message={error || 'Service not found.'} />
        <Button title="Try again" onPress={() => void load()} />
      </Screen>
    );
  }

  const providerName =
    service.provider.business_name ?? service.provider.name;
  const price =
    service.price_type === 'quote'
      ? 'Request a quote'
      : `From ₦${Number(service.price_from ?? 0).toLocaleString('en-NG')}${service.price_type === 'hourly' ? ' / hour' : ''}`;

  return (
    <Screen style={styles.detailScreen}>
      <View style={styles.serviceHero}>
        <Text style={styles.serviceHeroIcon}>{service.category.icon ?? '✦'}</Text>
        <Text style={styles.serviceHeroCategory}>{service.category.name}</Text>
      </View>
      <View style={styles.detailTitleRow}>
        <View style={styles.detailTitleCopy}>
          <Heading>{service.name}</Heading>
          <Text style={styles.price}>{price}</Text>
        </View>
        <Rating
          value={service.provider.rating}
          count={service.provider.review_count}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          navigation.navigate('Provider', { providerId: service.provider.id })
        }
      >
        <Card>
          <View style={styles.providerCard}>
            <Avatar
              name={providerName}
              uri={service.provider.avatar_url}
              size={54}
            />
            <View style={styles.providerDetails}>
              <Text style={styles.providerName}>{providerName}</Text>
              <Text style={styles.providerMeta}>
                {service.provider.location_name ?? 'Local professional'}
              </Text>
              {service.provider.is_verified ? (
                <Text style={styles.verified}>✓ Neybor verified</Text>
              ) : null}
            </View>
            <Text style={styles.arrow}>›</Text>
          </View>
        </Card>
      </Pressable>
      <View style={styles.detailSection}>
        <SectionTitle title="About this service" />
        <Text style={styles.bodyText}>{service.description}</Text>
      </View>
      <View style={styles.detailSection}>
        <SectionTitle title="What to expect" />
        <Text style={styles.bullet}>• Agree on the details before work begins</Text>
        <Text style={styles.bullet}>• Follow service progress from your bookings</Text>
        <Text style={styles.bullet}>• Pay directly with your provider after service</Text>
      </View>
      <Button
        title="Request this service"
        disabled={!service.is_available}
        onPress={() => navigation.navigate('Request', { serviceId: service.id })}
      />
      {!service.is_available ? (
        <InlineNotice message="This service is currently unavailable." />
      ) : null}
    </Screen>
  );
}

export function ProviderProfileScreen() {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Provider'>>();
  const [profile, setProfile] = useState<{
    provider: Service['provider'] & { services: Service[] };
    reviews: Review[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.provider(route.params.providerId);
      setProfile(response.data);
    } catch (loadError) {
      setError(serializeApiError(loadError));
    } finally {
      setLoading(false);
    }
  }, [route.params.providerId]);

  useFocusEffect(useCallback(() => void load(), [load]));

  if (loading) {
    return <Screen><Text style={styles.stateText}>Loading profile…</Text></Screen>;
  }
  if (error || !profile) {
    return (
      <Screen>
        <InlineNotice kind="error" message={error || 'Provider not found.'} />
        <Button title="Try again" onPress={() => void load()} />
      </Screen>
    );
  }

  const provider = profile.provider;
  const name = provider.business_name ?? provider.name;

  return (
    <Screen>
      <View style={styles.profileHero}>
        <Avatar name={name} uri={provider.avatar_url} size={86} />
        <Text style={styles.profileName}>{name}</Text>
        {provider.is_verified ? (
          <Text style={styles.verified}>✓ Neybor verified</Text>
        ) : null}
        <Rating value={provider.rating} count={provider.review_count} />
        {provider.location_name ? (
          <Text style={styles.providerMeta}>{provider.location_name}</Text>
        ) : null}
      </View>
      <Card>
        <Text style={styles.bodyText}>
          {provider.bio || 'This professional is building their Neybor profile.'}
        </Text>
      </Card>
      {provider.skills?.length ? (
        <View style={styles.detailSection}>
          <SectionTitle title="Skills" />
          <Text style={styles.bodyText}>{provider.skills.join(' · ')}</Text>
        </View>
      ) : null}
      {provider.portfolio?.length ? (
        <View style={styles.detailSection}>
          <SectionTitle title="Recent work" />
          <View style={styles.portfolioGrid}>
            {provider.portfolio.map((item) => (
              <View key={item.id} style={styles.portfolioItem}>
                <Image source={{ uri: item.image_url }} style={styles.portfolioImage} />
                {item.caption ? <Text style={styles.providerMeta}>{item.caption}</Text> : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.detailSection}>
        <SectionTitle title="Services" />
        {provider.services.length ? (
          provider.services.map((service) => (
            <Pressable
              accessibilityRole="button"
              key={service.id}
              onPress={() => navigation.navigate('Service', { serviceId: service.id })}
              style={styles.providerService}
            >
              <View style={styles.providerServiceCopy}>
                <Text style={styles.providerServiceName}>{service.name}</Text>
                <Text style={styles.providerMeta}>{service.category.name}</Text>
              </View>
              <Text style={styles.price}>
                {service.price_type === 'quote'
                  ? 'Get a quote'
                  : `₦${Number(service.price_from ?? 0).toLocaleString('en-NG')}`}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.bodyText}>No services listed at the moment.</Text>
        )}
      </View>
      <View style={styles.detailSection}>
        <SectionTitle title={`Reviews (${profile.reviews.length})`} />
        {profile.reviews.length ? (
          profile.reviews.map((review) => (
            <View key={review.id} style={styles.review}>
              <View style={styles.reviewTop}>
                <Text style={styles.reviewName}>{review.customer_name}</Text>
                <Rating value={review.rating} />
              </View>
              {review.comment ? (
                <Text style={styles.bodyText}>{review.comment}</Text>
              ) : null}
              <Text style={styles.dateText}>
                {new Date(review.created_at).toLocaleDateString()}
              </Text>
              <Divider />
            </View>
          ))
        ) : (
          <EmptyState
            icon="star"
            title="No reviews yet"
            body="Reviews from completed bookings will appear here."
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchTop: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 13,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchGlyph: { color: colors.green, fontSize: 23 },
  searchInput: { flex: 1, minHeight: 52, color: colors.ink, fontSize: 14 },
  clearButton: { width: 34, height: 42, alignItems: 'center', justifyContent: 'center' },
  clearText: { color: colors.green, fontSize: 24 },
  suggestions: {
    marginTop: -4,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    overflow: 'hidden',
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 45,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  suggestionGlyph: { width: 20, color: colors.green, fontSize: 17, textAlign: 'center' },
  suggestionText: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: '700' },
  suggestionMeta: { color: colors.muted, fontSize: 10 },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15,
    padding: 12,
    borderRadius: 13,
    backgroundColor: colors.mint,
  },
  locationSummary: { flex: 1, gap: 3 },
  locationSummaryTitle: { color: colors.greenDark, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  locationSummaryDetail: { color: colors.ink, fontSize: 12 },
  locationChange: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.white },
  locationChangeText: { color: colors.greenDark, fontSize: 11, fontWeight: '800' },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  seeAll: { color: colors.green, fontSize: 12, fontWeight: '700' },
  categoryFilters: { gap: 8, paddingBottom: 15 },
  sortHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  resultCount: { color: colors.muted, fontSize: 11 },
  sortFilters: { gap: 8, paddingBottom: 12 },
  filterChip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  filterChipSelected: { backgroundColor: colors.greenDark, borderColor: colors.greenDark },
  filterChipDisabled: { opacity: 0.45 },
  filterChipText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  filterChipTextSelected: { color: colors.white },
  loadingState: { minHeight: 100, justifyContent: 'center' },
  stateText: { color: colors.muted, textAlign: 'center', paddingVertical: 24 },
  serviceList: { gap: 12 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  categoryCard: { flexBasis: '47%', flexGrow: 1, minHeight: 135, borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 16, justifyContent: 'space-between' },
  pressed: { opacity: 0.75 },
  categoryIcon: { color: colors.green, fontSize: 29, fontWeight: '700' },
  categoryName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  categoryCount: { color: colors.muted, fontSize: 12 },
  detailScreen: { gap: 18 },
  serviceHero: { height: 150, borderRadius: 22, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', gap: 8 },
  serviceHeroIcon: { color: colors.green, fontSize: 48, fontWeight: '800' },
  serviceHeroCategory: { color: colors.greenDark, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  detailTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  detailTitleCopy: { flex: 1, gap: 2 },
  price: { color: colors.greenDark, fontSize: 15, fontWeight: '800' },
  providerCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  providerDetails: { flex: 1, gap: 4 },
  providerName: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  providerMeta: { color: colors.muted, fontSize: 12 },
  verified: { color: colors.green, fontSize: 11, fontWeight: '800' },
  arrow: { color: colors.muted, fontSize: 25 },
  detailSection: { gap: 12 },
  bodyText: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  bullet: { color: colors.ink, fontSize: 13, lineHeight: 20 },
  profileHero: { alignItems: 'center', paddingVertical: 12, gap: 8 },
  profileName: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  portfolioGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  portfolioItem: { width: '48%', gap: 5 },
  portfolioImage: { width: '100%', aspectRatio: 1.2, borderRadius: 12, backgroundColor: colors.mint },
  providerService: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 12 },
  providerServiceCopy: { flex: 1, gap: 3 },
  providerServiceName: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  review: { gap: 8, paddingVertical: 9 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewName: { color: colors.ink, fontWeight: '800', fontSize: 13 },
  dateText: { color: colors.muted, fontSize: 11 },
});
