import * as theme from '../../theme/tokens';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import { useAuth } from '../../context/AuthContext';
import { adminUsersApi, apiRequest, errorMessage } from '../../services/api';

type AdminForm = {
  name: string;
  email: string;
  phone: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  area_of_interest: string;
  linkedin_url: string;
  remarks: string;
  status: 'active' | 'inactive';
};

const initialForm: AdminForm = {
  name: '',
  email: '',
  phone: '',
  company_name: '',
  designation: '',
  city: '',
  state: '',
  area_of_interest: '',
  linkedin_url: '',
  remarks: '',
  status: 'active',
};

const fields: {
  key: Exclude<
    keyof AdminForm,
    'status'
  >;
  label: string;
  keyboardType?: 'email-address' | 'phone-pad' | 'url';
}[] = [
    {
      key: 'name',
      label: 'Name',
    },
    {
      key: 'email',
      label: 'Email address',
      keyboardType: 'email-address',
    },
    {
      key: 'phone',
      label: 'Phone',
      keyboardType: 'phone-pad',
    },
    {
      key: 'company_name',
      label: 'Company name',
    },
    {
      key: 'designation',
      label: 'Designation',
    },
    {
      key: 'city',
      label: 'City',
    },
    {
      key: 'state',
      label: 'State',
    },
    {
      key: 'area_of_interest',
      label: 'Area of interest',
    },
    {
      key: 'linkedin_url',
      label: 'LinkedIn URL',
      keyboardType: 'url',
    },
    {
      key: 'remarks',
      label: 'Remarks',
    },
  ];

