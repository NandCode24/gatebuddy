import { auth } from '@/lib/auth/server';

export interface AuthUser {
  userId: string;
  email: string;
  name: string;
}

export async function getAuthenticatedUser(): Promise<AuthUser | null> {
  const { data } = await auth.getSession();
  if (!data?.user?.id || !data.user.email) {
    return null;
  }
  return {
    userId: data.user.id,
    email: data.user.email,
    name: data.user.name || data.user.email.split('@')[0],
  };
}
