import { RecoResponse } from './film.model';

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: number;
  role: ChatRole;
  text: string;
  /** Resume des filtres appliques (messages utilisateur). */
  meta?: string;
  /** Recommandations (messages assistant). */
  reco?: RecoResponse;
  error?: boolean;
}