'use client';

interface Props {
  emoji: string;
  color: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = {
  sm: 'h-8 w-8 text-base rounded-xl',
  md: 'h-10 w-10 text-xl rounded-2xl',
  lg: 'h-14 w-14 text-2xl rounded-2xl',
  xl: 'h-20 w-20 text-4xl rounded-3xl',
};

export function AvatarBadge({ emoji, color, size = 'md', className = '' }: Props) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-white/20 shadow-inner ${SIZES[size]} ${className}`}
      style={{ backgroundColor: `${color}28`, borderColor: `${color}66` }}
    >
      <span aria-hidden>{emoji}</span>
    </div>
  );
}
