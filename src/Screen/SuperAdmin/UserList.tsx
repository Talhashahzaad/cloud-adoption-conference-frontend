import * as theme from '../../theme/tokens';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, fetchAllPages, registrationApi, type RegistrationEntry } from '../../services/api';
import UserManagementList from './UserManagementList';

const avatarColors = [theme.colors.primary, theme.colors.success, '#0095C8', theme.colors.warning];

function toPerson(entry: RegistrationEntry, index: number): string[] {
  const name = entry.user?.name?.trim() || 'Unnamed attendee';
  const initials = name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'A';
  const status = entry.approval_status ? `${entry.approval_status[0].toUpperCase()}${entry.approval_status.slice(1)}` : 'Registered';

  return [initials, name, entry.user?.email || 'No email address', avatarColors[index % avatarColors.length], status];
}

export default function UserList() {
  const { user } = useAuth();
  const token = user?.token;
  const [people, setPeople] = useState<string[][]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!token) {
      setPeople([]);
      setError('Please sign in again to view registered users.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchAllPages((page) => registrationApi.list(token, undefined, page));
      setPeople(result.items.map(toPerson));
    } catch (requestError) {
      setPeople([]);
      setError(errorMessage(requestError, 'Unable to load registered users.'));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { void loadUsers(); }, [loadUsers]));

  return <UserManagementList people={people} isLoading={isLoading} error={error} />;
}
