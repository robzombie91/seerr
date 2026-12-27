import Button from '@app/components/Common/Button';
import Tooltip from '@app/components/Common/Tooltip';
import useHiddenSeries from '@app/hooks/useHiddenSeries';
import {
  ArrowUturnLeftIcon,
  HandThumbDownIcon,
} from '@heroicons/react/24/outline';

export default function InterestButton({
  id,
  title,
  year,
}: {
  id: number;
  title: string;
  year?: string;
}) {
  const { items, ids, busy, setHidden } = useHiddenSeries();
  const hidden = ids.has(id);
  const label = hidden ? 'Restore to Discover' : 'Not Interested';
  const Icon = hidden ? ArrowUturnLeftIcon : HandThumbDownIcon;
  return (
    <Tooltip content={label}>
      <Button
        type="button"
        aria-label={label}
        title={label}
        disabled={busy || !items}
        buttonType="ghost"
        buttonSize="sm"
        className="z-40"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void setHidden({ tmdbId: id, title, year }, !hidden);
        }}
      >
        <Icon className="h-4 w-4" />
      </Button>
    </Tooltip>
  );
}
