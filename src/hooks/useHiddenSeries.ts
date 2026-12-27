import useToasts from '@app/hooks/useToasts';
import { useUser } from '@app/hooks/useUser';
import axios from 'axios';
import { useMemo, useState } from 'react';
import useSWR from 'swr';

interface HiddenTitle {
  tmdbId: number;
  title: string;
  year?: string | null;
}
const endpoint = '/api/v1/hidden-series';

export default function useHiddenSeries() {
  const { user } = useUser();
  const { addToast } = useToasts();
  const [busy, setBusy] = useState(false);
  const { data, error, mutate } = useSWR<HiddenTitle[]>(
    user ? [endpoint, user.id] : null,
    async () => (await axios.get<HiddenTitle[]>(endpoint)).data,
    { dedupingInterval: 10000, revalidateIfStale: false }
  );
  const ids = useMemo(() => new Set(data?.map((item) => item.tmdbId)), [data]);
  async function setHidden(item: HiddenTitle, hide: boolean) {
    if (!user || busy) return;
    setBusy(true);
    try {
      const url = endpoint + '/' + item.tmdbId;
      if (hide)
        await axios.put(url, {
          title: item.title,
          year: item.year && /^\d{4}$/.test(item.year) ? item.year : undefined,
        });
      else await axios.delete(url);
      await mutate(
        (current) => {
          const others = (current || []).filter(
            (row) => row.tmdbId !== item.tmdbId
          );
          return hide ? [...others, item] : others;
        },
        { revalidate: true }
      );
      addToast(
        hide
          ? item.title + ' hidden. Restore it in Settings → Hidden Series.'
          : item.title + ' restored.',
        { appearance: 'success' }
      );
    } catch {
      addToast('Could not update Hidden Series. Please try again.', {
        appearance: 'error',
      });
    } finally {
      setBusy(false);
    }
  }
  return { items: data, ids, busy, error, setHidden, retry: () => mutate() };
}
