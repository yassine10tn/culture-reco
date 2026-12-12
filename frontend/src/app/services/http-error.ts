import { HttpErrorResponse } from '@angular/common/http';

interface ApiError {
  detail?: string | { msg: string }[];
}

/** Transforme une erreur HTTP (FastAPI) en message lisible. */
export function errorMessage(err: HttpErrorResponse): string {
  if (err.status === 0) {
    return 'API injoignable : verifie que uvicorn tourne sur le port 8000.';
  }
  const body = err.error as ApiError | null;
  const detail = body?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg).join(' ; ');
  }
  return `Erreur ${err.status}`;
}