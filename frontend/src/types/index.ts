export interface RegisterData {
  email: string;
  username: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface User {
  id: number;
  email: string;
  username: string;
  is_active: boolean;
}

export interface AnimeData {
  id: number;
  title: string;
  japaneseTitle: string;
  image: string;
  bannerImage?: string;
  match?: number;
  tags: string[];
  year: number;
  episodes: number;
  status: string;
  studio: string;
  rating: number;
  synopsis: string;
  aired?: string;
  rank?: number;
  score?: string;
}

export interface Genre {
  name: string;
  description?: string;
  anime_count?: number;
}
