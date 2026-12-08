import { Star } from 'lucide-react';

type FavoriteStarButtonProps = {
  active: boolean;
  onToggle: () => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
};

/** Dosya kartlarında favori yıldızı — kırmızı (aktifken dolu) */
export function FavoriteStarButton({
  active,
  onToggle,
  disabled = false,
  size = 'md',
  className = '',
}: FavoriteStarButtonProps) {
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const padding = size === 'sm' ? 'p-2' : 'p-2.5';

  return (
    <button
      type="button"
      title={active ? 'Favorilerden çıkar' : 'Favorilere ekle'}
      aria-pressed={active}
      aria-label={active ? 'Favorilerden çıkar' : 'Favorilere ekle'}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={[
        padding,
        'rounded-lg border transition-all duration-200',
        active
          ? 'border-red-500 bg-red-500/15 ring-2 ring-red-500/40 shadow-sm shadow-red-500/20'
          : 'border-red-400 bg-white/80 hover:border-red-500 hover:bg-red-50 dark:border-red-500/70 dark:bg-transparent dark:hover:bg-red-950/30',
        disabled ? 'opacity-50 cursor-not-allowed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Star
        className={[
          iconSize,
          'transition-colors duration-200',
          active
            ? 'fill-red-500 stroke-red-600 text-red-500'
            : 'fill-transparent stroke-red-500 text-red-500',
        ].join(' ')}
        strokeWidth={active ? 2 : 2.25}
      />
    </button>
  );
}
