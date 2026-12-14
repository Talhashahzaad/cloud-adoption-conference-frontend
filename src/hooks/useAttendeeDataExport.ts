import { useCallback, useEffect, useRef, useState } from 'react';

import { adminApi, errorMessage } from '../services/api';
import { REPORT_NAME, saveAndShareFile } from '../services/fileShare';
import { notify } from '../utils/dialogs';

/**
 * Attendee CSV export for staff.
 *
 * The export contains personal data, so its contents are never logged; the file is written to the
 * app cache and handed to the system share sheet for the staff member to store deliberately.
 */
export function useAttendeeDataExport(token?: string) {
  const [isExporting, setIsExporting] = useState(false);
  const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
  const exportingRef = useRef(false);

  const activeToken = useRef(token);
  useEffect(() => {
    activeToken.current = token;
    return () => { activeToken.current = undefined; };
  }, [token]);

  const exportData = useCallback(async () => {
    if (!token || exportingRef.current) return;
    exportingRef.current = true;
    setIsExporting(true);
    try {
      const { bytes } = await adminApi.attendeeExport(token);
      if (activeToken.current !== token) return;
      if (bytes.length === 0) throw new Error('The export is empty.');
      const outcome = await saveAndShareFile({
        bytes,
        fileName: REPORT_NAME,
        mimeType: 'text/csv',
        uti: 'public.comma-separated-values-text',
        dialogTitle: 'Export Attendee Report',
      });
      if (outcome === 'saved') notify('Export complete', 'The attendee report was saved.');
    } catch (error) {
      notify('Export failed', errorMessage(error, 'Unable to export attendee data.'));
    } finally {
      exportingRef.current = false;
      setIsExporting(false);
    }
  }, [token]);

  const confirmExport = useCallback(() => {
    if (!exportingRef.current) setIsConfirmationVisible(true);
  }, []);

  const cancelExport = useCallback(() => setIsConfirmationVisible(false), []);
  const startExport = useCallback(() => {
    setIsConfirmationVisible(false);
    void exportData();
  }, [exportData]);

  return { confirmExport, cancelExport, isConfirmationVisible, isExporting, startExport };
}
