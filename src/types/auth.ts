// types
import { UserProfile } from 'types/user-profile';

// ==============================|| TYPES - AUTH ||============================== //

export interface JWTData {
  userId: string;
}

export type JWTContextType = {
  isLoggedIn: boolean;
  isInitialized?: boolean;
  user?: UserProfile | null | undefined;
  logout: () => void;
  login: (username: string, password: string, options?: { domain?: string; keepLoggedIn?: boolean }) => Promise<void>;
  /** Sign In with Microsoft (mode dummy: masuk sebagai akun dummy; mode api belum diimplementasi) */
  loginWithMicrosoft: () => Promise<void>;
  register: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: VoidFunction;
};

export interface InitialLoginContextProps {
  isLoggedIn: boolean;
  isInitialized?: boolean;
  user?: UserProfile | null | undefined;
}
