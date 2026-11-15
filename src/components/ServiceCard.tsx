import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Service } from '../types';
import { Avatar, colors, Rating } from './ui';

export default function ServiceCard({
  service,
  onPress,
}: {
  service: Service;
  onPress: () => void;
}) {
  const providerName =
    service.provider.business_name ?? service.provider.name ?? 'Local professional';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${service.name} by ${providerName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.art}>
        <Text style={styles.artEmoji}>
          {service.category.icon || '✦'}
        </Text>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{service.category.name}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text numberOfLines={1} style={styles.name}>
          {service.name}
        </Text>
        <View style={styles.provider}>
          <Avatar
            name={providerName}
            uri={service.provider.avatar_url}
            size={28}
          />
          <Text numberOfLines={1} style={styles.providerName}>
            {providerName}
          </Text>
          {service.provider.is_verified ? (
            <Text style={styles.verified} accessibilityLabel="Verified provider">
              ✓
            </Text>
          ) : null}
        </View>
        <View style={styles.footer}>
          <Rating
            value={service.provider.rating}
            count={service.provider.review_count}
          />
          <Text style={styles.price}>
            {service.price_type === 'quote'
              ? 'Get a quote'
              : `From ₦${Number(service.price_from ?? 0).toLocaleString('en-NG')}`}
          </Text>
        </View>
        {service.provider.distance_km !== undefined &&
        service.provider.distance_km !== null ? (
          <Text style={styles.distance}>
            {service.provider.distance_km.toFixed(1)} km away
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    backgroundColor: colors.white,
    borderRadius: 18,
    borderColor: colors.line,
    borderWidth: 1,
  },
  pressed: { opacity: 0.78 },
  art: {
    height: 110,
    backgroundColor: '#eaf2ec',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  artEmoji: { color: colors.green, fontSize: 34, fontWeight: '700' },
  categoryBadge: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: '#ffffffdd',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  categoryText: { color: colors.greenDark, fontSize: 10, fontWeight: '800' },
  body: { padding: 13, gap: 9 },
  name: { color: colors.ink, fontWeight: '800', fontSize: 15 },
  provider: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  providerName: { flex: 1, color: colors.muted, fontSize: 12 },
  verified: { color: colors.green, fontWeight: '900' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  price: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  distance: { color: colors.muted, fontSize: 11 },
});
