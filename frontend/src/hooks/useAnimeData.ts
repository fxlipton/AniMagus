import { useState, useEffect, useCallback } from 'react';
import { 
  animeApi, 
  userListsApi, 
  genresApi, 
  recommendationsApi,
  Anime,
  WatchedAnime,
  WatchlistAnime,
  Genre,
  convertAnime,
} from '../services/api';

export function useTrending(limit = 20) {
  const [data, setData] = useState<Anime[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await animeApi.getTrending(limit);
      setData(results);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch trending');
    } finally {
      setIsLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, isLoading, error, refetch: fetch };
}

export function useAnimeList(params: {
  page?: number;
  limit?: number;
  genre?: string;
  status?: string;
  season?: string;
  year?: number;
  sort_by?: string;
} = {}) {
  const [data, setData] = useState<Anime[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await animeApi.getList(params);
      setData(results);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch anime list');
    } finally {
      setIsLoading(false);
    }
  }, [JSON.stringify(params)]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, isLoading, error, refetch: fetch };
}

export function useAnimeSearch() {
  const [results, setResults] = useState<Anime[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await animeApi.search(query);
      setResults(data);
    } catch (err: any) {
      setError(err.message || 'Search failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { results, isLoading, error, search };
}

export function useAnimeById(id: number | null) {
  const [data, setData] = useState<Anime | null>(null);
  const [rawData, setRawData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const raw = await animeApi.getByIdRaw(id);
      setRawData(raw);
      setData(convertAnime(raw));
    } catch (err: any) {
      setError(err.message || 'Failed to fetch anime');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, rawData, isLoading, error, refetch: fetch };
}

export function useWatchedList() {
  const [data, setData] = useState<WatchedAnime[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await userListsApi.getWatched();
      setData(results);
    } catch (err: any) {
      setData([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const addToWatched = async (animeId: number, score?: number) => {
    await userListsApi.addToWatched(animeId, { score });
    fetch();
  };

  const removeFromWatched = async (animeId: number) => {
    await userListsApi.removeFromWatched(animeId);
    fetch();
  };

  const updateScore = async (animeId: number, score: number) => {
    await userListsApi.updateScore(animeId, score);
    fetch();
  };

  const watchedFormatted = data.map(w => ({
    id: w.anime_id,
    title: w.title_english || w.title_romaji || 'Unknown',
    japaneseTitle: w.title_romaji || '',
    image: w.cover_image || '',
    userScore: w.user_score,
    watchStatus: w.watch_status,
  }));

  const watchedIds = new Set(data.map(w => w.anime_id));

  return { 
    data, 
    watchedFormatted,
    watchedIds,
    isLoading, 
    error, 
    refetch: fetch,
    addToWatched,
    removeFromWatched,
    updateScore,
  };
}

export function useWatchlist() {
  const [data, setData] = useState<WatchlistAnime[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await userListsApi.getWatchlist();
      setData(results);
    } catch (err: any) {
      setData([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const addToWatchlist = async (animeId: number) => {
    await userListsApi.addToWatchlist(animeId);
    fetch();
  };

  const removeFromWatchlist = async (animeId: number) => {
    await userListsApi.removeFromWatchlist(animeId);
    fetch();
  };

  const watchlistFormatted = data.map(w => ({
    id: w.anime_id,
    title: w.title_english || w.title_romaji || 'Unknown',
    japaneseTitle: w.title_romaji || '',
    image: w.cover_image || '',
    priority: w.priority,
  }));

  const watchlistIds = new Set(data.map(w => w.anime_id));

  return { 
    data, 
    watchlistFormatted,
    watchlistIds,
    isLoading, 
    error, 
    refetch: fetch,
    addToWatchlist,
    removeFromWatchlist,
  };
}

export function useGenres() {
  const [data, setData] = useState<Genre[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await genresApi.getAll();
      setData(results);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch genres');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, isLoading, error, refetch: fetch };
}

export function useUserGenres() {
  const [data, setData] = useState<Genre[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await genresApi.getUserPreferences();
      setData(results);
    } catch {
      setData([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const setPreferences = async (genres: string[]) => {
    await genresApi.setUserPreferences(genres);
    fetch();
  };

  return { data, isLoading, refetch: fetch, setPreferences };
}

export function useRecommendations(type: 'content' | 'collaborative' | 'hybrid' = 'hybrid', limit = 20) {
  const [data, setData] = useState<Anime[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const results = await recommendationsApi.get(type, limit);
      setData(results);
    } catch (err: any) {
      setData([]);
    } finally {
      setIsLoading(false);
    }
  }, [type, limit]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, isLoading, error, refetch: fetch };
}
