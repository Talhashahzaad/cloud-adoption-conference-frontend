import { errorMessage } from '../../services/http';
import * as theme from '../../theme/tokens';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import UserManagementList from './UserManagementList';

type AdminRecord = {
  id?: number | string;
  name?: string;
  email?: string;
  status?: string;
  is_active?: boolean;
  role?: string;
};

const avatarColors = [theme.colors.primary, theme.colors.success, theme.colors.warning, '#8B5CF6', theme.colors.danger];

/** users.status is approved/rejected/pending on the API; admins read that as Active/Inactive. */
function toStatusLabel(status?: string, isActive?: boolean): string {
  const value = (status || '').toLowerCase();
  if (value === 'rejected' || value === 'inactive' || value === 'disabled' || isActive === false) return 'Inactive';
  if (value === 'pending') return 'Pending';
  return 'Active';
}

function toAdminRow(admin: AdminRecord, index: number): string[] {
  const name = admin.name || 'Unnamed Admin';
  const initials = name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AD';
  const status = toStatusLabel(admin.status, admin.is_active);
  return [initials, name, admin.email || 'No email address', avatarColors[index % avatarColors.length], status, String(admin.id || '')];
}

export default function AdminUsers() {
  const { user } = useAuth();
  const token = user?.token;
  const [admins, setAdmins] = useState<string[][]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdmins = useCallback(async () => {
    if (!token) {
      setAdmins([]);
      setError('Please sign in again to view admins.');
      setIsLoading(false);
      return;
    }

    // Admin details is the configured source for the Super Admin's Admin Users list.
    const endpoint = '/admin/admins';

    setIsLoading(true);
    setError(null);
    try {
      const response = await apiRequest<AdminRecord[] | { data?: AdminRecord[] }>(endpoint, { token: token });
      const payload = response.data;
      const records = Array.isArray(payload) ? payload : payload?.data;
      if (!Array.isArray(records) || records.some(item => !item?.id)) throw new Error('Invalid admin list');
      setAdmins(records.map(toAdminRow));
    } catch (requestError) {
      setAdmins([]);
      setError(errorMessage(requestError, 'Unable to load admin users.'));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const deleteAdmin = async (adminId: string) => {
    if (!token) throw new Error('Please sign in again to delete an admin.');
    const endpoint = '/admin/admins';
    await apiRequest(`${endpoint}/${adminId}`, { method: 'DELETE', token: token });
    await loadAdmins();
  };

  const viewAdmin = async (adminId: string): Promise<Record<string, unknown>> => {
    if (!token) throw new Error('Please sign in again to view admin details.');
    const endpoint = '/admin/admins';
    const response = await apiRequest<Record<string, unknown>>(`${endpoint}/${adminId}`, { token: token });
    return response.data || {};
  };

  useFocusEffect(useCallback(() => { void loadAdmins(); }, [loadAdmins]));

  return <UserManagementList admin people={admins} isLoading={isLoading} error={error} onDeleteAdmin={deleteAdmin} onViewAdmin={viewAdmin} />;
}
