export const BRAND = {
  name: 'Hijabi Gift',
  /** Public trading name. Override with LEGAL_NAME / NEXT_PUBLIC_LEGAL_NAME for the proprietor’s legal name. */
  legalName: 'Hijabi Gift',
  entityKind: 'sole_trader',
  city: 'Dublin',
  country: 'Ireland',
  currency: 'EUR',
  currencySymbol: '€',
  vatRateBps: 2300,
  vatRate: 0.23,
  supportEmail: 'hello@hijabigift.com',
  reservationMinutes: 15,
  returnDays: 14,
} as const;

function envValue(name: string) {
  if (typeof process === 'undefined' || !process.env) return '';
  return (process.env[`NEXT_PUBLIC_${name}`] || process.env[name] || '').trim();
}

function envFlag(name: string): boolean | undefined {
  const raw = envValue(name).toLowerCase();
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  return undefined;
}

/** Proprietor or trading name printed on receipts and legal pages. */
export function legalDisplayName() {
  return envValue('LEGAL_NAME') || BRAND.legalName;
}

/** Irish VAT number when Revenue has issued one. */
export function vatNumberDisplay() {
  return envValue('VAT_NUMBER');
}

/**
 * True only when you opt in (`VAT_REGISTERED=true`) or set a VAT number.
 * Unregistered sole traders must not advertise prices as VAT-inclusive.
 */
export function isVatRegistered() {
  const flag = envFlag('VAT_REGISTERED');
  if (flag !== undefined) return flag;
  return Boolean(vatNumberDisplay());
}

export function priceTaxSuffix() {
  return isVatRegistered() ? ' inc. VAT' : '';
}

export function totalIncLabel() {
  return isVatRegistered() ? 'Total inc. VAT' : 'Total';
}

export function pricesIncludeVatCopy() {
  if (!isVatRegistered()) return 'Prices are in euro.';
  return `Prices include VAT (${Math.round(BRAND.vatRate * 100)}%).`;
}

export function shopPriceBlurb() {
  return isVatRegistered()
    ? 'VAT-inclusive prices. Ireland delivery and Dublin collection.'
    : 'Prices in euro. Ireland delivery and Dublin collection.';
}

export function legalControllerLine() {
  const name = legalDisplayName();
  return `${name}, sole trader, ${BRAND.city}`;
}

/** Optional street address for the imprint (shop, studio, or home office). */
export function traderAddressDisplay() {
  return envValue('TRADER_ADDRESS');
}

/** Digits-only E.164 shop WhatsApp number. Empty until a real number is set. */
export function whatsappE164() {
  const published =
    typeof process !== 'undefined' ? (process.env.NEXT_PUBLIC_WHATSAPP_E164 || '').trim() : '';
  const digits = (published || envValue('WHATSAPP_E164')).replace(/\D/g, '');
  if (digits.length < 10 || digits === '353') return '';
  return digits;
}

