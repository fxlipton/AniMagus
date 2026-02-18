import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { animeApi, userListsApi, Anime } from '../services/api';

const ArrowLeftIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12"></line>
    <polyline points="12 19 5 12 12 5"></polyline>
  </svg>
);

const StarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
  </svg>
);

const StarOutlineIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
  </svg>
);

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
);

const CheckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>
);

const CalendarIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
    <line x1="16" y1="2" x2="16" y2="6"></line>
    <line x1="8" y1="2" x2="8" y2="6"></line>
    <line x1="3" y1="10" x2="21" y2="10"></line>
  </svg>
);

const FilmIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect>
    <line x1="7" y1="2" x2="7" y2="22"></line>
    <line x1="17" y1="2" x2="17" y2="22"></line>
    <line x1="2" y1="12" x2="22" y2="12"></line>
    <line x1="2" y1="7" x2="7" y2="7"></line>
    <line x1="2" y1="17" x2="7" y2="17"></line>
    <line x1="17" y1="17" x2="22" y2="17"></line>
    <line x1="17" y1="7" x2="22" y2="7"></line>
  </svg>
);

const BuildingIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect>
    <path d="M9 22v-4h6v4"></path>
    <line x1="8" y1="6" x2="8" y2="6.01"></line>
    <line x1="16" y1="6" x2="16" y2="6.01"></line>
    <line x1="12" y1="6" x2="12" y2="6.01"></line>
    <line x1="8" y1="10" x2="8" y2="10.01"></line>
    <line x1="16" y1="10" x2="16" y2="10.01"></line>
    <line x1="12" y1="10" x2="12" y2="10.01"></line>
    <line x1="8" y1="14" x2="8" y2="14.01"></line>
    <line x1="16" y1="14" x2="16" y2="14.01"></line>
    <line x1="12" y1="14" x2="12" y2="14.01"></line>
  </svg>
);

const ClockIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <polyline points="12 6 12 12 16 14"></polyline>
  </svg>
);


const RatingStars: React.FC<{
  rating: number;
  onRate?: (rating: number) => void;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ rating, onRate, interactive = false, size = 'md' }) => {
  const [hoverRating, setHoverRating] = useState(0);
  
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8'
  };

  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
        <button
          key={star}
          type="button"
          className={`${sizeClasses[size]} transition-all duration-200 ${
            interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'
          }`}
          onMouseEnter={() => interactive && setHoverRating(star)}
          onMouseLeave={() => interactive && setHoverRating(0)}
          onClick={() => interactive && onRate && onRate(star)}
          disabled={!interactive}
        >
          {(hoverRating || rating) >= star ? (
            <svg viewBox="0 0 24 24" fill="#e08e45" className="w-full h-full">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="#7a82ab" strokeWidth="2" className="w-full h-full">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          )}
        </button>
      ))}
    </div>
  );
};

const AnimePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  
  const [anime, setAnime] = useState<Anime | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userRating, setUserRating] = useState(0);
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [isWatched, setIsWatched] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);

  useEffect(() => {
    const fetchAnime = async () => {
      if (!id) return;
      
      setIsLoading(true);
      setError(null);
      
      try {
        const animeData = await animeApi.getById(parseInt(id));
        setAnime(animeData);
        
        if (isAuthenticated) {
          try {
            const [watched, watchlist] = await Promise.all([
              userListsApi.getWatched(),
              userListsApi.getWatchlist()
            ]);
            
            const watchedItem = watched.find(w => w.anime_id === parseInt(id));
            const watchlistItem = watchlist.find(w => w.anime_id === parseInt(id));
            
            if (watchedItem) {
              setIsWatched(true);
              setUserRating(watchedItem.user_score || 0);
            }
            if (watchlistItem) {
              setIsInWatchlist(true);
            }
          } catch (err) {
            console.error('Failed to fetch user lists:', err);
          }
        }
      } catch (err: any) {
        console.error('Failed to fetch anime:', err);
        setError(err.message || 'Failed to load anime');
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnime();
  }, [id, isAuthenticated]);

  const handleRate = async (rating: number) => {
    if (!id || !isAuthenticated) return;
    
    try {
      await userListsApi.addToWatched(parseInt(id), { score: rating });
      setUserRating(rating);
      setShowRatingModal(false);
      setIsWatched(true);
      if (isInWatchlist) {
        setIsInWatchlist(false);
      }
    } catch (err) {
      console.error('Failed to rate anime:', err);
    }
  };

  const toggleWatchlist = async () => {
    if (!id || !isAuthenticated) {
      navigate('/login');
      return;
    }
    
    try {
      if (isInWatchlist) {
        await userListsApi.removeFromWatchlist(parseInt(id));
        setIsInWatchlist(false);
      } else {
        await userListsApi.addToWatchlist(parseInt(id));
        setIsInWatchlist(true);
      }
    } catch (err) {
      console.error('Failed to update watchlist:', err);
    }
  };

  const markAsWatched = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (!isWatched) {
      setShowRatingModal(true);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="spinner mx-auto mb-4"></div>
          <p className="text-slate-blue">Loading anime...</p>
        </div>
        <style>{`
          .spinner {
            border: 3px solid rgba(122, 130, 171, 0.3);
            border-top: 3px solid #e08e45;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            animation: spin 1s linear infinite;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error || !anime) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center glass-card p-8 max-w-md">
          <h2 className="text-2xl font-display font-bold text-blush mb-4">Anime Not Found</h2>
          <p className="text-slate-blue/70 mb-6">{error || 'The anime you are looking for does not exist.'}</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 bg-gradient-to-r from-sunset to-slate-blue text-midnight font-semibold rounded-xl hover:scale-105 transition-transform"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="floating-shape w-80 h-80 top-20 left-20 opacity-20" style={{ animationDelay: '0s' }}></div>
      <div className="floating-shape w-40 h-40 top-1/2 right-10 opacity-30" style={{ animationDelay: '3s' }}></div>

      <div className="relative h-[45vh] min-h-[350px] overflow-hidden">
  <div 
    className="absolute inset-0 bg-cover bg-center"
    style={{ backgroundImage: `url(${anime.bannerImage || anime.image})` }}
  >
    <div className="absolute inset-0 bg-gradient-to-t from-midnight via-midnight/40 to-transparent" />
  </div>

  <button
    onClick={() => navigate(-1)}
    className="absolute top-6 left-6 md:left-12 z-20 flex items-center gap-2 px-4 py-2 bg-deep-plum/50 backdrop-blur-md border border-slate-blue/30 rounded-xl text-blush hover:bg-deep-plum/70 transition-colors shadow-lg"
  >
    <ArrowLeftIcon />
    <span className="hidden sm:inline">Back</span>
  </button>
</div>

<div className="relative z-10 px-6 md:px-12 lg:px-20 -mt-24"> 
  <div className="flex flex-col lg:flex-row gap-8 items-start">
    <div className="flex-shrink-0 w-48 md:w-64 mx-auto lg:mx-0">
      <img 
        src={anime.image} 
        alt={anime.title}
        className="w-full rounded-2xl shadow-2xl shadow-black/50 border border-slate-blue/20"
      />
      
      <div className="mt-6 space-y-3">
        {isAuthenticated ? (
          <>
            <button
              onClick={markAsWatched}
              className={`w-full py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-300 ${
                isWatched
                  ? 'bg-green-500/20 border border-green-500/50 text-green-400'
                  : 'bg-gradient-to-r from-sunset to-slate-blue text-midnight hover:scale-105'
              }`}
            >
              {isWatched ? <CheckIcon /> : <StarOutlineIcon />}
              {isWatched ? `Rated ${userRating}/10` : 'Mark as Watched'}
            </button>
            
            <button
              onClick={toggleWatchlist}
              className={`w-full py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-300 ${
                isInWatchlist
                  ? 'bg-sunset/20 border border-sunset/50 text-sunset'
                  : 'bg-deep-plum/50 border border-slate-blue/30 text-blush hover:border-sunset'
              }`}
            >
              {isInWatchlist ? <CheckIcon /> : <PlusIcon />}
              {isInWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
            </button>
          </>
        ) : (
          <Link
            to="/login"
            className="w-full py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 bg-gradient-to-r from-sunset to-slate-blue text-midnight hover:scale-105 transition-transform"
          >
            Sign in to track
          </Link>
        )}
      </div>
    </div>

    <div className="flex-1 min-w-0 pt-12 lg:pt-28">
      <div className="flex flex-wrap gap-2 mb-4">
        {anime.tags?.map((tag: string, i: number) => (
          <span 
            key={i}
            className="px-3 py-1 bg-sunset/10 border border-sunset/20 rounded-full text-xs font-medium text-sunset"
          >
            {tag}
          </span>
        ))}
      </div>

      <h1 className="text-4xl md:text-6xl font-display font-bold gradient-text mb-2 pb-2">
        {anime.title}
      </h1>
      
      {anime.japaneseTitle && (
        <p className="text-slate-blue/50 text-xl mb-6 italic">{anime.japaneseTitle}</p>
      )}

            <div className="flex items-center gap-4 mb-6">
              <div className="flex items-center gap-2">
                <StarIcon />
                <span className="text-2xl font-bold text-sunset">{anime.rating?.toFixed(2) || 'N/A'}</span>
                <span className="text-slate-blue/60">/10</span>
              </div>
              {anime.rank && (
                <div className="px-3 py-1 bg-sunset/20 rounded-full">
                  <span className="text-sunset font-semibold">#{anime.rank} Ranked</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="glass-card p-4">
                <div className="flex items-center gap-2 text-slate-blue/60 mb-1">
                  <FilmIcon />
                  <span className="text-sm">Episodes</span>
                </div>
                <p className="text-blush font-semibold">{anime.episodes || 'N/A'}</p>
              </div>
              
              <div className="glass-card p-4">
                <div className="flex items-center gap-2 text-slate-blue/60 mb-1">
                  <ClockIcon />
                  <span className="text-sm">Status</span>
                </div>
                <p className={`font-semibold ${anime.status === 'Airing' ? 'text-green-400' : 'text-blush'}`}>
                  {anime.status || 'Unknown'}
                </p>
              </div>
              
              <div className="glass-card p-4">
                <div className="flex items-center gap-2 text-slate-blue/60 mb-1">
                  <CalendarIcon />
                  <span className="text-sm">Year</span>
                </div>
                <p className="text-blush font-semibold">{anime.year || 'N/A'}</p>
              </div>
              
              <div className="glass-card p-4">
                <div className="flex items-center gap-2 text-slate-blue/60 mb-1">
                  <BuildingIcon />
                  <span className="text-sm">Studio</span>
                </div>
                <p className="text-blush font-semibold text-sm">{anime.studio || 'Unknown'}</p>
              </div>
            </div>

            <div className="glass-card p-6 mb-8">
              <h2 className="text-xl font-display font-semibold text-blush mb-4">Synopsis</h2>
              <p className="text-slate-blue/90 leading-relaxed">
                {anime.synopsis || 'No synopsis available.'}
              </p>
            </div>

            {anime.aired && (
              <div className="glass-card p-6">
                <h2 className="text-xl font-display font-semibold text-blush mb-4">Broadcast Information</h2>
                <p className="text-slate-blue/90">
                  <span className="text-slate-blue/60">Aired:</span> {anime.aired}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {showRatingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-midnight/90 backdrop-blur-md"
            onClick={() => setShowRatingModal(false)}
          />
          <div className="relative glass-card p-8 max-w-md w-full animate-slide-up">
            <h3 className="text-2xl font-display font-bold gradient-text mb-2 text-center">
              Rate this Anime
            </h3>
            <p className="text-slate-blue/70 text-center mb-6">{anime.title}</p>
            
            <div className="flex justify-center mb-6">
              <RatingStars 
                rating={userRating} 
                onRate={setUserRating}
                interactive={true}
                size="lg"
              />
            </div>
            
            <p className="text-center text-2xl font-bold text-sunset mb-6">
              {userRating > 0 ? `${userRating}/10` : 'Select a rating'}
            </p>
            
            <div className="flex gap-4">
              <button
                onClick={() => setShowRatingModal(false)}
                className="flex-1 py-3 px-4 bg-deep-plum/50 border border-slate-blue/30 rounded-xl text-slate-blue font-semibold hover:border-sunset transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => userRating > 0 && handleRate(userRating)}
                disabled={userRating === 0}
                className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all duration-300 ${
                  userRating > 0
                    ? 'bg-gradient-to-r from-sunset to-slate-blue text-midnight hover:scale-105'
                    : 'bg-slate-blue/20 text-slate-blue/50 cursor-not-allowed'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="glass-card mx-6 md:mx-8 lg:mx-12 mt-12 mb-4 p-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <Link to="/dashboard" className="text-2xl font-display font-bold gradient-text">AniMagus</Link>
          <p className="text-slate-blue/60 text-sm">© 2025 AniMagus. All rights reserved.</p>
        </div>
      </footer>

      <style>{`
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-up { animation: slide-up 0.3s ease-out; }
        .spinner {
          border: 3px solid rgba(122, 130, 171, 0.3);
          border-top: 3px solid #e08e45;
          border-radius: 50%;
          width: 40px;
          height: 40px;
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

export default AnimePage;
