export type AuthUser = { id: string; username: string; email: string };

export type UserProfile = AuthUser & {
  settings: { locale: string; theme: string };
};

export type UserCredentials = {
  user: AuthUser;
  passwordHash: string;
  isActive: boolean;
};
