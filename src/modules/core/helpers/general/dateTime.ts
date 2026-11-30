import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import deChLocale from "dayjs/locale/de-ch";
import frLocale from "dayjs/locale/fr";
import itLocale from "dayjs/locale/it";
import sqLocale from "dayjs/locale/sq";
import type {ResolveLanguageKey} from "@coreModule/helpers/hocs/withLanguage.tsx";

/**
 * Sinfonia's one date display helper (D36): `Intl` for dates and times, dayjs for relative times. Parsing and
 * arithmetic use dayjs; date-fns is not imported by our code.
 */

dayjs.extend(relativeTime);

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const HAS_EXPLICIT_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export type ZonedDateTimeParts = {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
};

const ZONED_PARTS_FORMAT: Intl.DateTimeFormatOptions = {
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
};

/** Format used by {@link formatDate} when the caller passes none. */
const DEFAULT_DATE_FORMAT: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
};

const NUMERIC_DATE = {year: "numeric", month: "numeric", day: "numeric"} as const;
const NUMERIC_TIME = {hour: "2-digit", minute: "2-digit", second: "2-digit"} as const;

/**
 * Named formats for {@link formatDate}, matching what `Date#toLocaleDateString()`,
 * `toLocaleTimeString()` and `toLocaleString()` print by default (but always on a 24h clock).
 */
