import Button from '@app/components/Common/Button';
import LoadingSpinner from '@app/components/Common/LoadingSpinner';
import UserSettings from '@app/components/UserProfile/UserSettings';
import useHiddenSeries from '@app/hooks/useHiddenSeries';
import { ArrowUturnLeftIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';

export default function HiddenSeriesPage() {
  const { items, error, busy, setHidden, retry } = useHiddenSeries();
  return (
    <UserSettings>
      <section className="mt-6 space-y-4">
        <h2 className="text-xl font-semibold text-gray-100">Hidden Series</h2>
        <p className="text-sm text-gray-300">
          These shows are hidden from your discovery pages and recommendations.
          You can still search for them and open them from your watchlist.
        </p>
        {error ? (
          <Button onClick={() => void retry()}>
            Retry loading hidden series
          </Button>
        ) : !items ? (
          <LoadingSpinner />
        ) : !items.length ? (
          <p className="rounded-lg bg-gray-800 p-5 text-gray-300">
            No hidden series. Select Not Interested on a series card to hide it
            here.
          </p>
        ) : (
          <ul className="divide-y divide-gray-700 rounded-lg bg-gray-800">
            {items.map((item) => (
              <li
                className="flex items-center justify-between gap-3 p-4"
                key={item.tmdbId}
              >
                <Link
                  href={'/tv/' + item.tmdbId}
                  className="font-medium text-white hover:underline"
                >
                  {item.title}
                  {item.year && (
                    <span className="ml-2 text-sm text-gray-400">
                      ({item.year})
                    </span>
                  )}
                </Link>
                <Button
                  type="button"
                  buttonSize="sm"
                  disabled={busy}
                  aria-label={'Restore ' + item.title}
                  onClick={() => void setHidden(item, false)}
                >
                  <ArrowUturnLeftIcon />
                  <span>Restore</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </UserSettings>
  );
}
