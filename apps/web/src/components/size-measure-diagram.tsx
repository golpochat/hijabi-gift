import Image from 'next/image';
import { SIZE_GUIDE_MEASURE_TILES } from '@hijabigift/utils';

export function SizeMeasureFigure({ src = '/how-to-measure-guide.jpg' }: { src?: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,20rem)_1fr] md:items-center">
      <Image
        src={src}
        alt="Measuring guide: garment length, height, bust, hip, and sleeve"
        width={1024}
        height={1536}
        className="mx-auto h-auto w-full max-w-sm rounded-2xl"
      />
      <ol className="space-y-2 text-sm text-ink/70">
        {SIZE_GUIDE_MEASURE_TILES.map((tile) => (
          <li key={tile.id}>
            <span className="font-medium text-ink">
              {tile.number}. {tile.title}.
            </span>{' '}
            {tile.body}
          </li>
        ))}
      </ol>
    </div>
  );
}
