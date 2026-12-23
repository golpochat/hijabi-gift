import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { BRAND } from '@hijabigift/config';
import {
  SIZE_GUIDE_GUIDANCE,
  SIZE_GUIDE_INTRO,
  SIZE_GUIDE_MEASURE_TILES,
  findSizeChart,
  formatChartCell,
  sizeGuideReturnsCopy,
  starterSizeCharts,
  type SizeChartAudience,
  type SizeChartDto,
} from '@hijabigift/utils';
import { api } from '../src/api';
import { useMeasureUnit } from '../src/measure-unit';
import { theme } from '../src/theme';

const heading = { fontSize: 18, marginTop: 4 };
const muted = { color: theme.muted, fontSize: 13 };
const row = { flexDirection: 'row' as const, gap: 8, paddingVertical: 6 };
const cell = { flex: 1, fontSize: 13 };
const headCell = { flex: 1, fontSize: 12, color: theme.muted };

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderWidth: 1,
        borderColor: active ? theme.primary : theme.line,
        backgroundColor: active ? theme.selected : theme.white,
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}
    >
      <Text>{label}</Text>
    </Pressable>
  );
}

export default function SizeGuide() {
  const [charts, setCharts] = useState<SizeChartDto[]>(starterSizeCharts());
  const [audience, setAudience] = useState<SizeChartAudience>('ADULT');
  const [category, setCategory] = useState('abayas');
  const { unit, setUnit } = useMeasureUnit();
  const visible = charts.filter((chart) => chart.audience === audience);
  const selected = findSizeChart(visible, category, audience) ?? visible[0] ?? null;

  useEffect(() => {
    api<SizeChartDto[]>('/catalog/size-charts')
      .then((payload) => {
        if (Array.isArray(payload) && payload.length) setCharts(payload);
      })
      .catch(() => undefined);
  }, []);

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 24 }}>Size guide</Text>
      <Text>{SIZE_GUIDE_INTRO}</Text>
      <Text>{SIZE_GUIDE_GUIDANCE}</Text>
      <Text style={heading}>How to measure</Text>
      <Image
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        source={require('../assets/how-to-measure.jpg')}
        style={{ width: '100%', height: 360 }}
        resizeMode="contain"
        accessibilityLabel="Measuring guide: garment length, height, bust, hip, and sleeve"
      />
      {SIZE_GUIDE_MEASURE_TILES.map((tile) => (
        <Text key={tile.id}>
          {tile.number}. {tile.title}: {tile.body}
        </Text>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['ADULT', 'KIDS'] as SizeChartAudience[])
          .filter((item) => charts.some((chart) => chart.audience === item))
          .map((item) => (
            <Chip key={item} label={item === 'KIDS' ? 'Kids' : 'Adult'} active={audience === item} onPress={() => setAudience(item)} />
          ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {visible.map((chart) => (
          <Chip
            key={`${chart.categorySlug}-${chart.audience}`}
            label={chart.title}
            active={selected?.categorySlug === chart.categorySlug}
            onPress={() => setCategory(chart.categorySlug)}
          />
        ))}
      </View>
      {selected ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text style={heading}>{selected.title}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip label="cm" active={unit === 'cm'} onPress={() => setUnit('cm')} />
              <Chip label="in" active={unit === 'in'} onPress={() => setUnit('in')} />
            </View>
          </View>
          {selected.intro ? <Text style={muted}>{selected.intro}</Text> : null}
          <View style={row}>
            <Text style={headCell}>Size</Text>
            {selected.columns.map((column) => (
              <Text key={column.key} style={headCell}>
                {column.label}
              </Text>
            ))}
          </View>
          {selected.rows.map((item) => (
            <View key={item.size} style={row}>
              <Text style={cell}>{item.size}</Text>
              {selected.columns.map((column) => (
                <Text key={column.key} style={cell}>
                  {formatChartCell(column, item.values[column.key], unit)}
                </Text>
              ))}
            </View>
          ))}
        </>
      ) : null}
      <Text>{sizeGuideReturnsCopy(BRAND.city, BRAND.returnDays)}</Text>
    </ScrollView>
  );
}
