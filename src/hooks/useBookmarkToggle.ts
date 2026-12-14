import { useCallback, useRef, useState } from 'react';

import { api, ApiError } from '../services/api';
import { notify } from '../utils/dialogs';

/**
 * Adds or removes a bookmark with a per-attendee in-flight guard, so repeated taps on the same
 * row cannot send duplicate requests or leave the icon out of step with the server.
 */
export function useBookmarkToggle(token: string | undefined, onSettled: (registrationId: number, saved: boolean) => void) {
  const [savingIds, setSavingIds] = useState<ReadonlySet<number>>(new Set());
  const inFlight = useRef(new Set<number>());

  const toggle = useCallback(
    async (registrationId: number, currentlySaved: boolean) => {
      if (!token || inFlight.current.has(registrationId)) return;
      inFlight.current.add(registrationId);
      setSavingIds(new Set(inFlight.current));
      try {
        if (currentlySaved) await api.removeBookmark(token, registrationId);
        else await api.addBookmark(token, registrationId);
        onSettled(registrationId, !currentlySaved);
      } catch (error) {
        // "Not found" on removal means it is already gone: the wanted end state.
        if (currentlySaved && error instanceof ApiError && error.kind === 'not_found') {
          onSettled(registrationId, false);
        } else {
          notify('Bookmark not updated', error instanceof ApiError ? error.message : 'Please try again.');
        }
      } finally {
        inFlight.current.delete(registrationId);
        setSavingIds(new Set(inFlight.current));
      }
    },
    [token, onSettled],
  );

  return { toggle, savingIds };
}
