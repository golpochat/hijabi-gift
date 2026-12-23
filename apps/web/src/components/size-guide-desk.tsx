'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BRAND } from '@hijabigift/config';
import {
  SIZE_GUIDE_GUIDANCE,
  SIZE_GUIDE_HEIGHT_NOTE,
  SIZE_GUIDE_INTRO,
  findSizeChart,
  formatChartCell,
  sizeGuideReturnsCopy,
  type SizeChartAudience,
  type SizeChartDto,
} from '@hijabigift/utils';
import { MeasureUnitToggle } from '@/components/measure-unit-toggle';
import { SizeMeasureFigure } from '@/components/size-measure-diagram';
import { useMeasureUnit } from '@/lib/measure-unit';

const th = 'py-2 pr-3 font-medium';
const td = 'py-2 pr-3';

function chipClass(active: boolean) {
  return `inline-flex min-h-11 items-center rounded-full border px-4 py-2.5 text-sm ${
    active ? 'border-accent bg-accent/15' : 'border-ink/15 hover:border-accent'
  }`;
}

export function SizeGuideDesk({
  category,
  audience,
  charts,
}: {
  category?: string;
  audience?: string;
  charts: SizeChartDto[];
}) {
  const router = useRouter();
  const { unit, setUnit } = useMeasureUnit();
  const selectedAudience: SizeChartAudience = audience === 'kids' ? 'KIDS' : 'ADULT';
  const visible = charts.filter((chart) => chart.audience === selectedAudience);
  const selected =
    findSizeChart(visible, category, selectedAudience) ?? visible[0] ?? findSizeChart(charts, category, selectedAudience);
  const audiences = [...new Set(charts.map((chart) => chart.audience))];

  function choose(nextCategory: string, nextAudience: SizeChartAudience) {
    const params = new URLSearchParams();
    params.set('category', nextCategory);
    if (nextAudience === 'KIDS') params.set('audience', 'kids');
    router.replace(`/size-guide?${params.toString()}`, { scroll: false });
  }

  return (
    <article className="w-full space-y-5">
      <div className="max-w-3xl">
        <h1 className="font-serif text-4xl">Size guide</h1>
        <p className="mt-3 text-ink/70">{SIZE_GUIDE_INTRO}</p>
        <p className="mt-2 text-sm text-ink/70">{SIZE_GUIDE_GUIDANCE}</p>
      </div>

      <section>
        <h2 className="font-serif text-2xl">How to measure</h2>
        <p className="mt-1 text-sm text-ink/70">{SIZE_GUIDE_HEIGHT_NOTE}</p>
        <div className="mt-3">
          <SizeMeasureFigure src={selected?.measurePhoto || '/how-to-measure-guide.jpg'} />
        </div>
      </section>

      {audiences.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Size chart audience">
          {audiences.map((item) => (
            <button
              key={item}
              type="button"
              className={chipClass(selectedAudience === item)}
              onClick={() => choose(selected?.categorySlug ?? visible[0]?.categorySlug ?? 'abayas', item)}
            >
              {item === 'KIDS' ? 'Kids' : 'Adult'}
            </button>
          ))}
        </div>
      ) : null}

      <section>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Size guide category">
          {visible.map((chart) => (
            <button
              key={`${chart.categorySlug}-${chart.audience}`}
              type="button"
              className={chipClass(selected?.categorySlug === chart.categorySlug)}
              onClick={() => choose(chart.categorySlug, chart.audience)}
            >
              {chart.title}
            </button>
          ))}
        </div>

        {selected ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl">{selected.title}</h2>
                {selected.intro ? <p className="mt-1 text-sm text-ink/55">{selected.intro}</p> : null}
                {selected.guidance ? <p className="mt-1 text-sm text-ink/55">{selected.guidance}</p> : null}
              </div>
              <MeasureUnitToggle unit={unit} onChange={setUnit} />
            </div>
            {selected.rows.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[28rem] text-left text-sm">
                  <caption className="sr-only">{selected.title} measurements</caption>
                  <thead>
                    <tr className="border-b border-ink/15">
                      <th className={th} scope="col">
                        Size
                      </th>
                      {selected.columns.map((column, index) => (
                        <th
                          key={column.key}
                          className={index === selected.columns.length - 1 ? 'py-2 font-medium' : th}
                          scope="col"
                        >
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selected.rows.map((row, index) => (
                      <tr
                        key={row.size}
                        className={index < selected.rows.length - 1 ? 'border-b border-ink/10' : undefined}
                      >
                        <th className={`${td} font-medium`} scope="row">
                          {row.size}
                        </th>
                        {selected.columns.map((column, columnIndex) => (
                          <td
                            key={column.key}
                            className={columnIndex === selected.columns.length - 1 ? 'py-2' : td}
                          >
                            {formatChartCell(column, row.values[column.key], unit)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink/70">Measurements for this chart are not published yet.</p>
            )}
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink/70">No size chart is published for this choice yet.</p>
        )}
      </section>

      <p className="text-sm text-ink/70">
        {sizeGuideReturnsCopy(BRAND.city, BRAND.returnDays)} <Link href="/legal/returns">Returns</Link>
      </p>
    </article>
  );
}
