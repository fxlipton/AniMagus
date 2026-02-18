import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { genresApi } from '../services/api';

interface Genre {
  name: string;
  description?: string;
  anime_count?: number;
}

const genreEmojis: { [key: string]: string } = {
  "Action": "⚔️",
  "Adventure": "🗺️",
  "Comedy": "😂",
  "Drama": "🎭",
  "Fantasy": "🧙",
  "Horror": "👻",
  "Mystery": "🔍",
  "Romance": "💕",
  "Sci-Fi": "🚀",
  "Slice of Life": "☕",
  "Sports": "⚽",
  "Supernatural": "✨",
  "Thriller": "😱",
  "Historical": "🏛️",
  "Mecha": "🤖",
  "Music": "🎵",
  "Psychological": "🧠",
  "School": "🎓",
  "Ecchi": "💋",
  "Harem": "👯",
  "Isekai": "🌀",
  "Mahou Shoujo": "🪄",
  "Martial Arts": "🥋",
  "Military": "🎖️",
  "Parody": "🎪",
  "Police": "🚔",
  "Samurai": "⚔️",
  "Space": "🌌",
  "Super Power": "💪",
  "Vampire": "🧛",
  "Demons": "👹",
  "Game": "🎮",
  "Shounen": "👦",
  "Shoujo": "👧",
  "Seinen": "👨",
  "Josei": "👩",
};

const genreColors: { [key: string]: string } = {
  "Action": "from-red-500 to-orange-500",
  "Adventure": "from-green-500 to-emerald-500",
  "Comedy": "from-yellow-500 to-amber-500",
  "Drama": "from-purple-500 to-violet-500",
  "Fantasy": "from-indigo-500 to-purple-500",
  "Horror": "from-gray-700 to-gray-900",
  "Mystery": "from-slate-500 to-slate-700",
  "Romance": "from-pink-500 to-rose-500",
  "Sci-Fi": "from-cyan-500 to-blue-500",
  "Slice of Life": "from-teal-400 to-green-400",
  "Sports": "from-orange-500 to-red-500",
  "Supernatural": "from-violet-600 to-purple-800",
  "Thriller": "from-red-600 to-rose-800",
  "Historical": "from-amber-600 to-yellow-700",
  "Mecha": "from-zinc-500 to-zinc-700",
  "Music": "from-fuchsia-500 to-pink-500",
  "Psychological": "from-indigo-600 to-blue-800",
  "School": "from-blue-400 to-indigo-400",
};

const CheckIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>
);

const ArrowRightIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12"></line>
    <polyline points="12 5 19 12 12 19"></polyline>
  </svg>
);

const GenreCard: React.FC<{
  genre: Genre;
  isSelected: boolean;
  onToggle: () => void;
}> = ({ genre, isSelected, onToggle }) => {
  const emoji = genreEmojis[genre.name] || "🎬";
  const color = genreColors[genre.name] || "from-slate-500 to-slate-700";
  
  return (
    <button
      onClick={onToggle}
      className={`relative p-5 rounded-2xl border-2 transition-all duration-300 text-left group overflow-hidden ${
        isSelected
          ? 'border-sunset bg-gradient-to-br from-sunset/20 to-slate-blue/20 scale-[1.02]'
          : 'border-slate-blue/30 bg-deep-plum/30 hover:border-slate-blue/50 hover:bg-deep-plum/50'
      }`}
    >
      <div 
        className={`absolute inset-0 bg-gradient-to-br ${color} opacity-0 transition-opacity duration-300 ${
          isSelected ? 'opacity-10' : 'group-hover:opacity-5'
        }`}
      />
      
      {isSelected && (
        <div className="absolute top-3 right-3 w-7 h-7 bg-gradient-to-r from-sunset to-slate-blue rounded-full flex items-center justify-center text-midnight animate-scale-in">
          <CheckIcon />
        </div>
      )}

      <div className="relative z-10">
        <span className="text-3xl mb-3 block">{emoji}</span>
        <h3 className={`text-lg font-semibold mb-1 transition-colors ${
          isSelected ? 'text-sunset' : 'text-blush'
        }`}>
          {genre.name}
        </h3>
        <p className="text-slate-blue/70 text-sm leading-relaxed">
          {genre.description || `${genre.anime_count || 0} anime`}
        </p>
      </div>
    </button>
  );
};

const GenreCardSkeleton = () => (
  <div className="p-5 rounded-2xl border-2 border-slate-blue/20 bg-deep-plum/30 animate-pulse">
    <div className="w-10 h-10 bg-deep-plum/50 rounded mb-3"></div>
    <div className="h-5 w-20 bg-deep-plum/50 rounded mb-2"></div>
    <div className="h-4 w-32 bg-deep-plum/50 rounded"></div>
  </div>
);

