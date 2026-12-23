import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Dimensions, Image, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import {
  catalogSizeLabel,
  imagesForSelectedColor,
  chartHint,
  findSizeChart,
  selectedChartCopy,
  starterSizeCharts,
  type SizeChartDto,
  uniqueColors,
  uniqueSizes,
} from '@hijabigift/utils';
import { BRAND, priceTaxSuffix } from '@hijabigift/config';
import { api, formatEur, mediaUrl } from '../../src/api';
import { addToBag } from '../../src/cart';
import { useMeasureUnit } from '../../src/measure-unit';
import { getAccessToken } from '../../src/session';
import { theme } from '../../src/theme';

const SITE = (Constants.expoConfig?.extra?.siteUrl as string | undefined) ?? 'https://hijabigift.com';

type Variant = {
  id: string;
  sku: string;
  size: string;
  color: string;
  priceCents: number;
  available: number;
  preorderLimit?: number;
};

type Product = {
  id: string;
  title: string;
  description: string;
  categorySlug?: string;
  audience?: 'ADULT' | 'KIDS';
  images: { url: string; alt: string; color?: string | null }[];
  variants: Variant[];
  reviews?: { rating: number; body: string; user: { name: string } }[];
  ratingAvg?: number;
  ratingCount?: number;
  comingSoon?: boolean;
  releaseAt?: string | null;
  slug?: string;
};

function Chip({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? theme.primary : theme.line,
        backgroundColor: selected ? theme.selected : theme.white,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text>{label}</Text>
    </Pressable>
  );
}

