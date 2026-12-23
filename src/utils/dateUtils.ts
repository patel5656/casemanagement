/**
 * Safe due date formatter that eliminates UTC timezone shift discrepancies (e.g. Dec 30 vs Dec 31).
 * Parses YYYY-MM-DD directly without local browser midnight offset shifting.
 */
export const formatDueDate = (dateStr?: string | null): string => {
  if (!dateStr || !dateStr.trim() || dateStr === '—') return '—';
  
  // Extract date portion if it has time component
  const clean = dateStr.trim().split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed month
    const day = parseInt(parts[2], 10);
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[month]} ${day}, ${year}`;
    }
  }

  // Fallback for valid date objects or non-ISO strings
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

/**
 * Ensures a date value is formatted as YYYY-MM-DD for standard HTML <input type="date" />.
 */
export const toInputDateFormat = (dateStr?: string | null): string => {
  if (!dateStr || !dateStr.trim() || dateStr === '—') return '';
  const clean = dateStr.trim().split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return clean;
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }
  return '';
};