const GenreSelection: React.FC = () => {
  const navigate = useNavigate();
  const [genres, setGenres] = useState<Genre[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchGenres = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const genreList = await genresApi.getAll();
        setGenres(genreList);
      } catch (err) {
        console.error('Failed to fetch genres:', err);
        setError('Failed to load genres. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchGenres();
  }, []);

  const toggleGenre = (genreName: string) => {
    setSelectedGenres(prev => 
      prev.includes(genreName)
        ? prev.filter(g => g !== genreName)
        : [...prev, genreName]
    );
  };

  const handleContinue = async () => {
    if (selectedGenres.length < 3) return;
    
    setIsSubmitting(true);
    setError(null);
    
    try {
      await genresApi.setUserPreferences(selectedGenres);
      navigate('/dashboard');
    } catch (err) {
      console.error('Failed to save preferences:', err);
      setError('Failed to save preferences. Please try again.');
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen relative overflow-hidden px-4 py-8">
      <div className="floating-shape w-96 h-96 -top-20 -left-20 opacity-20" style={{ animationDelay: '0s' }}></div>
      <div className="floating-shape w-64 h-64 top-1/3 right-10 opacity-25" style={{ animationDelay: '2s' }}></div>
      <div className="floating-shape w-80 h-80 bottom-20 left-1/4 opacity-20" style={{ animationDelay: '4s' }}></div>

      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12 animate-slide-up">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-deep-plum/50 backdrop-blur-sm border border-slate-blue/30 rounded-full mb-6">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
            <span className="text-slate-blue text-sm">Step 1 of 1 — Personalize Your Experience</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-display font-bold mb-4">
            <span className="gradient-text">What genres do you love?</span>
          </h1>
          
          <p className="text-slate-blue/80 text-lg max-w-2xl mx-auto mb-2">
            Select at least <span className="text-sunset font-semibold">3 genres</span> you enjoy watching. 
            This helps us recommend anime you'll actually love.
          </p>
          
          <p className="text-slate-blue/60 text-sm">
            Don't worry, you can always change these later in your settings.
          </p>
        </div>

        {error && (
          <div className="max-w-md mx-auto mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-center">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        <div className="flex items-center justify-center gap-4 mb-8">
          <div className={`text-lg font-semibold transition-colors ${
            selectedGenres.length >= 3 ? 'text-green-400' : 'text-blush'
          }`}>
            {selectedGenres.length} selected
          </div>
          <div className="w-48 h-2 bg-deep-plum/50 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 rounded-full ${
                selectedGenres.length >= 3 
                  ? 'bg-gradient-to-r from-green-400 to-emerald-500' 
                  : 'bg-gradient-to-r from-sunset to-slate-blue'
              }`}
              style={{ width: `${Math.min((selectedGenres.length / 3) * 100, 100)}%` }}
            />
          </div>
          <div className="text-slate-blue/60 text-sm">
            {selectedGenres.length < 3 
              ? `${3 - selectedGenres.length} more needed`
              : '✓ Ready!'
            }
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 mb-12">
          {isLoading ? (
            [...Array(18)].map((_, index) => (
              <div key={index} className="animate-slide-up" style={{ animationDelay: `${index * 50}ms` }}>
                <GenreCardSkeleton />
              </div>
            ))
          ) : (
            genres.map((genre, index) => (
              <div
                key={genre.name}
                className="animate-slide-up"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <GenreCard
                  genre={genre}
                  isSelected={selectedGenres.includes(genre.name)}
                  onToggle={() => toggleGenre(genre.name)}
                />
              </div>
            ))
          )}
        </div>

        {selectedGenres.length > 0 && (
          <div className="glass-card p-4 mb-8 animate-fade-in">
            <p className="text-slate-blue/60 text-sm mb-3">Your selections:</p>
            <div className="flex flex-wrap gap-2">
              {selectedGenres.map(genreName => (
                <button
                  key={genreName}
                  onClick={() => toggleGenre(genreName)}
                  className="px-4 py-2 bg-gradient-to-r from-sunset/20 to-slate-blue/20 border border-sunset/30 rounded-full text-blush text-sm font-medium flex items-center gap-2 hover:bg-sunset/30 transition-colors"
                >
                  {genreEmojis[genreName] || "🎬"} {genreName}
                  <span className="text-sunset">×</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={handleContinue}
            disabled={selectedGenres.length < 3 || isSubmitting || isLoading}
            className={`group flex items-center gap-2 px-10 py-4 rounded-xl font-bold text-lg transition-all duration-300 ${
              selectedGenres.length >= 3 && !isSubmitting
                ? 'bg-gradient-to-r from-sunset to-slate-blue text-midnight hover:scale-105 shadow-lg shadow-sunset/25'
                : 'bg-slate-blue/20 text-slate-blue/50 cursor-not-allowed'
            }`}
          >
            {isSubmitting ? (
              <>
                <div className="spinner"></div>
                Saving...
              </>
            ) : (
              <>
                Continue to Dashboard
                <ArrowRightIcon />
              </>
            )}
          </button>
          
          <button
            onClick={handleSkip}
            disabled={isSubmitting}
            className="px-8 py-4 text-slate-blue/70 hover:text-blush transition-colors font-medium disabled:opacity-50"
          >
            Skip for now
          </button>
        </div>

        <p className="text-center text-slate-blue/50 text-sm mt-8">
          Your preferences are used to personalize recommendations. We never share your data.
        </p>
      </div>

      <style>{`
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scale-in {
          from { opacity: 0; transform: scale(0); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-slide-up { 
          animation: slide-up 0.5s ease-out forwards;
          opacity: 0;
        }
        .animate-scale-in {
          animation: scale-in 0.3s ease-out forwards;
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out forwards;
        }
        .spinner {
          border: 3px solid rgba(5, 4, 4, 0.3);
          border-top: 3px solid #050404;
          border-radius: 50%;
          width: 20px;
          height: 20px;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default GenreSelection;
