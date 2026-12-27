import { useTheme } from '../context/ThemeContext';

const SIZE_CLASSES = {
  mark: {
    sm: 'h-7 w-7',
    md: 'h-9 w-9',
    lg: 'h-12 w-12',
  },
  horizontal: {
    sm: 'h-8 w-auto',
    md: 'h-10 w-auto',
    lg: 'h-12 w-auto',
  },
};

export default function WebTrackLogo({
  variant = 'horizontal',
  size = 'md',
  className = '',
  alt = 'WEB TRACK | WMSCOG Management System',
}) {
  const { isDark } = useTheme();

  const src =
    variant === 'mark'
      ? '/brand/web-track-mark.svg'
      : isDark
        ? '/brand/web-track-horizontal-dark.svg'
        : '/brand/web-track-horizontal-light.svg';

  const sizeClass = SIZE_CLASSES[variant]?.[size] || SIZE_CLASSES.horizontal.md;

  return (
    <img
      src={src}
      alt={alt}
      decoding="async"
      className={`select-none object-contain ${sizeClass} ${className}`.trim()}
    />
  );
}