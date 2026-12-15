import { api, type ConferenceInfo } from './api';
import { ApiError } from './http';
import { formatDateOnly, parseDateOnly } from '../utils/dates';

export const unavailable = 'Conference unavailable';
const invalid = () => new ApiError('We could not read this conference information. Please refresh.', { kind: 'http' });

function restricted(detail: string): never {
  throw new ApiError(unavailable + '. ' + detail, { kind: 'forbidden', code: 'conference_unavailable' });
}

export function checkWindow(info: ConferenceInfo, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const { active_start_date: start, active_end_date: end } = info;
  if (info.status === 'inactive') restricted('The organizer has disabled access.');
  if (!start || !end || !parseDateOnly(start) || !parseDateOnly(end) || start > end) throw invalid();
  if (today < start) restricted('Access opens on ' + formatDateOnly(start) + ' (UTC).');
  if (today > end) restricted('Access ended on ' + formatDateOnly(end) + ' (UTC). Contact the organizer if you need access.');
}

// Public conference details enforce status only. Match the agenda endpoint's inclusive UTC window.
export async function conferenceDetails(token: string, id?: number) {
  if (!id) restricted('No active approved registration is linked to your account. Contact the organizer.');
  try {
    const result = await api.conference(id, token);
    if (!result.data || result.data.id !== id || typeof result.data.title !== 'string') throw invalid();
    const time = Date.parse(result.serverDate ?? '');
    checkWindow(result.data, Number.isFinite(time) ? new Date(time) : undefined);
    return result.data;
  } catch (error) {
    return accessFailure(error);
  }
}

export function accessFailure(error: unknown): never {
  if (error instanceof ApiError && error.code !== 'conference_unavailable' && [403, 404].includes(error.status)) {
    restricted('Access is closed or your registration is no longer available. Contact the organizer.');
  }
  throw error;
}

export async function conferenceData<T>(token: string, id: number | undefined, load: () => Promise<T>) {
  await conferenceDetails(token, id);
  return load().catch(accessFailure);
}

export async function agendaData(token: string) {
  const { data } = await api.myAgenda(token);
  if (!Array.isArray(data) || data.some(item => !item || !parseDateOnly(item.session_date) || typeof item.session_name !== 'string')) throw invalid();
  return data;
}

export async function chartData(token: string) {
  const { data } = await api.infographics(token);
  if (!data || !Number.isFinite(data.total_attendees) ||
      [data.area_of_interest_breakdown, data.geographic_distribution].some(rows => rows != null &&
        (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object')))) throw invalid();
  return data;
}

export async function savedData(token: string) {
  const { data } = await api.bookmarks(token);
  if (!Array.isArray(data) || data.some(item => !item?.attendee?.id)) throw invalid();
  return data;
}
