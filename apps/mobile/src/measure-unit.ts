import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { MeasureUnit } from '@hijabigift/utils';

const KEY = 'hg_measure_unit';
const listeners = new Set<(unit: MeasureUnit) => void>();
let current: MeasureUnit = 'cm';

async function readStored(): Promise<MeasureUnit> {
  try {
    const stored =
      Platform.OS === 'web'
        ? globalThis.localStorage?.getItem(KEY)
        : await SecureStore.getItemAsync(KEY);
    return stored === 'in' ? 'in' : 'cm';
  } catch {
    return 'cm';
  }
}

async function writeStored(unit: MeasureUnit) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, unit);
    else await SecureStore.setItemAsync(KEY, unit);
  } catch {
    // Preference is optional; keep the in-memory unit.
  }
}

export function useMeasureUnit() {
  const [unit, setUnitState] = useState<MeasureUnit>(current);

  useEffect(() => {
    listeners.add(setUnitState);
    void readStored().then((stored) => {
      current = stored;
      setUnitState(stored);
    });
    return () => {
      listeners.delete(setUnitState);
    };
  }, []);

  function setUnit(next: MeasureUnit) {
    current = next;
    for (const listener of listeners) listener(next);
    void writeStored(next);
  }

  return { unit, setUnit };
}