export default function Pdp() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [msg, setMsg] = useState('');
  const [saved, setSaved] = useState(false);
  const [email, setEmail] = useState('');
  const [photo, setPhoto] = useState(0);
  const { unit, setUnit } = useMeasureUnit();
  const [charts, setCharts] = useState<SizeChartDto[]>(starterSizeCharts());
  const width = Dimensions.get('window').width - 48;

  useEffect(() => {
    if (!slug) return;
    api<Product>(`/catalog/products/${slug}`)
      .then((row) => {
        setProduct(row);
        const first = row.variants.find((v) => v.available > 0) ?? row.variants[0];
        setSize(first?.size ?? '');
        setColor(first?.color ?? '');
      })
      .catch(() => null);
    api<SizeChartDto[]>('/catalog/size-charts')
      .then((payload) => {
        if (Array.isArray(payload) && payload.length) setCharts(payload);
      })
      .catch(() => undefined);
  }, [slug]);

  const sizes = useMemo(() => (product ? uniqueSizes(product.variants) : []), [product]);
  const colors = useMemo(
    () => (product ? uniqueColors(product.variants.filter((row) => row.size === size)) : []),
    [product, size],
  );
  const selected = product?.variants.find((row) => row.size === size && row.color === color);
  const soldOut = !selected || selected.available < 1;
  const images = imagesForSelectedColor(product?.images ?? [], color);
  const canPreorder = Boolean(product?.comingSoon && selected && selected.available > 0);

  if (!product) return <Text style={{ padding: 24 }}>Loading…</Text>;
  const url = `${SITE.replace(/\/$/, '')}/product/${slug}`;

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      {images.length ? (
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
              setPhoto(Math.min(images.length - 1, Math.max(0, next)));
            }}
          >
            {images.map((image) => (
              <Image
                key={image.url}
                source={{ uri: mediaUrl(image.url) }}
                style={{ width, height: 360, borderRadius: 16 }}
              />
            ))}
          </ScrollView>
          {images.length > 1 ? (
            <Text style={{ textAlign: 'center', marginTop: 8 }}>
              {photo + 1} / {images.length}
            </Text>
          ) : null}
          {product.comingSoon ? (
            <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: theme.cream, fontSize: 13 }}>Coming soon</Text>
            </View>
          ) : soldOut ? (
            <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: theme.cream, fontSize: 13 }}>Sold out</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 28, flex: 1 }}>{product.title}</Text>
        <Pressable
          onPress={async () => {
            if (!getAccessToken()) {
              setMsg('Sign in to save a wishlist.');
              return;
            }
            try {
              await api(`/account/wishlist/${product.id}`, undefined, { method: saved ? 'DELETE' : 'POST' });
              setSaved(!saved);
            } catch {
              setMsg('Could not update wishlist.');
            }
          }}
          style={{ padding: 8 }}
        >
          <Text>{saved ? '♥' : '♡'}</Text>
        </Pressable>
      </View>
      <Text>{product.description}</Text>
      <Text style={{ fontSize: 18 }}>{formatEur(selected?.priceCents ?? 0)}{priceTaxSuffix()}</Text>
      {sizes.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {sizes.map((item) => {
            const available = product.variants.some((row) => row.size === item && row.available > 0);
            const label = catalogSizeLabel(item);
            return (
              <Chip
                key={item}
                label={available ? label : `${label} · sold out`}
                selected={size === item}
                disabled={!available && !product.comingSoon}
                onPress={() => {
                  setSize(item);
                  const next = product.variants.filter((row) => row.size === item);
                  const keep = next.find((row) => row.color === color && row.available > 0);
                  setColor(keep?.color ?? next.find((row) => row.available > 0)?.color ?? next[0]?.color ?? '');
                }}
              />
            );
          })}
        </View>
      ) : null}
      {colors.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {colors.map((item) => {
            const row = product.variants.find((variant) => variant.size === size && variant.color === item);
            const available = (row?.available ?? 0) > 0;
            return (
              <Chip
                key={item}
                label={available ? item : `${item} · sold out`}
                selected={color === item}
                onPress={() => {
                  setColor(item);
                  setPhoto(0);
                }}
              />
            );
          })}
        </View>
      ) : null}
      {product.comingSoon ? (
        <View style={{ gap: 8 }}>
          <Text>
            Pay now to reserve this size. It ships or is ready for collection on the expected date. Notify-me is a queue
            place only.
          </Text>
          <Text>
            {canPreorder
              ? `${selected?.available ?? 0} pre-order places left · SKU ${selected?.sku ?? '—'}`
              : 'This size is fully reserved or not open for pre-order.'}
          </Text>
          <Pressable
            disabled={!canPreorder}
            onPress={async () => {
              if (!selected || !canPreorder) return;
              try {
                await addToBag(selected.id, 1);
                setMsg('Reserved as a pre-order.');
              } catch {
                setMsg('Could not reserve that pre-order.');
              }
            }}
            style={{ backgroundColor: theme.primary, padding: 14, borderRadius: 999, opacity: canPreorder ? 1 : 0.5 }}
          >
            <Text style={{ color: theme.cream, textAlign: 'center' }}>{canPreorder ? 'Pre-order and reserve' : 'Fully reserved'}</Text>
          </Pressable>
          <Text>Leave your email for this size. You stay in the queue, with no hold.</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            style={{ borderWidth: 1, borderColor: theme.primary, borderRadius: 12, padding: 12 }}
          />
          <Pressable
            onPress={async () => {
              if (!selected) return;
              try {
                await api(`/catalog/products/${slug}/notify`, undefined, {
                  method: 'POST',
                  body: JSON.stringify({ email, variantId: selected.id }),
                });
                setMsg('You are on the queue for this size. That is not a hold.');
                setEmail('');
              } catch {
                setMsg('Could not save that email.');
              }
            }}
            style={{ borderColor: theme.primary, borderWidth: 1, padding: 14, borderRadius: 999 }}
          >
            <Text style={{ color: theme.primary, textAlign: 'center' }}>Notify me</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text>
            {soldOut ? 'This combination is sold out.' : `${selected?.available ?? 0} in Dublin · SKU ${selected?.sku ?? '—'}`}
          </Text>
          {selectedChartCopy(findSizeChart(charts, product.categorySlug, product.audience ?? 'ADULT'), size, unit) ? (
            <Text>{selectedChartCopy(findSizeChart(charts, product.categorySlug, product.audience ?? 'ADULT'), size, unit)}</Text>
          ) : null}
          {findSizeChart(charts, product.categorySlug, product.audience ?? 'ADULT') ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setUnit('cm')}>
                <Text style={{ color: unit === 'cm' ? theme.primary : theme.muted }}>cm</Text>
              </Pressable>
              <Pressable onPress={() => setUnit('in')}>
                <Text style={{ color: unit === 'in' ? theme.primary : theme.muted }}>in</Text>
              </Pressable>
            </View>
          ) : null}
          <Text>{chartHint(findSizeChart(charts, product.categorySlug, product.audience ?? 'ADULT'), BRAND.returnDays)}</Text>
          <Pressable onPress={() => router.push('/size-guide')}>
            <Text style={{ textDecorationLine: 'underline' }}>Full size guide</Text>
          </Pressable>
          <Pressable
            disabled={soldOut}
            onPress={async () => {
              if (!selected || soldOut) return;
              try {
                await addToBag(selected.id, 1);
                setMsg('Reserved in your bag.');
              } catch (err) {
                const text = err instanceof Error ? err.message : '';
                setMsg(text.includes('customer account') ? 'Only a customer account can add to cart.' : 'Could not add that piece. Try another size or colour.');
              }
            }}
            style={{ backgroundColor: theme.primary, padding: 14, borderRadius: 999, opacity: soldOut ? 0.5 : 1 }}
          >
            <Text style={{ color: theme.cream, textAlign: 'center' }}>{soldOut ? 'Sold out' : 'Add to cart'}</Text>
          </Pressable>
        </>
      )}
      <Pressable
        onPress={() =>
          Share.share({
            title: product.title,
            message: `${product.title} from Hijabi Gift\n${url}`,
            url,
          })
        }
        style={{ borderColor: theme.primary, borderWidth: 1, padding: 14, borderRadius: 999 }}
      >
        <Text style={{ color: theme.primary, textAlign: 'center' }}>Share</Text>
      </Pressable>
      {msg ? <Text>{msg}</Text> : null}
      {(product.reviews ?? []).length ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          <Text style={{ fontSize: 20 }}>Reviews</Text>
          {product.ratingCount ? (
            <Text>
              {product.ratingAvg?.toFixed(1)} / 5 · {product.ratingCount} review{product.ratingCount === 1 ? '' : 's'}
            </Text>
          ) : null}
          {product.reviews?.map((review, index) => (
            <View key={`${review.user.name}-${index}`}>
              <Text>
                {review.user.name} · {review.rating}/5
              </Text>
              <Text>{review.body}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text>No reviews yet.</Text>
      )}
    </ScrollView>
  );
}
