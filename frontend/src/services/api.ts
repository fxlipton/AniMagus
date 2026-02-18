const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export interface Anime {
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

export interface User {
  id: number;
  email: string;
  username: string;
  is_active: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  username: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
}

export interface WatchedAnime {
  anime_id: number;
  title_english: string | null;
  title_romaji: string | null;
  cover_image: string | null;
  user_score: number | null;
  watch_status: string | null;
  episodes_watched: number | null;
}

export interface WatchlistAnime {
  anime_id: number;
  title_english: string | null;
  title_romaji: string | null;
  cover_image: string | null;
  priority: number | null;
}

export interface Genre {
  name: string;
  description?: string;
  anime_count?: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export function convertAnime(data: any): Anime {
  const backendAnime = data.anime || data;

  let allTags: string[] = [];
  
  if (backendAnime.genres && Array.isArray(backendAnime.genres)) {
    allTags = [...backendAnime.genres];
  }
  
  if (backendAnime.tags && Array.isArray(backendAnime.tags)) {
    backendAnime.tags.forEach((t: any) => {
      const tagName = typeof t === 'string' ? t : t?.name;
      if (tagName && !allTags.includes(tagName)) {
        allTags.push(tagName);
      }
    });
  }

  const matchScore = backendAnime.match_score || backendAnime.recommendation_score;

  let studioName = 'Unknown Studio';
  if (backendAnime.studios && Array.isArray(backendAnime.studios) && backendAnime.studios.length > 0) {
    studioName = backendAnime.studios[0]?.name || 'Unknown Studio';
  }

  return {
    id: backendAnime.id || backendAnime.anime_id, 
    title: backendAnime.title_english || backendAnime.title_romaji || backendAnime.title || 'Unknown',
    japaneseTitle: backendAnime.title_romaji || backendAnime.title_native || '',
    image: backendAnime.cover_image_large || backendAnime.cover_image || 'https://via.placeholder.com/300x400',
    bannerImage: backendAnime.banner_image || backendAnime.cover_image_large || backendAnime.cover_image,
    tags: allTags,
    year: backendAnime.season_year || backendAnime.year || 0,
    episodes: backendAnime.episodes || 0,
    status: backendAnime.status === 'FINISHED' ? 'Completed' : backendAnime.status === 'RELEASING' ? 'Airing' : backendAnime.status || 'Unknown',
    studio: studioName,
    rating: backendAnime.average_score ? backendAnime.average_score / 10 : (backendAnime.score ? backendAnime.score / 10 : 0),
    synopsis: backendAnime.description?.replace(/<[^>]*>/g, '') || 'No synopsis available.',
    aired: backendAnime.start_date || '',
    match: matchScore ? Math.round(matchScore) : undefined,
  };
}

async function apiCall<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new ApiError(response.status, error.detail || 'Request failed');
  }

  return response.json();
}

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiCall<AuthResponse>('/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    localStorage.setItem('token', response.access_token);
    return response;
  },

  register: async (data: RegisterData): Promise<User> => {
    return apiCall<User>('/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  logout: () => {
    localStorage.removeItem('token');
  },

  getCurrentUser: async (): Promise<User> => {
    return apiCall<User>('/users/me');
  },

  isAuthenticated: (): boolean => {
    return !!localStorage.getItem('token');
  },
};


