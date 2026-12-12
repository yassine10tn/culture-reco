export type FeedbackValue = 'like' | 'dislike';

export interface Film {
  id: number;
  title: string;
  year: number;
  genres: string[];
  countries: string[];
  director: string;
  language: string;
  vote_average: number;
  popularity: number;
  overview: string;
  keywords: string[];
  cast: string[];
}

/** Donnees envoyees par l'admin (proprietes optionnelles). */
export interface FilmInput {
  title: string;
  overview: string;
  year: number;
  genres?: string[];
  keywords?: string[];
  countries?: string[];
  cast?: string[];
  director?: string;
  language?: string;
  vote_average?: number;
}

export interface FilmPage {
  items: Film[];
  total: number;
  page: number;
  page_size: number;
}

export interface FilmQuery {
  q?: string;
  genre?: string;
  year_min?: number;
  year_max?: number;
  page?: number;
  page_size?: number;
}

export interface Feedback {
  movie_id: number;
  value: FeedbackValue;
  title: string;
  year: number;
}

export interface RecoRequest {
  query: string;
  genres?: string[];
  countries?: string[];
  year_min?: number;
  year_max?: number;
  top_k?: number;
}

export interface RecoFilm {
  id: number;
  title: string;
  year: number;
  genres: string[];
  director: string;
  vote_average: number;
  overview: string;
  score: number;
}

export interface RecoResponse {
  recommendations: RecoFilm[];
  explanation: string;
  source: string;
}