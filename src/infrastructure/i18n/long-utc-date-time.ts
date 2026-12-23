/**
 * @module
 * How a mail prints a moment: one formatter for every module's mail, so a date never reads as the
 * server's own zone in one mail and as UTC in another.
 */

/**
 * A moment as the reader prints it: date, time and UTC named. An expiry or a purge date is usually
 * a minute of a day, not midnight: a day alone reads as later than the real end. Naming the zone is
 * what makes the moment unambiguous: a core module knows no shop zone, and a date with no zone
 * reads as the server's.
 * https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
 * @param locale - the recipient's language
 * @param date - the instant to print
 */
export const longUtcDateTime = (locale: string, date: Date): string =>
    new Intl.DateTimeFormat(locale, {
        // Field by field: `dateStyle` refuses a `timeZoneName`.
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        // 24-hour clock: midnight is "00:00", not the misread "12:00 AM".
        hourCycle: 'h23',
        timeZone: 'UTC',
        timeZoneName: 'short'
    }).format(date);
