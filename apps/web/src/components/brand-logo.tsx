import { BRAND } from '@hijabigift/config';

export function BrandMark({
  className = 'h-8 w-8',
  tone = 'brand',
}: {
  className?: string;
  tone?: 'brand' | 'light';
}) {
  return (
    <img
      src={tone === 'light' ? '/brand/mark-light.png' : '/brand/mark.png'}
      alt=""
      className={`${className} object-contain`}
    />
  );
}

export function BrandLockup({
  compact = false,
  tone = 'brand',
}: {
  compact?: boolean;
  tone?: 'brand' | 'light';
}) {
  if (compact) {
    return <BrandMark tone={tone} className="h-8 w-8 shrink-0" />;
  }
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark tone={tone} className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
      <span className="whitespace-nowrap text-[15px] font-medium leading-none tracking-[0.02em] sm:text-base">
        {BRAND.name}
      </span>
    </span>
  );
}