export const animeApi = {
  getList: async (params: {
    page?: number;
    limit?: number;
    genre?: string;
    status?: string;
    season?: string;
    year?: number;
    sort_by?: string;
  } = {}): Promise<Anime[]> => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });

    const results = await apiCall<any[]>(`/anime?${searchParams.toString()}`);
    
    if (!Array.isArray(results)) {
        console.error("API Error: getList expected an array but got:", results);
        return [];
    }

    return results.map(convertAnime);
  },

  search: async (query: string, limit = 20): Promise<Anime[]> => {
    const results = await apiCall<any[]>(`/anime/search?q=${encodeURIComponent(query)}&limit=${limit}`);
    return Array.isArray(results) ? results.map(convertAnime) : [];
  },

  searchAdvanced: async (params: {
    query?: string;
    genres?: string[];
    tags?: string[];
    limit?: number;
  }): Promise<Anime[]> => {
    try {
      const results = await apiCall<any[]>('/anime/search/advanced', {
        method: 'POST',
        body: JSON.stringify({
          query: params.query && params.query.trim() ? params.query.trim() : null,
          genres: params.genres && params.genres.length > 0 ? params.genres : null,
          tags: params.tags && params.tags.length > 0 ? params.tags : null,
          limit: params.limit || 50,
        }),
      });
      return Array.isArray(results) ? results.map(convertAnime) : [];
    } catch (error) {
      console.error('Advanced search failed:', error);
      return [];
    }
  },

  getById: async (id: number): Promise<Anime> => {
    if (!id || isNaN(id)) {
      throw new Error('Invalid anime ID');
    }
    
    try {
      console.log('API: Fetching anime by ID:', id);
      const response = await fetch(`${API_BASE_URL}/anime/${id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('token') 
            ? { 'Authorization': `Bearer ${localStorage.getItem('token')}` } 
            : {}),
        },
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
        console.error('API: getById error response:', response.status, errorData);
        throw new ApiError(response.status, errorData.detail || `HTTP ${response.status}`);
      }
      
      const anime = await response.json();
      console.log('API: Received anime data:', anime);
      
      if (!anime || !anime.id) {
        throw new Error('Invalid anime data received');
      }
      
      const converted = convertAnime(anime);
      console.log('API: Converted anime:', converted);
      return converted;
    } catch (error) {
      console.error('API: getById failed:', error);
      if (error instanceof ApiError) {
        throw error;
      }
      throw new Error(`Failed to fetch anime: ${error instanceof Error ? error.message : 'Network error'}`);
    }
  },

  getByIdRaw: async (id: number): Promise<any> => {
    return apiCall<any>(`/anime/${id}`);
  },

  getTrending: async (limit = 20): Promise<Anime[]> => {
    const results = await apiCall<any[]>(`/trending?limit=${limit}`);
    return Array.isArray(results) ? results.map(convertAnime) : [];
  },

  getSeasonal: async (year: number, season: string, limit = 50): Promise<Anime[]> => {
    const results = await apiCall<any[]>(`/seasonal/${year}/${season}?limit=${limit}`);
    return Array.isArray(results) ? results.map(convertAnime) : [];
  },
};

export interface UserDetailedStats {
  total_anime_watched: number;
  total_episodes: number;
  total_watch_time: {
    minutes: number;
    hours: number;
    days: number;
    formatted: string;
  };
  average_score: number;
  highest_score: number | null;
  lowest_score: number | null;
  favorite_genre: {
    genre: string;
    watch_count: number;
    avg_rating: number;
  } | null;
  favorite_tag: {
    tag: string;
    watch_count: number;
    avg_rating: number;
  } | null;
  top_5_genres: Array<{
    genre: string;
    anime_count: number;
    avg_rating: number;
  }>;
  top_5_tags: Array<{
    tag: string;
    anime_count: number;
    avg_rating: number;
  }>;
  top_rated_by_user: Array<{
    anime_id: number;
    title_english: string | null;
    title_romaji: string | null;
    cover_image: string | null;
    user_score: number;
    global_score: number;
    genres: string[];
  }>;
  favorite_combinations: Array<{
    genre: string;
    tag: string;
    combo_count: number;
    avg_rating: number;
  }>;
  rating_distribution: Array<{
    rating_range: string;
    count: number;
  }>;
}

export const userListsApi = {
  getWatched: async (): Promise<WatchedAnime[]> => {
    return apiCall<WatchedAnime[]>('/users/me/watched');
  },

  addToWatched: async (animeId: number, data: { score?: number; status?: string } = {}): Promise<void> => {
    return apiCall(`/users/me/watched/${animeId}`, {
      method: 'POST',
      body: JSON.stringify({ status: 'COMPLETED', ...data }),
    });
  },

  updateScore: async (animeId: number, score: number): Promise<void> => {
    return apiCall(`/users/me/watched/${animeId}/score?score=${score}`, { method: 'PATCH' });
  },

  removeFromWatched: async (animeId: number): Promise<void> => {
    return apiCall(`/users/me/watched/${animeId}`, { method: 'DELETE' });
  },

  getWatchlist: async (): Promise<WatchlistAnime[]> => {
    return apiCall<WatchlistAnime[]>('/users/me/watchlist');
  },

  addToWatchlist: async (animeId: number): Promise<void> => {
    return apiCall(`/users/me/watchlist/${animeId}`, { method: 'POST', body: '{}' });
  },

  removeFromWatchlist: async (animeId: number): Promise<void> => {
    return apiCall(`/users/me/watchlist/${animeId}`, { method: 'DELETE' });
  },

  getDetailedStats: async (): Promise<UserDetailedStats> => {
    try {
      return await apiCall<UserDetailedStats>('/users/me/stats/detailed');
    } catch (error) {
      console.error('Failed to get detailed stats:', error);
      return {
        total_anime_watched: 0,
        total_episodes: 0,
        total_watch_time: { minutes: 0, hours: 0, days: 0, formatted: '0h 0m' },
        average_score: 0,
        highest_score: null,
        lowest_score: null,
        favorite_genre: null,
        favorite_tag: null,
        top_5_genres: [],
        top_5_tags: [],
        top_rated_by_user: [],
        favorite_combinations: [],
        rating_distribution: []
      };
    }
  },
};

export const genresApi = {
  getAll: async (): Promise<Genre[]> => {
    try {
        const response = await apiCall<any>('/genres');
        
        if (Array.isArray(response)) {
            if (typeof response[0] === 'string') {
                return response.map((name: string) => ({ name }));
            }
            return response;
        } 
        else if (response.data && Array.isArray(response.data)) {
            return response.data;
        }
        
        return [];
    } catch (error) {
        console.error("Failed to fetch genres:", error);
        throw error;
    }
  },

  getUserPreferences: async (): Promise<Genre[]> => {
    return apiCall<Genre[]>('/users/me/genres');
  },

  setUserPreferences: async (genres: string[]): Promise<void> => {
    return apiCall('/users/me/genres', {
      method: 'POST',
      body: JSON.stringify({ genres }),
    });
  },
};

export interface Tag {
  name: string;
  category?: string;
  anime_count?: number;
}

export const tagsApi = {
  getAll: async (): Promise<Tag[]> => {
    try {
      const response = await apiCall<any>('/tags');
      if (Array.isArray(response)) {
        if (typeof response[0] === 'string') {
          return response.map((name: string) => ({ name }));
        }
        return response;
      }
      return [];
    } catch (error) {
      console.error("Failed to fetch tags:", error);
      return [];
    }
  },
};

export interface BecauseYouWatchedResponse {
  source_anime: {
    anime_id: number;
    title_english: string | null;
    title_romaji: string | null;
    cover_image: string | null;
  } | null;
  recommendations: Anime[];
}

export interface BecauseYouLikeGenreResponse {
  genre: string;
  recommendations: Anime[];
}

export const recommendationsApi = {
  get: async (type: 'content' | 'collaborative' | 'hybrid' = 'hybrid', limit = 20): Promise<Anime[]> => {
    try {
      const results = await apiCall<any[]>(`/recommendations?type=${type}&limit=${limit}`);
      return Array.isArray(results) ? results.map(convertAnime) : [];
    } catch (error) {
      console.error('Failed to get recommendations:', error);
      return [];
    }
  },

  getPersonalizedTrending: async (limit = 10): Promise<Anime[]> => {
    try {
      const results = await apiCall<any[]>(`/recommendations/trending?limit=${limit}`);
      return Array.isArray(results) ? results.map(convertAnime) : [];
    } catch (error) {
      console.error('Failed to get personalized trending:', error);
      return [];
    }
  },

  getBecauseYouWatched: async (animeId?: number, limit = 10): Promise<BecauseYouWatchedResponse> => {
    try {
      const url = animeId 
        ? `/recommendations/because-you-watched?anime_id=${animeId}&limit=${limit}`
        : `/recommendations/because-you-watched?limit=${limit}`;
      const result = await apiCall<any>(url);
      return {
        source_anime: result.source_anime,
        recommendations: Array.isArray(result.recommendations) 
          ? result.recommendations.map(convertAnime) 
          : []
      };
    } catch (error) {
      console.error('Failed to get because-you-watched:', error);
      return { source_anime: null, recommendations: [] };
    }
  },

  getBecauseYouLikeGenre: async (genre?: string, limit = 10): Promise<BecauseYouLikeGenreResponse> => {
    try {
      const url = genre 
        ? `/recommendations/because-you-like-genre?genre=${encodeURIComponent(genre)}&limit=${limit}`
        : `/recommendations/because-you-like-genre?limit=${limit}`;
      const result = await apiCall<any>(url);
      return {
        genre: result.genre || genre || '',
        recommendations: Array.isArray(result.recommendations) 
          ? result.recommendations.map(convertAnime) 
          : []
      };
    } catch (error) {
      console.error('Failed to get because-you-like-genre:', error);
      return { genre: genre || '', recommendations: [] };
    }
  },

  getBecauseYouLikeTag: async (tag: string, limit = 10): Promise<{ tag: string; recommendations: Anime[] }> => {
    try {
      const result = await apiCall<any>(`/recommendations/because-you-like-tag?tag=${encodeURIComponent(tag)}&limit=${limit}`);
      return {
        tag: result.tag || tag,
        recommendations: Array.isArray(result.recommendations) 
          ? result.recommendations.map(convertAnime) 
          : []
      };
    } catch (error) {
      console.error('Failed to get because-you-like-tag:', error);
      return { tag: tag, recommendations: [] };
    }
  },

  getTopAllTime: async (limit = 10): Promise<Anime[]> => {
    try {
      const results = await apiCall<any[]>(`/anime/top?limit=${limit}`);
      return Array.isArray(results) ? results.map(convertAnime) : [];
    } catch (error) {
      console.error('Failed to get top all time:', error);
      return [];
    }
  },
};

export default {
  auth: authApi,
  anime: animeApi,
  userLists: userListsApi,
  genres: genresApi,
  recommendations: recommendationsApi,
};