export const DATE_FORMATS = {
    date: NUMERIC_DATE,
    time: NUMERIC_TIME,
    dateTime: {...NUMERIC_DATE, ...NUMERIC_TIME},
    /** "5 November 2026" (order and words follow the locale). */
    longDate: {day: "numeric", month: "long", year: "numeric"},
    /** "5 Nov 2026" (order and words follow the locale). */
    mediumDate: {day: "numeric", month: "short", year: "numeric"},
    /** "5 Nov 2026, 13:00": the panel's one date-and-time format on cards, sheets and sheet item lists (UX-08). */
    mediumDateTime: {day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"},
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export interface FormatDateOptions {
    /** IANA timezone. Empty or unknown values fall back to the runtime's timezone. */
    timeZone?: string;
    /** Replaces the default format entirely (it is not merged with it). */
    format?: Intl.DateTimeFormatOptions;
}

/** Same reasoning as the number formatter cache: date cells and chat rows format on every render. */
const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();

/**
 * The language the user picked in the app (the language provider writes it to `<html lang>`), so month and weekday
 * names follow the app and not the browser. Undefined outside a page (tests, workers) falls back to the runtime locale.
 */
function appLocale(): string | undefined {
    return (typeof document !== "undefined" && document.documentElement.lang) || undefined;
}

/** Our language codes → dayjs locale names (en is built in). */
const DAYJS_LOCALES: Record<string, string> = {"de-CH": "de-ch", "fr-FR": "fr", "it-IT": "it", "sq-AL": "sq"};

/**
 * Some browsers ship without date data for a language (Chrome without Albanian prints `sq-AL` dates in English).
 * Such a date is laid out day-month-year (`en-GB`) and its month and weekday names come from dayjs's locale.
 */
const NAMES_ONLY_STRUCTURE = "en-GB";

function intlSupports(locale: string): boolean {
    try {
        return Intl.DateTimeFormat.supportedLocalesOf([locale]).length > 0;
    } catch {
        return false;
    }
}

/**
 * Languages a browser may ship without date data, with dayjs's names for them. The locale object is read directly:
 * the bundler can register `dayjs/locale/*` on another dayjs copy than ours, so `dayjs.Ls` is not reliable here.
 */
const NAME_LOCALES: Record<string, typeof sqLocale> = {"sq-AL": sqLocale};

/** dayjs's locale data per app language; English (built in) starts the week on Sunday. */
const WEEK_LOCALES: Record<string, {weekStart?: number}> = {"de-CH": deChLocale, "fr-FR": frLocale, "it-IT": itLocale, "sq-AL": sqLocale};

/**
 * The first day of the week in a language (0 = Sunday … 6 = Saturday), from dayjs's locale data (TD-F93): Monday in
 * de/fr/it/sq, Sunday in en-US and in any language without data.
 */
export function firstDayOfWeek(languageCode: string | undefined): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
    const weekStart = WEEK_LOCALES[languageCode ?? ""]?.weekStart ?? 0;
    switch (weekStart) {
        case 1: case 2: case 3: case 4: case 5: case 6:
            return weekStart;
        default:
            return 0;
    }
}

/** The dayjs names for a language the browser cannot format, else `null` (Intl handles it). */
function fallbackNames(locale: string | undefined): {months: string[]; monthsShort: string[]; weekdays: string[]; weekdaysShort: string[]} | null {
    if (!locale || intlSupports(locale)) return null;
    const data = NAME_LOCALES[locale];
    if (!data?.months || !data.weekdays) return null;
    return {
        months: data.months,
        monthsShort: data.monthsShort ?? data.months,
        weekdays: data.weekdays,
        weekdaysShort: data.weekdaysShort ?? data.weekdays,
    };
}

function getDateFormatter(timeZone: string | undefined, format: Intl.DateTimeFormatOptions, localeOverride?: string): Intl.DateTimeFormat {
    const locale = localeOverride ?? appLocale();
    const key = JSON.stringify([locale, timeZone, format]);
    let formatter = dateFormatterCache.get(key);
    if (!formatter) {
        try {
            formatter = new Intl.DateTimeFormat(locale, {timeZone, hourCycle: "h23", ...format});
        } catch {
            // An invalid timezone (e.g. a user profile with a stale value) must not break rendering.
            formatter = new Intl.DateTimeFormat(locale, {hourCycle: "h23", ...format});
        }
        dateFormatterCache.set(key, formatter);
    }
    return formatter;
}

/**
 * Formats a date in the app's language (see {@link appLocale}), on a 24h clock.
 *
 * @param date - Date instance, ISO string, or timestamp.
 * @param options
 * @returns `""` when `date` is empty or not a valid date.
 */
export function formatDate(date: Date | string | number | null | undefined, options: FormatDateOptions = {}): string {
    if (!date) return "";
    const value = new Date(date);
    if (Number.isNaN(value.getTime())) return "";
    const timeZone = options.timeZone || undefined;
    const format = options.format ?? DEFAULT_DATE_FORMAT;
    const names = fallbackNames(appLocale());
    if (!names) return getDateFormatter(timeZone, format).format(value);

    const wall = zonedParts(value, timeZone);
    if (!wall) return getDateFormatter(timeZone, format, NAMES_ONLY_STRUCTURE).format(value);
    const weekday = new Date(Date.UTC(wall.year, wall.month - 1, wall.day)).getUTCDay();
    return getDateFormatter(timeZone, format, NAMES_ONLY_STRUCTURE)
        .formatToParts(value)
        .map((part) => {
            if (part.type === "month" && (format.month === "long" || format.month === "short")) {
                return (format.month === "long" ? names.months : names.monthsShort)[wall.month - 1] ?? part.value;
            }
            if (part.type === "weekday") {
                return (format.weekday === "long" ? names.weekdays : names.weekdaysShort)[weekday] ?? part.value;
            }
            // The borrowed English layout joins a long date and its time with the word "at" ("1 December at 11:00")
            if (part.type === "literal" && part.value.trim() === "at") return ", ";
            return part.value;
        })
        .join("");
}


/**
 * "3 hours ago", "in 2 days" in the user's language.
 *
 * @returns `""` when `date` is empty or not a valid date.
 */
export function formatRelativeToNow(date: Date | string | number | null | undefined, languageCode?: string): string {
    if (!date) return "";
    const value = dayjs(date);
    if (!value.isValid()) return "";
    return value.locale(DAYJS_LOCALES[languageCode ?? ""] ?? "en").fromNow();
}

function pad2(n: number): string {
    return String(n).padStart(2, "0");
}

function utcYmd(date: Date): string {
    return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/**
 * Calendar day `YYYY-MM-DD` for a date-only field.
 *
 * Date-only strings stay as written. Instants with an explicit offset (`Z` / `±HH:MM`)
 * use the UTC calendar day of that instant (API date-only values are stored as UTC midnight).
 * Naive `YYYY-MM-DDTHH:mm` strings use the date prefix so a missing `Z` cannot shift the day.
 */
export function calendarDayUtc(value: Date | string | number | null | undefined): string {
    if (value == null || value === "") return "";
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (DATE_ONLY.test(trimmed)) return trimmed;
        const prefix = trimmed.slice(0, 10);
        if (DATE_ONLY.test(prefix) && !HAS_EXPLICIT_OFFSET.test(trimmed)) return prefix;
        const parsed = new Date(trimmed);
        return Number.isNaN(parsed.getTime()) ? "" : utcYmd(parsed);
    }
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? "" : utcYmd(date);
}

/**
 * Whole calendar days from today in `timeZone` to the date-only `day` (read like {@link calendarDayUtc}):
 * 0 = it is today, negative = it is over. Pass the session company's zone (`useCompanyTimeZone`, D116), the
 * zone the server's checks and crons count in. `null` when `day` is not a date.
 */
export function calendarDaysUntil(day: Date | string | null | undefined, timeZone: string, now: Date = new Date()): number | null {
    const target = calendarDayUtc(day);
    const today = zonedParts(now, timeZone);
    if (!target || !today) return null;
    return Math.round((Date.parse(target) - Date.UTC(today.year, today.month - 1, today.day)) / 86400000);
}

/**
 * The company's calendar day `YYYY-MM-DD` at `now`, in `timeZone`: pass `useCompanyTimeZone()` (D116) so a default,
 * preset or filter means the same "today" as the server's checks and crons (GLB-09). Falls back to the UTC day when
 * `now` is not a date.
 */
export function companyToday(timeZone: string, now: Date = new Date()): string {
    const parts = zonedParts(now, timeZone);
    if (!parts) return now.toISOString().slice(0, 10);
    return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

/** The calendar day `days` days after `day` (both `YYYY-MM-DD`; negative goes back). No timezone and no DST hour is involved. */
export function addCalendarDays(day: string, days: number): string {
    const [year, month, date] = day.split("-").map(Number);
    return utcYmd(new Date(Date.UTC(year, month - 1, date + days)));
}

/** The first and last calendar day of the month `day` (`YYYY-MM-DD`) falls in. */
export function calendarMonthOf(day: string): {from: string; to: string} {
    const [year, month] = day.split("-").map(Number);
    const prefix = day.slice(0, 7);
    return {from: `${prefix}-01`, to: `${prefix}-${pad2(new Date(Date.UTC(year, month, 0)).getUTCDate())}`};
}

function readZonedParts(date: Date, timeZone: string | undefined): ZonedDateTimeParts | null {
    try {
        const parts = new Intl.DateTimeFormat("en-US", {...ZONED_PARTS_FORMAT, timeZone: timeZone || undefined}).formatToParts(date);
        const num = (type: Intl.DateTimeFormatPartTypes) => {
            const raw = parts.find((p) => p.type === type)?.value;
            return raw != null ? Number.parseInt(raw, 10) : Number.NaN;
        };
        const year = num("year");
        const month = num("month");
        const day = num("day");
        let hour = num("hour");
        const minute = num("minute");
        const second = num("second");
        if ([year, month, day, hour, minute, second].some((n) => Number.isNaN(n))) return null;
        if (hour === 24) hour = 0;
        return {year, month, day, hour, minute, second};
    } catch {
        return timeZone ? readZonedParts(date, undefined) : null;
    }
}

/** Wall-clock components of `date` in `timeZone` (invalid zones fall back to the runtime zone). */
export function zonedParts(date: Date, timeZone?: string): ZonedDateTimeParts | null {
    if (Number.isNaN(date.getTime())) return null;
    return readZonedParts(date, timeZone);
}

/**
 * Instant at which clocks in `timeZone` show the given wall clock.
 * Invalid zones fall back to the runtime zone.
 */
export function fromZonedWallClock(
    timeZone: string | undefined,
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second = 0,
): Date | null {
    const desired = Date.UTC(year, month - 1, day, hour, minute, second);
    let guess = desired;
    for (let i = 0; i < 4; i++) {
        const parts = readZonedParts(new Date(guess), timeZone);
        if (!parts) return null;
        const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
        const delta = desired - asUtc;
        if (delta === 0) return new Date(guess);
        guess += delta;
    }
    const resolved = new Date(guess);
    return Number.isNaN(resolved.getTime()) ? null : resolved;
}

/**
 * A `Date` whose **local** Y-M-D H:m:s equal the wall clock of `instant` in `timeZone`.
 * For timezone-naive widgets (calendars, `getHours`) so they show the profile zone.
 */
export function toZonedWallClockDate(instant: Date, timeZone?: string): Date | null {
    const parts = zonedParts(instant, timeZone);
    if (!parts) return null;
    return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

/** Whether two dates fall on the same local calendar day. */
export function isSameDay(d1: Date, d2: Date): boolean {
    return (
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate()
    );
}

/**
 * Human-readable duration using its largest units: "2 days, 3 hours", "5 hours", "45 minutes" or "10 seconds".
 * Unit labels come from `resolveLanguageKey` ("day"/"days", "hour"/"hours", "minute"/"minutes", "second"/"seconds").
 * Negative durations are treated as zero.
 */
export function formatDurationInDaysHoursOrMinutes(ms: number, resolveLanguageKey: ResolveLanguageKey): string {
    const totalSeconds = Math.floor(Math.max(ms, 0) / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const totalHours = Math.floor(totalMinutes / 60);
    const days = Math.floor(totalHours / 24);
    const unit = (count: number, singular: string, plural: string) =>
        `${count} ${resolveLanguageKey(count === 1 ? singular : plural)}`;

    if (days > 0) return `${unit(days, "day", "days")}, ${unit(totalHours % 24, "hour", "hours")}`;
    if (totalHours > 0) return unit(totalHours, "hour", "hours");
    if (totalMinutes > 0) return unit(totalMinutes, "minute", "minutes");
    return unit(totalSeconds, "second", "seconds");
}

const RANGE_DAY: Intl.DateTimeFormatOptions = {weekday: "short", day: "numeric", month: "short"};
const RANGE_TIME: Intl.DateTimeFormatOptions = {hour: "2-digit", minute: "2-digit"};

/**
 * A stretch of time as people say it (UX-08): "Mon 16 Nov, 13:00–17:00" on one day,
 * "Mon 16 Nov, 13:00 – Wed 18 Nov, 09:00" across days. Days are judged in `timeZone`.
 */
export function formatTimeRange(start: string | Date, end: string | Date, timeZone: string): string {
    const from = new Date(start);
    const to = new Date(end);
    const startText = formatDate(from, {timeZone, format: {...RANGE_DAY, ...RANGE_TIME}});
    if (companyToday(timeZone, from) === companyToday(timeZone, to)) {
        return `${startText}–${formatDate(to, {timeZone, format: RANGE_TIME})}`;
    }
    return `${startText} – ${formatDate(to, {timeZone, format: {...RANGE_DAY, ...RANGE_TIME}})}`;
}