export default function AdminEditScreen() {
  const router = useRouter();

  const { id } = useLocalSearchParams<{
    id: string;
  }>();

  const { user } = useAuth();

  const [form, setForm] = useState<AdminForm>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof AdminForm, value: string) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const token = user?.token;
  // Preconditions are derived rather than stored, so nothing is set synchronously in the effect below.
  const missing = !token ? 'Please sign in again.' : !id ? 'Admin ID is missing.' : null;

  /*
   * Get Admin Details
   */
  useEffect(() => {
    if (!token || !id) return;
    let active = true;

    adminUsersApi
      .show(token, id)
      .then((response) => {
        if (!active) return;
        const result = response.data;
        const status = String(result?.status ?? '').toLowerCase();
        setForm({
          name: result?.name ?? '',
          email: result?.email ?? '',
          phone: result?.phone ?? '',
          company_name: result?.company_name ?? '',
          designation: result?.designation ?? '',
          city: result?.city ?? '',
          state: result?.state ?? '',
          area_of_interest: result?.area_of_interest ?? '',
          linkedin_url: result?.linkedin_url ?? '',
          remarks: result?.remarks ?? '',
          // API stores approved/rejected; the form shows it as active/inactive.
          status: ['inactive', 'rejected', 'disabled'].includes(status) ? 'inactive' : 'active',
        });
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (active) setError(errorMessage(requestError, 'Unable to load admin details.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, token]);

  /*
   * Update Admin
   */
  const submit = async () => {
    if (!user?.token) {
      setError('Please sign in again to update admin.');
      return;
    }

    if (!id) {
      setError('Admin ID is missing.');
      return;
    }

    if (!form.name) {
      setError('Name is required.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const baseUrl =
        '/admin/admins';

      const body: Partial<AdminForm> = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        company_name: form.company_name,
        designation: form.designation,
        city: form.city,
        state: form.state,
        area_of_interest: form.area_of_interest,
        linkedin_url: form.linkedin_url,
        remarks: form.remarks,
      };

      await apiRequest(`${baseUrl}/${id}`, {
        method: 'PUT',
        token: user.token,
        body,
      });

      // The API updates account state through its dedicated status route,
      // rather than through the general administrator update endpoint.
      await apiRequest(`${baseUrl}/${id}/status`, {
        method: 'PATCH',
        token: user.token,
        body: {
          status: form.status,
        },
      });

      router.replace('/superadmin-admin-users');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to update admin.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />

      <SafeAreaView style={styles.safe}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            style={styles.backButton}
          >
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={20} tintColor={theme.colors.primary} />
          </Pressable>

          <Text style={styles.headerTitle}>
            Edit Admin
          </Text>

          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView
          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : undefined
          }
          style={styles.flex}
        >
          {isLoading && !missing ? (
            <View style={styles.loader}>
              <ActivityIndicator
                size="small"
                color={theme.colors.primary}
              />

              <Text style={styles.loadingText}>
                Loading admin...
              </Text>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.title}>
                Edit Admin
              </Text>

              <Text style={styles.subtitle}>
                Update administrator account details
              </Text>

              {(error ?? missing) ? (
                <Text style={styles.error}>
                  {error ?? missing}
                </Text>
              ) : null}

              {/* Normal Fields */}
              {fields.map((field) => (
                <View
                  key={field.key}
                  style={styles.field}
                >
                  <Text style={styles.label}>
                    {field.label.toUpperCase()}
                  </Text>

                  <TextInput
                    value={form[field.key]}
                    onChangeText={(value) =>
                      update(field.key, value)
                    }
                    editable={field.key !== 'email'}
                    selectTextOnFocus={field.key !== 'email'}
                    autoCapitalize={
                      field.key === 'email' ||
                        field.key === 'linkedin_url'
                        ? 'none'
                        : 'words'
                    }
                    keyboardType={
                      field.keyboardType
                    }
                    placeholder={field.label}
                    placeholderTextColor="#96A0B0"
                    style={[
                      styles.input,
                      field.key === 'email' && styles.readOnlyInput,
                    ]}
                  />
                </View>
              ))}

              <View style={styles.field}>
                <Text style={styles.label}>STATUS</Text>
                <View style={styles.statusOptions}>
                  {(['active', 'inactive'] as const).map((status) => (
                    <Pressable
                      key={status}
                      accessibilityRole="button"
                      accessibilityState={{ selected: form.status === status }}
                      onPress={() => update('status', status)}
                      style={[styles.statusOption, form.status === status && styles.selectedStatusOption]}
                    >
                      <Text style={[styles.statusOptionText, form.status === status && styles.selectedStatusOptionText]}>
                        {status === 'active' ? 'Active' : 'Inactive'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Update Button */}
              <Pressable
                disabled={isSaving}
                onPress={() => void submit()}
                style={[
                  styles.submit,
                  isSaving && styles.disabled,
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.surface}
                  />
                ) : (
                  <Text style={styles.submitText}>
                    Update Admin
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          )}
        </KeyboardAvoidingView>

        <SuperAdminTabBar activeTab="Users" />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  safe: {
    flex: 1,
  },

  flex: {
    flex: 1,
  },

  header: {
    minHeight: 54,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
  },

  headerTitle: { flexShrink: 1,
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '800',
  },

  headerSpacer: {
    width: 18,
  },

  backButton: {
    width: 32,
    minHeight: theme.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },

  content: {
    padding: theme.spacing.lg,
    paddingBottom: 30,
  },

  title: { flexShrink: 1,
    color: theme.colors.text,
    fontSize: theme.typography.screenTitle.fontSize,
    fontWeight: '800',
  },

  subtitle: { flexShrink: 1,
    marginTop: 3,
    marginBottom: theme.spacing.lg,
    color: theme.colors.textMuted,
    fontSize: theme.typography.secondary.fontSize,
  },

  error: { flexShrink: 1,
    marginBottom: theme.spacing.md,
    padding: 10,
    borderRadius: 8,
    color: theme.colors.danger,
    backgroundColor: theme.colors.dangerSoft,
    fontSize: theme.typography.secondary.fontSize,
  },

  field: {
    marginBottom: theme.spacing.md,
  },

  label: {
    marginBottom: 6,
    color: theme.colors.textMuted,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '800',
    letterSpacing: 0.4,
  },

  input: {
    minHeight: theme.touchTarget,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: '#DDE4ED',
    borderRadius: 8,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontSize: theme.typography.secondary.fontSize,
  },
  readOnlyInput: {
    backgroundColor: '#EEF1F5',
    color: theme.colors.textMuted,
  },

  statusOptions: {
    flexDirection: 'row',
    gap: 10,
  },

  statusOption: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DDE4ED',
    borderRadius: 8,
    backgroundColor: theme.colors.surface,
  },

  selectedStatusOption: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },

  statusOptionText: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.secondary.fontSize,
    fontWeight: '700',
  },

  selectedStatusOptionText: {
    color: theme.colors.primary,
  },

  submit: {
    height: 46,
    marginTop: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
  },

  disabled: {
    opacity: 0.65,
  },

  submitText: {
    color: theme.colors.surface,
    fontSize: theme.typography.secondary.fontSize,
    fontWeight: '800',
  },

  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingText: {
    marginTop: 10,
    color: theme.colors.textMuted,
    fontSize: theme.typography.secondary.fontSize,
  },
});
