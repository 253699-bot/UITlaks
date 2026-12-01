export const formatService = {
  number(value: number): string {
    return new Intl.NumberFormat('es-MX').format(value);
  },

  percent(value: number): string {
    return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(value)}%`;
  },

  duration(seconds: number): string {
    if (!seconds) return '0 s';
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return minutes ? `${minutes} min ${rest.toString().padStart(2, '0')} s` : `${rest} s`;
  },

  delta(value: number): string {
    const sign = value > 0 ? '+' : '';
    return `${sign}${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(value)}%`;
  },

  date(value: string | null | undefined): string {
    if (!value) return '—';
    return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  },

  slugify(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  },
};
