import FeedbackHost from '../../components/ui/FeedbackHost';
import StateView from '../../components/ui/StateView';
import * as theme from '../../theme/tokens';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import DateField from '../../components/ui/DateField';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import {
  adminApi,
  agendaApi,
  ApiError,
  errorMessage,
  fetchAllPages,
  TICKET_IMPORT_EXTENSIONS,
  TICKET_IMPORT_MAX_BYTES,
  XLSX_MIME,
  type AgendaItem,
  type AgendaPayload,
  type ConferenceInfo,
  type ConferencePayload,
  type Ticket,
  type UploadFile,
} from '../../services/api';
import { fileSize } from '../../services/multipart';
import { saveAndShareFile } from '../../services/fileShare';
import { formatDateOnly, isDateOnly, todayDateOnly } from '../../utils/dates';
import { confirmAction, notify } from '../../utils/dialogs';
import { validateConference, type Errors } from '../../utils/validation';
import AdminBottomNav from './AdminBottomNav';

const MIME_BY_EXTENSION: Record<(typeof TICKET_IMPORT_EXTENSIONS)[number], string> = {
  xlsx: XLSX_MIME,
  xls: 'application/vnd.ms-excel',
  csv: 'text/csv',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Row-level messages from a rejected import, in spreadsheet order, plus any file-level messages. */
function importErrorLines(error: ApiError): string[] {
  const entries = Object.entries(error.fieldErrors);
  const rowNumber = (key: string) => {
    const match = /rows\.(\d+)/.exec(key);
    return match ? Number(match[1]) : -1;
  };
  entries.sort(([a], [b]) => rowNumber(a) - rowNumber(b));
  const lines = entries.flatMap(([, messages]) => messages);
  return Array.from(new Set(lines));
}

type ImportReport = { title: string; summary: string; lines: string[] };

const EMPTY_FORM = {
  title: '',
  conference_date: '',
  venue_name: '',
  venue_address: '',
  venue_city: '',
  venue_state: '',
  active_start_date: '',
  active_end_date: '',
  google_map_url: '',
  status: 'active' as 'active' | 'inactive',
};

const EMPTY_AGENDA_FORM: AgendaPayload = {
  session_name: '',
  presenter: '',
  session_date: '',
  duration: '',
  place: '',
  room: '',
};

type ConferenceCardProps = {
  conference: ConferenceInfo;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
  onUploadTickets: () => void;
  onViewTickets: () => void;
  onManageAgenda: () => void;
  uploading: boolean;
};

function ConferenceCard({ conference, onEdit, onDelete, onToggleStatus, onUploadTickets, onViewTickets, onManageAgenda, uploading }: ConferenceCardProps) {
  const active = conference.status === 'active';
  const accentColor = active ? theme.colors.success : theme.colors.textMuted;
  const dateLabel = formatDateOnly(conference.conference_date);
  const location = [conference.venue_name, conference.venue_city, conference.venue_state].filter(Boolean).join(' · ') || '—';

  return (
    <View style={[styles.card, { borderTopColor: accentColor }]}>
      <View style={styles.cardHeader}>
        <Pressable accessibilityLabel={`Toggle status for ${conference.title}`} onPress={onToggleStatus}>
          <Text style={[styles.statusPill, { backgroundColor: accentColor }]}>
            {active ? 'Active' : 'Inactive'}
          </Text>
        </Pressable>
        <View style={styles.cardActions}>
          <Pressable
            accessibilityLabel={`Manage agenda for ${conference.title}`}
            accessibilityRole="button"
            onPress={onManageAgenda}
            hitSlop={5} style={styles.iconAction}
          >
            <SymbolView
              name={{ ios: 'list.bullet', android: 'list', web: 'list' }}
              size={16}
              tintColor={theme.colors.primary}
            />
          </Pressable>
          <Pressable
            accessibilityLabel={`Upload tickets for ${conference.title}`}
            accessibilityRole="button"
            onPress={onUploadTickets}
            hitSlop={5} style={styles.iconAction}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <SymbolView
                name={{ ios: 'square.and.arrow.up', android: 'upload', web: 'upload' }}
                size={14}
                tintColor={theme.colors.primary}
              />
            )}
          </Pressable>
          <Pressable
            accessibilityLabel={`View tickets for ${conference.title}`}
            accessibilityRole="button"
            onPress={onViewTickets}
            hitSlop={5} style={styles.iconAction}
          >
            <SymbolView
              name={{ ios: 'eye', android: 'visibility', web: 'visibility' }}
              size={16}
              tintColor="#2563EB"
            />
          </Pressable>
          <Pressable
            accessibilityLabel={`Edit ${conference.title}`}
            accessibilityRole="button"
            onPress={onEdit}
            hitSlop={5} style={styles.iconAction}
          >
            <SymbolView
              name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }}
              size={16}
              tintColor={theme.colors.primary}
            />
          </Pressable>
          <Pressable
            accessibilityLabel={`Delete ${conference.title}`}
            accessibilityRole="button"
            onPress={onDelete}
            hitSlop={5} style={styles.deleteAction}
          >
            <SymbolView
              name={{ ios: 'trash', android: 'delete', web: 'delete' }}
              size={16}
              tintColor="#F05262"
            />
          </Pressable>
        </View>
      </View>

      <Text style={styles.cardTitle}>{conference.title}</Text>
      <View style={styles.detailRow}>
        <SymbolView
          name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
          size={11}
          tintColor={theme.colors.textMuted}
        />
        <Text style={styles.detailText}>{dateLabel}</Text>
      </View>
      <View style={styles.detailRow}>
        <SymbolView
          name={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }}
          size={11}
          tintColor={theme.colors.textMuted}
        />
        <Text style={styles.detailText}>{location}</Text>
      </View>

      <View style={styles.divider} />
      <View style={styles.stats}>
        <Text style={styles.statValue}>
          {formatDateOnly(conference.active_start_date)} <Text style={styles.statLabel}>Active From</Text>
        </Text>
        <Text style={styles.statValue}>
          {formatDateOnly(conference.active_end_date)} <Text style={styles.statLabel}>Active Until</Text>
        </Text>
      </View>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  error,
  keyboardType,
  autoCapitalize = 'sentences',
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  error?: string;
  keyboardType?: 'default' | 'url';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  return (
    <View style={styles.formField}>
      <Text style={styles.formLabel}>
        {label}
        <Text style={styles.requiredMark} accessibilityLabel=", required"> *</Text>
      </Text>
      <TextInput
        accessibilityLabel={`${label}, required`}
        accessibilityHint={error}
        autoCapitalize={autoCapitalize}
        autoCorrect={keyboardType !== 'url'}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#8A93A3"
        style={[styles.formInput, multiline && styles.formInputMultiline, !!error && styles.formInputError]}
        value={value}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

type Props = { variant?: 'admin' | 'superadmin' };

/**
 * Conference, ticket and agenda management. Admin and Super Admin share this screen
 * (both roles are authorised for these endpoints); only the bottom navigation differs.
 */
export default function AdminEventsScreen({ variant = 'admin' }: Props) {
  const router = useRouter();
  const homeRoute = variant === 'superadmin' ? '/superadmin-dashboard' : '/admin-dashboard';
  const { user } = useAuth();

  const { create } = useLocalSearchParams<{ create?: string }>();
  const [formVisible, setFormVisible] = useState(create === '1');
  const formScroll = useRef<ScrollView>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Errors<keyof typeof EMPTY_FORM>>({});
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [uploadingName, setUploadingName] = useState('');
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [ticketTotal, setTicketTotal] = useState(0);
  // Synchronous guards: state updates are async, so a fast double tap could otherwise submit twice.
  const busyRef = useRef(false);
  const [ticketsConference, setTicketsConference] = useState<ConferenceInfo | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState('');

  // Agenda management state
  const [agendaConference, setAgendaConference] = useState<ConferenceInfo | null>(null);
  const [agendas, setAgendas] = useState<AgendaItem[]>([]);
  const [agendaLoading, setAgendaLoading] = useState(false);
  const [agendaListError, setAgendaListError] = useState('');
  const [agendaFormVisible, setAgendaFormVisible] = useState(false);
  const [editingAgendaId, setEditingAgendaId] = useState<number | null>(null);
  const [agendaForm, setAgendaForm] = useState<AgendaPayload>({ ...EMPTY_AGENDA_FORM });
  const [agendaFormError, setAgendaFormError] = useState('');
  const [agendaSaving, setAgendaSaving] = useState(false);

  const setAgendaField = (key: keyof AgendaPayload) => (value: string) =>
    setAgendaForm((current) => ({ ...current, [key]: value }));

  const setField = (key: keyof typeof EMPTY_FORM) => (value: string) => {
    setFormError('');
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const token = user?.token;
  const conferenceList = useApiData<ConferenceInfo[]>(
    token ? async () => (await fetchAllPages((page) => adminApi.conferences(token, page))).items : null,
    [token],
  );
  const conferences = conferenceList.data ?? [];
  const loading = conferenceList.loading || conferenceList.refreshing;
  const listError = conferenceList.error;
  /** Re-reads the list after a change, on pull-to-refresh and on retry. */
  const load = conferenceList.refresh;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormError('');
    setFieldErrors({});
    setFormVisible(true);
  };

  const openEdit = (conference: ConferenceInfo) => {
    setEditingId(conference.id);
    setForm({
      title: conference.title || '',
      conference_date: conference.conference_date || '',
      venue_name: conference.venue_name || '',
      venue_address: conference.venue_address || '',
      venue_city: conference.venue_city || '',
      venue_state: conference.venue_state || '',
      active_start_date: conference.active_start_date || '',
      active_end_date: conference.active_end_date || '',
      google_map_url: conference.google_map_url || '',
      status: conference.status === 'inactive' ? 'inactive' : 'active',
    });
    setFormError('');
    setFieldErrors({});
    setFormVisible(true);
  };

  const saveConference = async () => {
    if (!user?.token || busyRef.current) return;
    const errors = validateConference(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setFormError(Object.values(errors).filter(Boolean).join('\n'));
      return;
    }
    busyRef.current = true;
    setFormError('');
    setSaving(true);
    try {
      const payload: ConferencePayload = {
        ...form,
        title: form.title.trim(),
        venue_name: form.venue_name.trim(),
        venue_address: form.venue_address.trim(),
        venue_city: form.venue_city.trim(),
        venue_state: form.venue_state.trim(),
        google_map_url: form.google_map_url.trim(),
      };
      if (editingId) {
        await adminApi.updateConference(user.token, editingId, payload);
      } else {
        const result = await adminApi.createConference(user.token, payload);
        if (result.success !== true || !result.data?.id) {
          setFormError('Creation could not be confirmed. Check the conference list before retrying.');
          return;
        }
      }
      setFormVisible(false);
      notify('Conference saved', 'Your conference changes were saved.');
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'validation') {
        const serverErrors: Errors<keyof typeof EMPTY_FORM> = {};
        for (const key of Object.keys(EMPTY_FORM) as (keyof typeof EMPTY_FORM)[]) {
          const message = e.fieldError(key);
          if (message) serverErrors[key] = message;
        }
        setFieldErrors(serverErrors);
        setFormError(Object.values(serverErrors).join('\n') || e.message);
        return;
      }
      setFormError(errorMessage(e, 'Failed to save conference.'));
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  const confirmDelete = (conference: ConferenceInfo) => {
    confirmAction({
      title: 'Delete Conference',
      message: `Delete "${conference.title}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        if (!user?.token || busyRef.current) return;
        busyRef.current = true;
        try {
          await adminApi.deleteConference(user.token, conference.id);
          await load();
        } catch (e) {
          notify('Could not delete', errorMessage(e, 'Failed to delete.'));
        } finally {
          busyRef.current = false;
        }
      },
    });
  };

  const toggleStatus = (conference: ConferenceInfo) => {
    const next = conference.status === 'active' ? 'inactive' : 'active';
    // Status controls whether attendees can register, so it is confirmed rather than toggled on a stray tap.
    confirmAction({
      title: next === 'active' ? 'Activate conference?' : 'Deactivate conference?',
      message:
        next === 'active'
          ? `"${conference.title}" will accept registrations during its active dates.`
          : `"${conference.title}" will stop accepting registrations.`,
      confirmLabel: next === 'active' ? 'Activate' : 'Deactivate',
      onConfirm: async () => {
        if (!user?.token || busyRef.current) return;
        busyRef.current = true;
        try {
          await adminApi.updateConferenceStatus(user.token, conference.id, next);
          await load();
        } catch (e) {
          notify('Could not update status', errorMessage(e, 'Failed to update status.'));
        } finally {
          busyRef.current = false;
        }
      },
    });
  };

  const ticketRequest = useRef(0);
  const templateBusy = useRef(false);
  const loadTickets = async (conference: ConferenceInfo) => {
    if (!user?.token) return;
    const token = user.token;
    const requestId = ++ticketRequest.current;
    setTicketsLoading(true);
    setTicketsError('');
    try {
      // The endpoint pages 20 at a time; read them all so the list and its count are complete.
      const result = await fetchAllPages((page) => adminApi.tickets(token, conference.id, page));
      if (requestId !== ticketRequest.current) return;
      setTickets(result.items);
      setTicketTotal(result.total);
    } catch (e) {
      if (requestId === ticketRequest.current) setTicketsError(errorMessage(e, 'Failed to load tickets.'));
    } finally {
      if (requestId === ticketRequest.current) setTicketsLoading(false);
    }
  };

  const openTickets = (conference: ConferenceInfo) => {
    setTicketsConference(conference);
    setTickets([]);
    setTicketTotal(0);
    void loadTickets(conference);
  };

  const sendImport = async (conference: ConferenceInfo, file: UploadFile) => {
    if (!user?.token || busyRef.current) return;
    busyRef.current = true;
    setUploadingId(conference.id);
    setUploadingName(file.name);
    try {
      const res = await adminApi.importTickets(user.token, conference.id, file);
      if (res.success !== true) {
        notify('Import not confirmed', 'Check the conference ticket list before retrying.', undefined, 'warning');
        return;
      }
      // Show the imported tickets straight away so the result is visible, not just announced.
      openTickets(conference);
      notify('Tickets imported', 'Import confirmed. The ticket list shows the current conference total.');
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'validation') {
        const lines = importErrorLines(e);
        setImportReport({
          title: 'Import rejected',
          summary:
            lines.length > 0
              ? `Nothing was imported from ${file.name}. Fix the following and upload the file again.`
              : `${e.message} Nothing was imported from ${file.name}.`,
          lines,
        });
      } else if (e instanceof ApiError && e.status === 503) {
        notify('Ticket import temporarily unavailable', 'Keep your spreadsheet and try again later.');
      } else if (e instanceof ApiError && e.kind === 'too_large') {
        notify(
          'File too large for the server',
          `The server refused ${file.name} because of its size, before checking its contents. The app allows files up to ${formatBytes(TICKET_IMPORT_MAX_BYTES)}; if this file is smaller, the hosting upload limit needs to be raised.`,
        );
      } else {
        notify('Upload failed', errorMessage(e, 'Could not import tickets.'));
      }
    } finally {
      busyRef.current = false;
      setUploadingId(null);
      setUploadingName('');
    }
  };

  const uploadTickets = async (conference: ConferenceInfo) => {
    if (!user?.token || busyRef.current || uploadingId !== null) return;

    busyRef.current = true;
    let result: DocumentPicker.DocumentPickerResult;
    try {
      result = await DocumentPicker.getDocumentAsync({
        type: [XLSX_MIME, 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values'],
        // A readable file:// copy in the app cache; original provider URIs are not always readable.
        copyToCacheDirectory: true,
        multiple: false,
      });
    } catch {
      notify('Could not open the file picker', 'Please try again.');
      return;
    } finally {
      busyRef.current = false;
    }
    if (result.canceled || !result.assets?.length) return; // cancelling is not an error

    const asset = result.assets[0];
    const name = asset.name?.trim() || 'tickets.xlsx';
    const extension = name.includes('.') ? name.split('.').pop()?.toLowerCase() ?? '' : '';
    const knownExtension = TICKET_IMPORT_EXTENSIONS.find((allowed) => allowed === extension);
    if (!knownExtension) {
      notify('Unsupported file', `"${name}" is not a spreadsheet. Choose an .xlsx, .xls or .csv file.`);
      return;
    }

    const file: UploadFile = {
      uri: asset.uri,
      name,
      // The type is derived from the extension: pickers report inconsistent or empty MIME types for spreadsheets.
      mimeType: MIME_BY_EXTENSION[knownExtension],
      webFile: asset.file ?? null,
    };

    const size = asset.size ?? fileSize(file);
    if (size === 0) {
      notify('Empty file', `"${name}" is empty.`);
      return;
    }
    if (typeof size === 'number' && size > TICKET_IMPORT_MAX_BYTES) {
      notify('File too large', `"${name}" is ${formatBytes(size)}. The limit is ${formatBytes(TICKET_IMPORT_MAX_BYTES)}.`);
      return;
    }

    confirmAction({
      title: 'Import tickets?',
      message: `${name}${typeof size === 'number' ? ` (${formatBytes(size)})` : ''}\n\nwill be imported into "${conference.title}".`,
      confirmLabel: 'Import',
      onConfirm: () => void sendImport(conference, file),
    });
  };

  const downloadTicketTemplate = async () => {
    if (!user?.token || templateBusy.current) return;
    templateBusy.current = true;
    setDownloadingTemplate(true);
    try {
      const { bytes } = await adminApi.ticketTemplate(user.token);
      if (bytes.length < 4 || bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4) {
        notify('Download failed', 'The server did not return an Excel template.');
        return;
      }
      const outcome = await saveAndShareFile({
        bytes,
        fileName: 'ticket-import-template.xlsx',
        mimeType: XLSX_MIME,
        uti: 'org.openxmlformats.spreadsheetml.sheet',
        dialogTitle: 'Ticket Import Template',
      });
      notify('Template ready', outcome === 'saved' ? 'The ticket template was saved.' : 'The template was downloaded and the share sheet opened.');
    } catch (e) {
      notify('Download failed', errorMessage(e, 'Unable to download the ticket template.'));
    } finally {
      templateBusy.current = false;
      setDownloadingTemplate(false);
    }
  };

  const agendaRequest = useRef(0);
  const closeAgenda = () => {
    if (agendaSaving) return;
    agendaRequest.current++;
    setAgendaConference(null);
  };

  const openAgenda = async (conference: ConferenceInfo) => {
    const requestId = ++agendaRequest.current;
    setAgendaListError('');
    setAgendaConference(conference);
    setAgendaFormVisible(false);
    setAgendas([]);
    if (!user?.token) return;
    setAgendaLoading(true);
    try {
      const res = await agendaApi.list(user.token, conference.id);
      if (requestId !== agendaRequest.current) return;
      if (!Array.isArray(res.data) || res.data.some(row => !row?.id)) throw new Error('Invalid agenda response');
      setAgendas(res.data);
      setAgendaListError('');
    } catch (e) {
      if (requestId === agendaRequest.current) setAgendaListError(errorMessage(e, 'Failed to load agenda.'));
    } finally {
      if (requestId === agendaRequest.current) setAgendaLoading(false);
    }
  };

  const openAgendaCreate = () => {
    setEditingAgendaId(null);
    setAgendaForm({ ...EMPTY_AGENDA_FORM });
    setAgendaFormError('');
    setAgendaFormVisible(true);
  };

  const openAgendaEdit = (agenda: AgendaItem) => {
    setEditingAgendaId(agenda.id);
    setAgendaForm({
      session_name: agenda.session_name || '',
      presenter: agenda.presenter || '',
      session_date: agenda.session_date || '',
      duration: String(agenda.duration || ''),
      place: agenda.place || '',
      room: agenda.room || '',
    });
    setAgendaFormError('');
    setAgendaFormVisible(true);
  };

  const saveAgenda = async () => {
    if (!user?.token || !agendaConference || busyRef.current) return;
    if (
      !agendaForm.session_name.trim() || !agendaForm.presenter.trim() || !agendaForm.session_date ||
      !agendaForm.duration.trim() || !agendaForm.place.trim() || !agendaForm.room.trim()
    ) {
      setAgendaFormError('Please fill in all fields. Every field is required.');
      return;
    }
    if (!isDateOnly(agendaForm.session_date)) {
      setAgendaFormError('Choose a valid session date.');
      return;
    }
    if (!editingAgendaId && agendaForm.session_date < todayDateOnly()) {
      setAgendaFormError('New sessions must be dated today or later.');
      return;
    }
    busyRef.current = true;
    setAgendaFormError('');
    setAgendaSaving(true);
    try {
      const payload: AgendaPayload = {
        session_name: agendaForm.session_name.trim(),
        presenter: agendaForm.presenter.trim(),
        session_date: agendaForm.session_date,
        duration: agendaForm.duration.trim(),
        place: agendaForm.place.trim(),
        room: agendaForm.room.trim(),
      };
      if (editingAgendaId) {
        await agendaApi.update(user.token, agendaConference.id, editingAgendaId, payload);
      } else {
        await agendaApi.create(user.token, agendaConference.id, payload);
      }
      setAgendaFormVisible(false);
      notify('Agenda updated', 'Your session was saved.');
      await openAgenda(agendaConference);
    } catch (e) {
      setAgendaFormError(errorMessage(e, 'Failed to save session.'));
    } finally {
      busyRef.current = false;
      setAgendaSaving(false);
    }
  };

  const deleteAgenda = (agenda: AgendaItem) => {
    confirmAction({
      title: 'Delete Session',
      message: `Delete "${agenda.session_name}"?`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        if (!user?.token || !agendaConference || busyRef.current) return;
        busyRef.current = true;
        try {
          await agendaApi.remove(user.token, agendaConference.id, agenda.id);
          setAgendas((current) => current.filter((a) => a.id !== agenda.id));
        } catch (e) {
          notify('Could not delete', errorMessage(e, 'Failed to delete session.'));
        } finally {
          busyRef.current = false;
        }
      },
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={() => router.replace(homeRoute)}
            hitSlop={10}
            style={styles.backButton}
          >
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Conferences</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={theme.colors.primary} colors={["#7C3AED"]} />} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.titleRow}>
            <View>
              <Text style={styles.title}>Conferences</Text>
              {conferenceList.data ? <Text style={styles.subtitle}>
                {conferences.length} conference{conferences.length === 1 ? '' : 's'}
              </Text> : null}
            </View>
            <View style={styles.topActions}>
              <Pressable accessibilityLabel="Download ticket template" accessibilityRole="button" accessibilityState={{ busy: downloadingTemplate }} disabled={downloadingTemplate} onPress={() => void downloadTicketTemplate()} style={[styles.templateButton, downloadingTemplate && styles.dimmed]}>
                <SymbolView name={{ ios: 'arrow.down.doc', android: 'download', web: 'download' }} size={11} tintColor="#7040DF" />
                <Text style={styles.agendaText}>{downloadingTemplate ? 'Downloading…' : 'Download Template'}</Text>
              </Pressable>
              <Pressable accessibilityLabel="Create new conference" accessibilityRole="button" onPress={openCreate} style={styles.newButton}>
                <Text style={styles.newText}>＋ New</Text>
              </Pressable>
            </View>
          </View>

          {uploadingId !== null ? (
            <View accessibilityLiveRegion="polite" accessibilityRole="progressbar" style={styles.uploadBanner}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text numberOfLines={2} style={styles.uploadText}>
                Uploading {uploadingName} and waiting for ticket validation…
              </Text>
            </View>
          ) : null}
          {loading && !conferences.length ? <StateView kind="loading" message="Loading conferences…" /> : null}
          {listError ? (
            <View style={styles.errorBlock}>
              <Text accessibilityRole="alert" style={[styles.stateText, styles.errorText]}>{listError}</Text>
              <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retryButton}>
                <Text style={styles.retryText}>Try Again</Text>
              </Pressable>
            </View>
          ) : null}
          {!loading && !listError && !conferences.length ? (
            <Text style={styles.stateText}>No conferences yet. Tap ＋ New to create one.</Text>
          ) : null}

          {conferences.map((conference) => (
            <ConferenceCard
              key={conference.id}
              conference={conference}
              onEdit={() => openEdit(conference)}
              onDelete={() => confirmDelete(conference)}
              onToggleStatus={() => toggleStatus(conference)}
              onUploadTickets={() => uploadTickets(conference)}
              onViewTickets={() => openTickets(conference)}
              onManageAgenda={() => openAgenda(conference)}
              uploading={uploadingId === conference.id}
            />
          ))}
        </ScrollView>

        <Modal transparent visible={formVisible} animationType="slide" onRequestClose={() => { if (!saving) setFormVisible(false); }}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{editingId ? 'Edit Conference' : 'Create Conference'}</Text>
                <Pressable accessibilityLabel="Close" disabled={saving} onPress={() => setFormVisible(false)} hitSlop={10}>
                  <Text style={styles.modalClose}>✕</Text>
                </Pressable>
              </View>
              <ScrollView ref={formScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
                onContentSizeChange={() => { if (formError) formScroll.current?.scrollToEnd({ animated: false }); }}>
                <FormField label="Conference Name" value={form.title} onChangeText={setField('title')} placeholder="Cloud Adoption Summit 2026" error={fieldErrors.title} autoCapitalize="words" />
                <DateField label="Conference Date" required value={form.conference_date} onChange={setField('conference_date')} error={fieldErrors.conference_date} minimumDate={form.active_start_date || undefined} />
                <FormField label="Venue Name" value={form.venue_name} onChangeText={setField('venue_name')} placeholder="Hyatt Regency" error={fieldErrors.venue_name} autoCapitalize="words" />
                <FormField label="Venue Address" value={form.venue_address} onChangeText={setField('venue_address')} placeholder="5 Embarcadero Center" multiline error={fieldErrors.venue_address} />
                <FormField label="Venue City" value={form.venue_city} onChangeText={setField('venue_city')} placeholder="San Francisco" error={fieldErrors.venue_city} autoCapitalize="words" />
                <FormField label="Venue State" value={form.venue_state} onChangeText={setField('venue_state')} placeholder="CA" error={fieldErrors.venue_state} autoCapitalize="words" />
                <DateField label="Active Start Date" required value={form.active_start_date} onChange={setField('active_start_date')} error={fieldErrors.active_start_date} helper="First day attendees can register (inclusive)." />
                <DateField label="Active End Date" required value={form.active_end_date} onChange={setField('active_end_date')} error={fieldErrors.active_end_date} minimumDate={form.active_start_date || undefined} helper="Last day attendees can register (inclusive)." />
                <FormField label="Google Maps Link" value={form.google_map_url} onChangeText={setField('google_map_url')} placeholder="https://maps.google.com/..." error={fieldErrors.google_map_url} keyboardType="url" autoCapitalize="none" />

                <Text style={styles.formLabel}>Status</Text>
                <View style={styles.statusRow}>
                  {(['active', 'inactive'] as const).map((option) => (
                    <Pressable
                      key={option}
                      onPress={() => setForm((current) => ({ ...current, status: option }))}
                      style={[styles.statusOption, form.status === option && styles.statusOptionActive]}
                    >
                      <Text style={[styles.statusOptionText, form.status === option && styles.statusOptionTextActive]}>
                        {option === 'active' ? 'Active' : 'Inactive'}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {formError ? <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text> : null}

                <Pressable accessibilityRole="button" accessibilityState={{ busy: saving, disabled: saving }} disabled={saving} onPress={saveConference} style={styles.saveButton}>
                  <Text style={styles.saveText}>
                    {saving ? 'Saving...' : editingId ? 'Update Conference' : 'Create Conference'}
                  </Text>
                </Pressable>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        <Modal
          transparent
          visible={agendaConference !== null}
          animationType="slide"
          onRequestClose={closeAgenda}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  Agenda · {agendaConference?.title}
                </Text>
                <Pressable accessibilityLabel="Close" onPress={closeAgenda} hitSlop={10}>
                  <Text style={styles.modalClose}>✕</Text>
                </Pressable>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {!agendaFormVisible ? (
                  <>
                    <Pressable disabled={agendaLoading} onPress={openAgendaCreate} style={styles.saveButton}>
                      <Text style={styles.saveText}>＋ Add Session</Text>
                    </Pressable>

                    {agendaLoading ? <Text style={styles.stateText}>Loading sessions...</Text> : null}
                    {agendaListError ? (
                      <Text style={[styles.stateText, { color: theme.colors.danger }]}>{agendaListError}</Text>
                    ) : null}
                    {!agendaLoading && !agendaListError && !agendas.length ? (
                      <Text style={styles.stateText}>No sessions yet. Tap ＋ Add Session.</Text>
                    ) : null}

                    {agendas.map((agenda) => (
                      <View key={agenda.id} style={[styles.card, { borderTopColor: theme.colors.primary, marginBottom: 9 }]}>
                        <View style={styles.cardHeader}>
                          <Text style={[styles.statusPill, { backgroundColor: theme.colors.primary }]}>
                            {formatDateOnly(agenda.session_date)}
                          </Text>
                          <View style={styles.cardActions}>
                            <Pressable
                              accessibilityLabel={`Edit ${agenda.session_name}`}
                              onPress={() => openAgendaEdit(agenda)}
                              hitSlop={5} style={styles.iconAction}
                            >
                              <SymbolView
                                name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }}
                                size={14}
                                tintColor={theme.colors.primary}
                              />
                            </Pressable>
                            <Pressable
                              accessibilityLabel={`Delete ${agenda.session_name}`}
                              onPress={() => deleteAgenda(agenda)}
                              hitSlop={5} style={styles.deleteAction}
                            >
                              <SymbolView
                                name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                                size={14}
                                tintColor="#F05262"
                              />
                            </Pressable>
                          </View>
                        </View>
                        <Text style={styles.cardTitle}>{agenda.session_name}</Text>
                        <View style={styles.detailRow}>
                          <SymbolView name={{ ios: 'person', android: 'person', web: 'person' }} size={11} tintColor={theme.colors.textMuted} />
                          <Text style={styles.detailText}>{agenda.presenter}</Text>
                        </View>
                        <View style={styles.detailRow}>
                          <SymbolView name={{ ios: 'clock', android: 'schedule', web: 'schedule' }} size={11} tintColor={theme.colors.textMuted} />
                          <Text style={styles.detailText}>{String(agenda.duration)}</Text>
                        </View>
                        <View style={styles.detailRow}>
                          <SymbolView name={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }} size={11} tintColor={theme.colors.textMuted} />
                          <Text style={styles.detailText}>{[agenda.place, agenda.room].filter(Boolean).join(' · ')}</Text>
                        </View>
                      </View>
                    ))}
                  </>
                ) : (
                  <>
                    <FormField label="Session Name" value={agendaForm.session_name} onChangeText={setAgendaField('session_name')} placeholder="Opening Keynote" />
                    <FormField label="Presenter" value={agendaForm.presenter} onChangeText={setAgendaField('presenter')} placeholder="Dr. Angela Morrison" />
                    <DateField label="Session Date" required value={agendaForm.session_date} onChange={setAgendaField('session_date')} minimumDate={editingAgendaId ? undefined : todayDateOnly()} helper={editingAgendaId ? undefined : 'New sessions must be dated today or later.'} />
                    <FormField label="Duration" value={agendaForm.duration} onChangeText={setAgendaField('duration')} placeholder="60 min" />
                    <FormField label="Place" value={agendaForm.place} onChangeText={setAgendaField('place')} placeholder="Hyatt Regency SF" />
                    <FormField label="Room" value={agendaForm.room} onChangeText={setAgendaField('room')} placeholder="Main Hall" />

                    {agendaFormError ? <Text style={styles.formError}>{agendaFormError}</Text> : null}

                    <Pressable disabled={agendaSaving} onPress={saveAgenda} style={styles.saveButton}>
                      <Text style={styles.saveText}>
                        {agendaSaving ? 'Saving...' : editingAgendaId ? 'Update Session' : 'Add Session'}
                      </Text>
                    </Pressable>
                    <Pressable disabled={agendaSaving} onPress={() => setAgendaFormVisible(false)} style={[styles.saveButton, { backgroundColor: '#EFF1F7', marginTop: -10 }]}>
                      <Text style={[styles.saveText, { color: theme.colors.textMuted }]}>Back to Sessions</Text>
                    </Pressable>
                  </>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
          {agendaConference ? <FeedbackHost sheet /> : null}
        </Modal>

        <Modal
          transparent
          visible={ticketsConference !== null}
          animationType="slide"
          onRequestClose={() => { ticketRequest.current++; setTicketsConference(null); }}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle} numberOfLines={1}>Tickets · {ticketsConference?.title}</Text>
                  {!ticketsLoading && !ticketsError ? <Text style={styles.ticketCount}>{ticketTotal} ticket{ticketTotal === 1 ? '' : 's'}</Text> : null}
                </View>
                <Pressable accessibilityLabel="Close tickets" onPress={() => { ticketRequest.current++; setTicketsConference(null); }} hitSlop={10}>
                  <Text style={styles.modalClose}>✕</Text>
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {ticketsLoading ? <StateView kind="loading" message="Loading tickets…" /> : null}
                {ticketsError ? <Text style={[styles.stateText, { color: theme.colors.danger }]}>{ticketsError}</Text> : null}
                {!ticketsLoading && !ticketsError && !tickets.length ? <Text style={styles.stateText}>No tickets have been imported for this conference yet.</Text> : null}
                {tickets.map((ticket) => (
                  <View key={ticket.id} style={styles.ticketCard}>
                    <View style={styles.ticketHeader}>
                      <Text style={styles.ticketReference}>{ticket.ticket_reference}</Text>
                      <Text style={[styles.ticketStatus, ticket.status === 'unused' ? styles.ticketUnused : styles.ticketUsed]}>{ticket.status}</Text>
                    </View>
                    <Text style={styles.ticketName}>{ticket.ticket_holder_name || 'Unnamed attendee'}</Text>
                    {ticket.ticket_holder_email ? <Text style={styles.ticketDetail}>{ticket.ticket_holder_email}</Text> : null}
                    {ticket.ticket_source ? <Text style={styles.ticketDetail}>Source: {ticket.ticket_source}</Text> : null}
                  </View>
                ))}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
          {ticketsConference ? <FeedbackHost sheet /> : null}
        </Modal>

        <Modal transparent visible={importReport !== null} animationType="fade" onRequestClose={() => setImportReport(null)}>
          <View style={styles.modalBackdrop}>
            <View accessibilityViewIsModal style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text accessibilityRole="header" style={styles.modalTitle}>{importReport?.title}</Text>
                <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setImportReport(null)} hitSlop={10}>
                  <Text style={styles.modalClose}>✕</Text>
                </Pressable>
              </View>
              <Text style={styles.reportSummary}>{importReport?.summary}</Text>
              <ScrollView showsVerticalScrollIndicator>
                {importReport?.lines.map((line, index) => (
                  <Text key={`${index}-${line}`} selectable style={styles.reportLine}>
                    • {line}
                  </Text>
                ))}
              </ScrollView>
              <Pressable accessibilityRole="button" onPress={() => setImportReport(null)} style={styles.saveButton}>
                <Text style={styles.saveText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        {variant === 'superadmin' ? <SuperAdminTabBar activeTab="Events" /> : <AdminBottomNav active="events" />}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  safeArea: { flex: 1 },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: { flexShrink: 1, color: theme.colors.text, fontSize: theme.typography.secondary.fontSize, fontWeight: '800' },
  backButton: { width: 44, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 44 },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xxl },
  // Title and actions wrap onto separate lines on narrow screens instead of colliding.
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: theme.spacing.md,
  },
  title: { flexShrink: 1, color: theme.colors.text, fontSize: 23, fontWeight: '800' },
  subtitle: { flexShrink: 1, color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize, marginTop: 3 },
  topActions: { flexDirection: 'row', gap: theme.spacing.sm },
  templateButton: { minHeight: theme.touchTarget, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, paddingHorizontal: theme.spacing.md, backgroundColor: theme.colors.primarySoft },
  agendaButton: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.primarySoft,
  },
  agendaText: { color: '#7040DF', fontSize: theme.typography.caption.fontSize, fontWeight: '700' },
  newButton: {
    minHeight: theme.touchTarget,
    justifyContent: 'center',
    borderRadius: 10,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: '#6D2DE6',
  },
  newText: { color: theme.colors.surface, fontSize: 14, fontWeight: '800' },
  stateText: { padding: theme.spacing.xl, textAlign: 'center', color: theme.colors.textMuted, fontSize: theme.typography.secondary.fontSize },
  card: {
    marginBottom: 11,
    borderTopWidth: 4,
    borderRadius: theme.radius.lg,
    padding: 11,
    backgroundColor: theme.colors.surface,
    shadowColor: theme.colors.textSecondary,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    overflow: 'hidden',
    borderRadius: 8,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    color: theme.colors.surface,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '800',
  },
  cardActions: { flexDirection: 'row', gap: 6 },
  iconAction: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: theme.colors.primarySoft,
  },
  deleteAction: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: theme.colors.dangerSoft,
  },
  cardTitle: { color: '#202B40', fontSize: theme.typography.secondary.fontSize, fontWeight: '800', marginTop: theme.spacing.sm },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  detailText: { color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 9,
    backgroundColor: theme.colors.border,
  },
  stats: { flexDirection: 'row', gap: 18 },
  statValue: { color: '#1F2A40', fontSize: theme.typography.secondary.fontSize, fontWeight: '800' },
  statLabel: { color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize, fontWeight: '400' },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(25, 34, 53, 0.38)',
  },
  modalCard: {
    maxHeight: '88%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: { flexShrink: 1, color: theme.colors.text, fontSize: 16, fontWeight: '800' },
  modalClose: { color: theme.colors.textMuted, fontSize: 16, fontWeight: '700', padding: 4 },
  ticketCount: { color: theme.colors.textMuted, fontSize: theme.typography.secondary.fontSize, marginTop: 2 },
  ticketCard: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, padding: theme.spacing.md, marginBottom: 9, backgroundColor: '#FBFBFD' },
  ticketHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm },
  ticketReference: { color: '#202B40', fontSize: theme.typography.secondary.fontSize, fontWeight: '800', flex: 1 },
  ticketStatus: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, fontSize: theme.typography.caption.fontSize, fontWeight: '800', textTransform: 'capitalize' },
  ticketUnused: { color: '#047857', backgroundColor: '#D1FAE5' },
  ticketUsed: { color: theme.colors.textMuted, backgroundColor: '#E5E7EB' },
  ticketName: { color: theme.colors.textSecondary, fontSize: theme.typography.caption.fontSize, fontWeight: '700', marginTop: 7 },
  ticketDetail: { color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize, marginTop: 3 },
  formField: { marginBottom: 10 },
  formLabel: { color: theme.colors.textSecondary, fontSize: theme.typography.secondary.fontSize, lineHeight: 18, fontWeight: '600', marginBottom: 6 },
  formInput: {
    minHeight: 48,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E3E7EF',
    paddingHorizontal: 11,
    backgroundColor: '#FBFBFD',
    color: '#21243D',
    fontSize: theme.typography.body.fontSize,
  },
  formInputMultiline: { minHeight: 72, paddingTop: 10, textAlignVertical: 'top' },
  statusRow: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  statusOption: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E3E7EF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FBFBFD',
  },
  statusOptionActive: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  statusOptionText: { color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize, fontWeight: '700' },
  statusOptionTextActive: { color: theme.colors.primary, fontWeight: '800' },
  formError: { color: theme.colors.danger, fontSize: theme.typography.caption.fontSize, marginBottom: 10, textAlign: 'center' },
  saveButton: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xl,
    backgroundColor: '#6D2DE6',
  },
  saveText: { color: theme.colors.surface, fontSize: theme.typography.body.fontSize, fontWeight: '800' },
  requiredMark: { color: theme.colors.danger, fontWeight: '700' },
  formInputError: { borderColor: theme.colors.danger },
  fieldError: { color: theme.colors.danger, fontSize: theme.typography.secondary.fontSize, lineHeight: 18, marginTop: 4 },
  dimmed: { opacity: 0.5 },
  uploadBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: theme.spacing.md, borderRadius: 10, backgroundColor: theme.colors.primarySoft, marginBottom: theme.spacing.md },
  uploadText: { flex: 1, color: '#4B2FB5', fontSize: 14, lineHeight: 20, fontWeight: '600' },
  errorBlock: { alignItems: 'center' },
  errorText: { color: theme.colors.danger },
  retryButton: { minHeight: theme.touchTarget, paddingHorizontal: theme.spacing.xl, justifyContent: 'center', borderRadius: 10, backgroundColor: theme.colors.primarySoft, marginBottom: theme.spacing.md },
  retryText: { color: '#6F32E5', fontSize: theme.typography.body.fontSize, fontWeight: '700' },
  reportSummary: { color: theme.colors.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 10 },
  reportLine: { color: theme.colors.text, fontSize: 14, lineHeight: 20, marginBottom: 6 },
});
