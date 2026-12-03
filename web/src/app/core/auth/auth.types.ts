export interface AuthUser {
  id: string;
  username: string;
  email: string;
  settings: { locale: string; theme: string };
}