export function whatsappDisplay() {
  const digits = whatsappE164();
  if (!digits) return '';
  if (digits.startsWith('353') && digits.length === 12) {
    return `+353 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  if (digits.startsWith('353') && digits.length >= 11) {
    return `+353 ${digits.slice(3)}`;
  }
  return `+${digits}`;
}

export function whatsappChatUrl() {
  const digits = whatsappE164();
  return digits ? `https://wa.me/${digits}` : '';
}

/** Lines shown on checkout and /legal/business before a distance contract. */
export function traderIdentityLines() {
  const lines = [`${legalDisplayName()}, sole trader`, traderAddressDisplay() || `${BRAND.city}, ${BRAND.country}`, BRAND.supportEmail];
  const vat = vatNumberDisplay();
  if (isVatRegistered() && vat) lines.push(`VAT ${vat}`);
  return lines;
}

export const CAMPAIGN_SEASONS = [
  { value: 'EVERYDAY', label: 'Everyday' },
  { value: 'SPRING', label: 'Spring' },
  { value: 'SUMMER', label: 'Summer' },
  { value: 'WINTER', label: 'Winter' },
  { value: 'RAMADAN', label: 'Ramadan' },
  { value: 'EID', label: 'Eid' },
] as const;

export type CampaignSeasonValue = (typeof CAMPAIGN_SEASONS)[number]['value'];

export function dublinDay(at = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Dublin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/** NIST-aligned minimum for new accounts. */
export const PASSWORD_MIN_LENGTH = 8;

export const PALETTE = {
  ink: '#2e184a',
  cream: '#f6eefb',
  primary: '#5e2c8f',
  clay: '#5e2c8f',
  line: '#e6d7f2',
  muted: '#6f6280',
  soft: '#4f4460',
  moss: '#3f4a3c',
  gold: '#c4a574',
  sage: '#8c9b82',
  rose: '#ad7e6e',
} as const;

/** Mirrors Prisma `SalesChannel`. */
export const CHANNELS = ['WEB', 'WHATSAPP', 'POS', 'MOBILE'] as const;
export type SalesChannel = (typeof CHANNELS)[number];

export const CHANNEL_LABEL: Record<SalesChannel, string> = {
  WEB: 'Web',
  WHATSAPP: 'WhatsApp',
  POS: 'Till',
  MOBILE: 'App',
};

/** Default Ireland delivery rate (VAT-inc cents). Admin can override per county. */
export const DEFAULT_COUNTY_RATE_CENTS = 595;

/** Free Ireland delivery when goods (after discount) meet this amount. */
export const DEFAULT_FREE_SHIP_OVER_CENTS = 12000;

/** Republic of Ireland — 26 counties. `code` is stored on addresses and orders. */
export const IE_COUNTIES = [
  { code: 'DUBLIN', name: 'Dublin' },
  { code: 'CARLOW', name: 'Carlow' },
  { code: 'CAVAN', name: 'Cavan' },
  { code: 'CLARE', name: 'Clare' },
  { code: 'CORK', name: 'Cork' },
  { code: 'DONEGAL', name: 'Donegal' },
  { code: 'GALWAY', name: 'Galway' },
  { code: 'KERRY', name: 'Kerry' },
  { code: 'KILDARE', name: 'Kildare' },
  { code: 'KILKENNY', name: 'Kilkenny' },
  { code: 'LAOIS', name: 'Laois' },
  { code: 'LEITRIM', name: 'Leitrim' },
  { code: 'LIMERICK', name: 'Limerick' },
  { code: 'LONGFORD', name: 'Longford' },
  { code: 'LOUTH', name: 'Louth' },
  { code: 'MAYO', name: 'Mayo' },
  { code: 'MEATH', name: 'Meath' },
  { code: 'MONAGHAN', name: 'Monaghan' },
  { code: 'OFFALY', name: 'Offaly' },
  { code: 'ROSCOMMON', name: 'Roscommon' },
  { code: 'SLIGO', name: 'Sligo' },
  { code: 'TIPPERARY', name: 'Tipperary' },
  { code: 'WATERFORD', name: 'Waterford' },
  { code: 'WESTMEATH', name: 'Westmeath' },
  { code: 'WEXFORD', name: 'Wexford' },
  { code: 'WICKLOW', name: 'Wicklow' },
] as const;

export const RETURN_POSTAGE_NOTICE =
  'Change of mind after dispatch: we refund the items. You pay return postage to us. Cancel before we ship: full refund. Faulty goods: we cover the return.';

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  CONFIRMED: 'Paid',
  PACKING: 'Packing',
  SHIPPED: 'Shipped',
  READY_FOR_COLLECTION: 'Ready to collect',
  DELIVERED: 'Delivered',
  COLLECTED: 'Collected',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

export const ORDER_ACTION_LABEL: Record<string, string> = {
  PACKING: 'Pack',
  SHIPPED: 'Mark shipped',
  READY_FOR_COLLECTION: 'Ready to collect',
  DELIVERED: 'Mark delivered',
  COLLECTED: 'Mark collected',
};

export const DELIVERY_STEPS = ['CONFIRMED', 'PACKING', 'SHIPPED', 'DELIVERED'] as const;
export const COLLECTION_STEPS = ['CONFIRMED', 'PACKING', 'READY_FOR_COLLECTION', 'COLLECTED'] as const;

/** Bump when the cookie policy text changes so the banner returns. */
export const COOKIE_POLICY_VERSION = '2026-12-24';

export const SHIP_CARRIERS = [
  {
    code: 'AN_POST',
    name: 'An Post',
    bookUrl: 'https://www.anpost.com/Post-Parcels/Click-and-Drop',
    trackUrl: (trackingNo: string) =>
      `https://www.anpost.com/Post-Parcels/Track/History?item=${encodeURIComponent(trackingNo)}`,
  },
  {
    code: 'DPD',
    name: 'DPD',
    bookUrl: 'https://www.dpd.ie/go/mydpd',
    trackUrl: (trackingNo: string) =>
      `https://www.dpd.ie/service/tracking?parcelNumber=${encodeURIComponent(trackingNo)}`,
  },
  {
    code: 'FASTWAY',
    name: 'Fastway',
    bookUrl: 'https://www.fastway.ie/',
    trackUrl: (trackingNo: string) =>
      `https://www.fastway.ie/courier-services/track-your-parcel/?l=${encodeURIComponent(trackingNo)}`,
  },
  {
    code: 'NIGHTLINE',
    name: 'Nightline',
    bookUrl: 'https://www.nightline.ie/',
    trackUrl: (trackingNo: string) =>
      `https://www.nightline.ie/tracking/${encodeURIComponent(trackingNo)}`,
  },
  { code: 'OTHER', name: 'Other', bookUrl: null, trackUrl: null },
] as const;

export function fulfilmentSteps(fulfillment?: string | null) {
  return fulfillment === 'COLLECTION' ? COLLECTION_STEPS : DELIVERY_STEPS;
}

export function nextOrderStatus(fulfillment: string | null | undefined, current: string) {
  const steps = fulfilmentSteps(fulfillment);
  const index = (steps as readonly string[]).indexOf(current);
  if (index < 0 || index >= steps.length - 1) return null;
  return steps[index + 1] ?? null;
}

export function canTransitionOrder(
  fulfillment: string | null | undefined,
  from: string,
  to: string,
) {
  return nextOrderStatus(fulfillment, from) === to;
}

export function carrierTrackUrl(carrier?: string | null, trackingNo?: string | null) {
  if (!trackingNo) return null;
  const hit = SHIP_CARRIERS.find((row) => row.code === carrier);
  return hit?.trackUrl ? hit.trackUrl(trackingNo) : null;
}

export function carrierLabel(carrier?: string | null) {
  if (!carrier) return '';
  return SHIP_CARRIERS.find((row) => row.code === carrier)?.name ?? carrier;
}

export function carrierBookUrl(carrier?: string | null) {
  if (!carrier) return null;
  return SHIP_CARRIERS.find((row) => row.code === carrier)?.bookUrl ?? null;
}

export function shipmentLabelText(input: {
  name: string;
  phone?: string | null;
  address?: {
    line1: string;
    line2?: string | null;
    city: string;
    county?: string | null;
    eircode?: string | null;
  } | null;
}) {
  const lines = [input.name];
  if (input.address) lines.push(formatIrelandAddress(input.address));
  if (input.phone) lines.push(input.phone);
  return lines.filter(Boolean).join('\n');
}

export function countyLabel(code?: string | null) {
  if (!code) return '';
  const hit = IE_COUNTIES.find((row) => row.code === code.toUpperCase());
  return hit?.name ?? code;
}

/** Mills we buy from. `code` is ISO 3166-1 alpha-2, stored on Supplier.country. */
export const SUPPLIER_COUNTRIES = [
  { code: 'BD', name: 'Bangladesh' },
  { code: 'CN', name: 'China' },
  { code: 'EG', name: 'Egypt' },
  { code: 'IN', name: 'India' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'IE', name: 'Ireland' },
  { code: 'JO', name: 'Jordan' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'MA', name: 'Morocco' },
  { code: 'PK', name: 'Pakistan' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'TN', name: 'Tunisia' },
  { code: 'TR', name: 'Turkey' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'GB', name: 'United Kingdom' },
] as const;

export type SupplierCountryCode = (typeof SUPPLIER_COUNTRIES)[number]['code'];

export const DEFAULT_SUPPLIER_COUNTRY: SupplierCountryCode = 'TR';

export function supplierCountryLabel(code?: string | null) {
  if (!code) return '';
  const hit = SUPPLIER_COUNTRIES.find(
    (row) => row.code === code.trim().toUpperCase() || row.name.toLowerCase() === code.trim().toLowerCase(),
  );
  return hit?.name ?? code;
}

export function supplierCountryCode(value?: string | null): SupplierCountryCode | null {
  if (!value) return null;
  const trimmed = value.trim();
  const byCode = SUPPLIER_COUNTRIES.find((row) => row.code === trimmed.toUpperCase());
  if (byCode) return byCode.code;
  const byName = SUPPLIER_COUNTRIES.find((row) => row.name.toLowerCase() === trimmed.toLowerCase());
  return byName?.code ?? null;
}

export function formatIrelandAddress(address: {
  line1: string;
  line2?: string | null;
  city: string;
  county?: string | null;
  eircode?: string | null;
}) {
  const county = countyLabel(address.county);
  const city = address.city.trim();
  const skipCounty = Boolean(county && city.toLowerCase().includes(county.toLowerCase()));
  return [address.line1, address.line2, city, skipCounty ? null : county, address.eircode]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');
}

export const ADDRESS_LABELS = [
  { code: 'HOME', name: 'Home' },
  { code: 'WORK', name: 'Work' },
  { code: 'FAMILY', name: 'Family' },
  { code: 'OTHER', name: 'Other' },
] as const;

export type AddressLabelCode = (typeof ADDRESS_LABELS)[number]['code'];

export function addressLabelName(code?: string | null) {
  if (!code) return '';
  const hit = ADDRESS_LABELS.find((row) => row.code === code.toUpperCase() || row.name.toLowerCase() === code.toLowerCase());
  return hit?.name ?? code;
}

export function addressLabelCode(value?: string | null): AddressLabelCode {
  if (!value) return 'HOME';
  const upper = value.trim().toUpperCase();
  const byCode = ADDRESS_LABELS.find((row) => row.code === upper);
  if (byCode) return byCode.code;
  const byName = ADDRESS_LABELS.find((row) => row.name.toLowerCase() === value.trim().toLowerCase());
  return byName?.code ?? 'OTHER';
}

export function normalizeEircode(value: string) {
  const compact = value.replace(/\s+/g, '').toUpperCase();
  if (compact.length !== 7) return compact;
  return `${compact.slice(0, 3)} ${compact.slice(3)}`;
}

export function isValidEircode(value: string) {
  return /^(?:[A-Z]\d{2}|D6W) [A-Z0-9]{4}$/.test(normalizeEircode(value));
}
