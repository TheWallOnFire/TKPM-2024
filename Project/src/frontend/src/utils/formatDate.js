/**
 * Format date/time utilities with locale support.
 * 
 * All functions accept an optional `locale` parameter ('vi' or 'en').
 * When provided, dates will be formatted according to that locale's conventions.
 * Default locale is 'vi'.
 * 
 * DB stores timestamps as ISO 8601. These functions convert to human-readable formats.
 */

const LOCALE_MAP = {
  vi: 'vi-VN',
  en: 'en-US',
};

/**
 * Format as dd/MM/yyyy HH:mm:ss (raw numeric format)
 * Example: 15/08/2025 19:00:00
 */
export function formatDateRaw(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Format as localized long date string.
 * vi: "Thứ Sáu, 15 tháng 8, 2025"
 * en: "Friday, August 15, 2025"
 */
export function formatDate(dateStr, locale = 'vi') {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString(LOCALE_MAP[locale] || LOCALE_MAP.vi, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Format as localized short date string.
 * vi: "15 thg 8, 2025"
 * en: "Aug 15, 2025"
 */
export function formatDateShort(dateStr, locale = 'vi') {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString(LOCALE_MAP[locale] || LOCALE_MAP.vi, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format time only.
 * vi: "19:00"
 * en: "7:00 PM"
 */
export function formatTime(dateStr, locale = 'vi') {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleTimeString(LOCALE_MAP[locale] || LOCALE_MAP.vi, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format as combined date+time.
 * vi: "19:00 - Thứ Sáu, 15 tháng 8, 2025"
 * en: "7:00 PM - Friday, August 15, 2025"
 */
export function formatDateTime(dateStr, locale = 'vi') {
  return `${formatTime(dateStr, locale)} - ${formatDate(dateStr, locale)}`;
}

/**
 * Relative time in the current locale.
 * vi: "3 ngày nữa", "2 giờ nữa", "Đã diễn ra"
 * en: "in 3 days", "in 2 hours", "Already happened"
 */
export function getRelativeTime(dateStr, locale = 'vi') {
  const now = new Date();
  const target = new Date(dateStr);
  const diff = target - now;

  const labels = {
    vi: {
      past: 'Đã diễn ra',
      months: (n) => `${n} tháng nữa`,
      days: (n) => `${n} ngày nữa`,
      hours: (n) => `${n} giờ nữa`,
      soon: 'Sắp diễn ra',
    },
    en: {
      past: 'Already happened',
      months: (n) => `in ${n} month${n > 1 ? 's' : ''}`,
      days: (n) => `in ${n} day${n > 1 ? 's' : ''}`,
      hours: (n) => `in ${n} hour${n > 1 ? 's' : ''}`,
      soon: 'Coming soon',
    },
  };

  const l = labels[locale] || labels.vi;

  if (diff < 0) return l.past;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  if (days > 30) return l.months(Math.floor(days / 30));
  if (days > 0) return l.days(days);
  if (hours > 0) return l.hours(hours);
  return l.soon;
}

/**
 * Countdown timer (locale-independent, returns numbers).
 */
export function getCountdown(targetDate) {
  const now = new Date();
  const target = new Date(targetDate);
  const diff = target - now;

  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
    minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
    seconds: Math.floor((diff % (1000 * 60)) / 1000),
    expired: false,
  };
}
