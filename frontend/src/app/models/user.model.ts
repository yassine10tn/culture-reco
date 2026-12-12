/** Union de litteraux : seuls ces deux roles existent. */
export type Role = 'admin' | 'user';

export interface User {
  id: number;
  username: string;
  role: Role;
}

export interface RegisterPayload {
  username: string;
  password: string;
}

/** Reponse de POST /auth/login */
export interface AuthResponse {
  access_token: string;
  token_type: string;
  role: Role;
  username: string;
}

/** Session conservee cote client. */
export interface Session {
  token: string;
  username: string;
  role: Role;
}