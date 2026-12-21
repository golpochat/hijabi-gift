import { Image, Pressable, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { priceTaxSuffix } from '@hijabigift/config';
import { formatEur, mediaUrl } from './api';
import { theme } from './theme';

export type ProductCard = {
  id: string;
  slug: string;
  title: string;
  images: { url: string; alt: string }[];
  variants: { priceCents: number; available: number }[];
  comingSoon?: boolean;
};

export function ProductRow({ item }: { item: ProductCard }) {
  const comingSoon = Boolean(item.comingSoon);
  const soldOut = !comingSoon && !item.variants.some((row) => row.available > 0);
  const prices = item.variants.map((row) => row.priceCents);
  const price = prices.length ? Math.min(...prices) : 0;
  const image = item.images[0];
  return (
    <Link href={`/product/${item.slug}`} asChild>
      <Pressable style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: theme.line, flexDirection: 'row', gap: 12 }}>
        {image ? (
          <View>
            <Image source={{ uri: mediaUrl(image.url) }} style={{ width: 72, height: 96, borderRadius: 8 }} />
            {comingSoon ? (
              <View style={{ position: 'absolute', left: 4, top: 4, backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ color: theme.cream, fontSize: 10 }}>Soon</Text>
              </View>
            ) : soldOut ? (
              <View style={{ position: 'absolute', left: 4, top: 4, backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ color: theme.cream, fontSize: 10 }}>Sold out</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={{ width: 72, height: 96, borderRadius: 8, backgroundColor: theme.line }} />
        )}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text>{item.title}</Text>
          <Text>{comingSoon ? 'Coming soon' : soldOut ? 'Sold out' : `${formatEur(price)}${priceTaxSuffix()}`}</Text>
        </View>
      </Pressable>
    </Link>
  );
}
