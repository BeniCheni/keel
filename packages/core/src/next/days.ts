import { parseIso } from "../schedule/civil.ts";

/** A day as a whole number, so that two days can be compared and subtracted. One more is the next day. */
export function serialOf(isoDay: string): number | null {
  const civil = parseIso(isoDay);
  if (civil === null) return null;
  const marchShift = Math.floor((14 - civil.month) / 12);
  const shiftedYear = civil.year + 4800 - marchShift;
  const shiftedMonth = civil.month + 12 * marchShift - 3;
  return (
    civil.day +
    Math.floor((153 * shiftedMonth + 2) / 5) +
    365 * shiftedYear +
    Math.floor(shiftedYear / 4) -
    Math.floor(shiftedYear / 100) +
    Math.floor(shiftedYear / 400) -
    32045
  );
}

function twoDigits(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** The day of a serial number, as year, month and day in ISO form. */
export function isoOf(serial: number): string {
  const shifted = serial + 32044;
  const era = Math.floor((4 * shifted + 3) / 146097);
  const dayOfEra = shifted - Math.floor((146097 * era) / 4);
  const yearOfEra = Math.floor((4 * dayOfEra + 3) / 1461);
  const dayOfYear = dayOfEra - Math.floor((1461 * yearOfEra) / 4);
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  const month = monthIndex + 3 - 12 * Math.floor(monthIndex / 10);
  const year = 100 * era + yearOfEra - 4800 + Math.floor(monthIndex / 10);
  return `${`${year}`.padStart(4, "0")}-${twoDigits(month)}-${twoDigits(day)}`;
}
