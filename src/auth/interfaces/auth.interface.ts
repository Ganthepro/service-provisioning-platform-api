import { User } from 'src/users/users.schema';

export interface AuthData {
  accessToken: string;
  refreshToken: string;
  user: User;
}
