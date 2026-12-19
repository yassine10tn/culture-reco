import { Role } from './user.model';

export type AccountStatus = 'active' | 'inactive';

export interface AdminUser {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  created_at: string | null;
  last_login_at: string | null;
  likes: number;
  dislikes: number;
  recos: number;
}

export interface AdminUserPage {
  items: AdminUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminUserQuery {
  q?: string;
  role?: Role | '';
  status?: AccountStatus | '';
  page?: number;
  page_size?: number;
}

/** Modification partielle : seules les proprietes presentes sont envoyees. */
export interface AdminUserPatch {
  role?: Role;
  is_active?: boolean;
}

export interface PasswordReset {
  username: string;
  temporary_password: string;
}

export interface TopFilm {
  movie_id: number;
  title: string;
  year: number;
  likes: number;
}

export interface GenreCount {
  genre: string;
  count: number;
}

export interface DayCount {
  date: string;
  count: number;
}

export interface RecentQuery {
  id: number;
  username: string | null;
  query: string;
  filters: string;
  source: string;
  latency_ms: number;
  n_results: number;
  created_at: string;
}

export interface AdminStats {
  users_total: number;
  users_active: number;
  admins: number;
  new_users_7d: number;
  films_total: number;
  likes_total: number;
  dislikes_total: number;
  recos_total: number;
  recos_7d: number;
  llm_rate: number | null;
  avg_latency_ms: number | null;
  recos_per_day: DayCount[];
  top_liked: TopFilm[];
  genres_liked: GenreCount[];
  recent_queries: RecentQuery[];
}

export interface AuditEntry {
  id: number;
  admin_username: string;
  action: string;
  target: string;
  created_at: string;
}
