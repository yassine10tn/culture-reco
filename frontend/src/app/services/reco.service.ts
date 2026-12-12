import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { RecoRequest, RecoResponse } from '../models/film.model';
import { API_URL } from './api-url';

@Injectable({ providedIn: 'root' })
export class RecoService {
  private readonly http = inject(HttpClient);

  recommend(request: RecoRequest): Observable<RecoResponse> {
    return this.http.post<RecoResponse>(`${API_URL}/recommendations`, request);
  }
}