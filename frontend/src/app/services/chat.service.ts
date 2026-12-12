import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

import { ChatMessage } from '../models/chat.model';
import { RecoRequest } from '../models/film.model';
import { errorMessage } from './http-error';
import { RecoService } from './reco.service';

/** Etat partage : la conversation survit a la navigation entre les pages. */
@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly reco = inject(RecoService);

  private nextId = 1;
  private owner = '';
  private readonly _messages = signal<ChatMessage[]>([]);
  private readonly _loading = signal(false);

  readonly messages = this._messages.asReadonly();
  readonly loading = this._loading.asReadonly();

  /** Repart d'une conversation vide si un autre utilisateur se connecte. */
  ensureOwner(username: string): void {
    if (this.owner !== username) {
      this._messages.set([]);
      this.owner = username;
    }
  }

  clear(): void {
    this._messages.set([]);
  }

  send(request: RecoRequest, meta?: string): void {
    if (this._loading()) {
      return;
    }
    this.push({ role: 'user', text: request.query, meta });
    this._loading.set(true);

    this.reco.recommend(request).subscribe({
      next: (res) => {
        this.push({ role: 'assistant', text: res.explanation, reco: res });
        this._loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.push({ role: 'assistant', text: errorMessage(err), error: true });
        this._loading.set(false);
      },
    });
  }

  private push(message: Omit<ChatMessage, 'id'>): void {
    this._messages.update((list) => [...list, { ...message, id: this.nextId++ }]);
  }
}