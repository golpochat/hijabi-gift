const FORMATS = ['code_128', 'qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_39'] as const;

let prepared: Promise<void> | null = null;

async function prepareReader() {
  if (!prepared) {
    prepared = import('barcode-detector/ponyfill').then(async ({ prepareZXingModule }) => {
      await prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? '/zxing_reader.wasm' : `${prefix}${path}`),
        },
      });
    });
  }
  return prepared;
}

export async function createBarcodeDetector() {
  await prepareReader();
  const { BarcodeDetector } = await import('barcode-detector/ponyfill');
  return new BarcodeDetector({ formats: [...FORMATS] });
}
