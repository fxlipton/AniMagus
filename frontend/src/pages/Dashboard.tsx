import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { 
  animeApi, 
  userListsApi, 
  recommendationsApi,
  genresApi,
  tagsApi,
  Anime,
  Tag,
  UserDetailedStats,
  convertAnime
} from '../services/api';

const ChevronLeft = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 18 9 12 15 6"></polyline>
  </svg>
);

const ChevronRight = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 18 15 12 9 6"></polyline>
  </svg>
);

const InfoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <line x1="12" y1="16" x2="12" y2="12"></line>
    <line x1="12" y1="8" x2="12.01" y2="8"></line>
  </svg>
);

const PlusIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
);

const StarIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
  </svg>
);

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"></circle>
    <path d="m21 21-4.35-4.35"></path>
  </svg>
);

const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
    <polyline points="9 22 9 12 15 12 15 22"></polyline>
  </svg>
);

const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
    <circle cx="12" cy="7" r="4"></circle>
  </svg>
);

const CloseIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
);

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>
);

const EyeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
);

const BookmarkIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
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

const CardSkeleton = () => (
  <div className="flex-shrink-0 w-44 md:w-48 lg:w-52 animate-pulse">
    <div className="rounded-xl aspect-[2/3] bg-deep-plum/50"></div>
  </div>
);

const TagSkeleton = () => (
  <div className="px-4 py-2 rounded-full bg-deep-plum/50 animate-pulse w-20 h-9"></div>
);

const ContentCard: React.FC<{
  item: Anime;
  variant?: 'default' | 'popular';
  index?: number;
  onInfoClick?: (id: number) => void;
  onAddWatched?: (id: number) => void;
  onAddWatchlist?: (id: number) => void;
  isWatched?: boolean;
  isInWatchlist?: boolean;
}> = ({ item, variant = 'default', index = 0, onInfoClick, onAddWatched, onAddWatchlist, isWatched = false, isInWatchlist = false }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [imageError, setImageError] = useState(false);
  const fallbackImage = `https://picsum.photos/seed/${item.id}/400/600`;

  return (
    <div
      className="content-card flex-shrink-0 w-44 md:w-48 lg:w-52"
      style={{ animationDelay: `${index * 50}ms` }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative rounded-xl overflow-hidden aspect-[2/3] cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-sunset/20 group">
        <img 
          src={imageError ? fallbackImage : item.image} 
          alt={item.title} 
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
          loading="lazy"
        />
        
        {variant === 'popular' && item.rank && (
          <div className="absolute bottom-0 left-0 font-display text-8xl font-bold leading-none text-midnight" 
               style={{ WebkitTextStroke: '2px rgba(122, 130, 171, 0.8)', textShadow: '4px 4px 0 rgba(0,0,0,0.5)', transform: 'translateX(-10px)' }}>
            {item.rank}
          </div>
        )}

        {item.match && (
          <div className="absolute top-3 right-3 px-2 py-1 bg-deep-plum/80 backdrop-blur-sm text-green-400 text-xs font-bold rounded border border-green-400/30">
            {item.match}% Match
          </div>
        )}

        <div className="absolute top-3 left-3 flex gap-1">
          {isWatched && (
            <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center" title="Watched"><CheckIcon /></div>
          )}
          {isInWatchlist && !isWatched && (
            <div className="w-6 h-6 bg-sunset rounded-full flex items-center justify-center" title="In Watchlist"><BookmarkIcon /></div>
          )}
        </div>

        <div className={`absolute inset-0 bg-gradient-to-t from-midnight via-midnight/80 to-transparent flex flex-col justify-end p-4 transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
          <h4 className="text-blush font-semibold text-sm mb-1 line-clamp-2">{item.title}</h4>
          
          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {item.tags.slice(0, 2).map((tag, i) => (
                <span key={i} className="text-slate-blue/80 text-xs">{tag}{i < 1 && item.tags.length > 1 ? ' •' : ''}</span>
              ))}
            </div>
          )}

          {item.rating > 0 && (
            <p className="text-sunset text-xs mb-2 flex items-center gap-1">
              <StarIcon /> {item.rating.toFixed(2)} {item.episodes > 0 && `• ${item.episodes} eps`}
            </p>
          )}

          <div className="flex gap-2 mt-2">
            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onInfoClick?.(item.id); }}
              className="flex-1 h-8 rounded-full bg-blush text-midnight flex items-center justify-center gap-1 hover:scale-105 transition-transform text-xs font-medium">
              <InfoIcon /> Info
            </button>
            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAddWatched?.(item.id); }}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isWatched ? 'bg-green-500 text-white' : 'bg-transparent border border-slate-blue/50 text-blush hover:border-green-400 hover:text-green-400'}`}
              title={isWatched ? 'Marked as watched' : 'Mark as watched'}>
              <EyeIcon />
            </button>
            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAddWatchlist?.(item.id); }}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isInWatchlist ? 'bg-sunset text-midnight' : 'bg-transparent border border-slate-blue/50 text-blush hover:border-sunset hover:text-sunset'}`}
              title={isInWatchlist ? 'In watchlist' : 'Add to watchlist'}>
              <BookmarkIcon />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ContentRow: React.FC<{
  title: string;
  subtitle?: string;
  items: Anime[];
  variant?: 'default' | 'popular';
  onInfoClick?: (id: number) => void;
  onAddWatched?: (id: number) => void;
  onAddWatchlist?: (id: number) => void;
  watchedIds?: Set<number>;
  watchlistIds?: Set<number>;
  isLoading?: boolean;
}> = ({ title, subtitle, items, variant = 'default', onInfoClick, onAddWatched, onAddWatchlist, watchedIds = new Set(), watchlistIds = new Set(), isLoading = false }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    checkScroll();
    const ref = scrollRef.current;
    if (ref) {
      ref.addEventListener('scroll', checkScroll);
      return () => ref.removeEventListener('scroll', checkScroll);
    }
  }, [items]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = scrollRef.current.clientWidth * 0.8;
      scrollRef.current.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

  if (!isLoading && items.length === 0) return null;

  return (
    <section className="mb-10">
      <div className="flex items-baseline gap-3 mb-4 px-8 md:px-12 lg:px-20">
        <h2 className="text-xl md:text-2xl font-display font-semibold text-blush">{title}</h2>
        {subtitle && <span className="text-sunset italic text-lg">{subtitle}</span>}
      </div>
      
      <div className="relative group">
        {canScrollLeft && (
          <button onClick={() => scroll('left')} className="absolute left-0 top-0 bottom-0 z-10 w-16 bg-gradient-to-r from-midnight via-midnight/80 to-transparent flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-blush hover:text-sunset">
            <ChevronLeft />
          </button>
        )}
        
        <div ref={scrollRef} className="flex gap-4 overflow-x-auto scrollbar-hide px-8 md:px-12 lg:px-20 py-4" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {isLoading ? (
            [...Array(8)].map((_, i) => <CardSkeleton key={i} />)
          ) : (
            items.map((item, index) => (
              <ContentCard key={item.id} item={item} variant={variant} index={index} onInfoClick={onInfoClick} onAddWatched={onAddWatched} onAddWatchlist={onAddWatchlist} isWatched={watchedIds.has(item.id)} isInWatchlist={watchlistIds.has(item.id)} />
            ))
          )}
        </div>
        
        {canScrollRight && !isLoading && (
          <button onClick={() => scroll('right')} className="absolute right-0 top-0 bottom-0 z-10 w-16 bg-gradient-to-l from-midnight via-midnight/80 to-transparent flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-blush hover:text-sunset">
            <ChevronRight />
          </button>
        )}
      </div>
    </section>
  );
};

const HeroBanner: React.FC<{ 
  items: Anime[]; 
  onInfoClick: (id: number) => void; 
  onAddWatchlist: (id: number) => void; 
  onAddWatched: (id: number) => void; 
  watchedIds: Set<number>;
  watchlistIds: Set<number>; 
  isLoading: boolean; 
}> = ({ items, onInfoClick, onAddWatchlist, onAddWatched, watchedIds, watchlistIds, isLoading }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [fullData, setFullData] = useState<Anime | null>(null);
  const heroContent = items.slice(0, 3);

  useEffect(() => {
    if (heroContent.length === 0) return;
    const timer = setInterval(() => setCurrentSlide((prev) => (prev + 1) % heroContent.length), 8000);
    return () => clearInterval(timer);
  }, [heroContent.length]);

  useEffect(() => {
    if (heroContent.length > 0) {
      const currentId = heroContent[currentSlide].id;
      animeApi.getById(currentId)
        .then(data => setFullData(data))
        .catch(() => setFullData(null));
    }
  }, [currentSlide, heroContent]);

  if (isLoading) {
    return (
      <div className="relative h-[70vh] min-h-[500px] max-h-[700px] overflow-hidden mb-8 bg-deep-plum/30 animate-pulse">
        <div className="absolute bottom-20 left-8 md:left-12 lg:left-20 max-w-xl">
          <div className="h-8 w-48 bg-deep-plum/50 rounded mb-4"></div>
          <div className="h-16 w-96 bg-deep-plum/50 rounded mb-4"></div>
          <div className="h-20 w-full bg-deep-plum/50 rounded"></div>
        </div>
      </div>
    );
  }

  if (heroContent.length === 0) return null;
  
  const current = fullData || heroContent[currentSlide];
  
  const cleanSynopsis = current.synopsis?.replace(/<[^>]*>/g, '') || "No description available.";
  const displayImage = current.bannerImage || current.image || `https://picsum.photos/seed/${current.id}/1200/800`;

  return (
    <div className="relative h-[70vh] min-h-[500px] max-h-[700px] overflow-hidden mb-8">
      <div 
        className="absolute inset-0 bg-cover bg-center transition-all duration-1000" 
        style={{ backgroundImage: `url(${displayImage})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-midnight via-midnight/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-midnight via-transparent to-midnight/40" />
      </div>
      
      <div className="absolute bottom-20 left-8 md:left-12 lg:left-20 max-w-xl z-10 animate-fade-in">
        <div className="flex gap-2 mb-4">
          {current.tags?.slice(0, 3).map((tag, i) => (
            <span key={i} className={`px-3 py-1 text-xs font-semibold uppercase tracking-wide rounded ${i === 0 ? 'bg-gradient-to-r from-sunset to-slate-blue text-midnight' : 'bg-deep-plum/50 backdrop-blur-sm border border-slate-blue/30 text-blush'}`}>{tag}</span>
          ))}
        </div>
        
        <h1 className="text-4xl md:text-6xl font-display font-bold gradient-text mb-4 leading-tight pb-2">
          {current.title}
        </h1>
        
        <p className="text-slate-blue/90 text-base md:text-lg mb-6 leading-relaxed line-clamp-3">
          {cleanSynopsis}
        </p>
        
        <div className="flex gap-4">
          <button onClick={() => onInfoClick(current.id)} className="flex items-center gap-2 px-6 py-3 bg-blush text-midnight font-semibold rounded-xl hover:scale-105 transition-transform">
            <InfoIcon /> More Info
          </button>
          
          <button 
            onClick={() => onAddWatched(current.id)} 
            className={`flex items-center gap-2 px-6 py-3 font-semibold rounded-xl transition-all duration-300 backdrop-blur-sm border ${
              watchedIds.has(current.id) 
                ? 'bg-green-500 text-white border-green-500' 
                : 'bg-deep-plum/50 border-slate-blue/30 text-blush hover:border-green-400 hover:text-green-400'
            }`}
          >
            <EyeIcon /> {watchedIds.has(current.id) ? 'Watched' : 'Mark Watched'}
          </button>

          <button 
            onClick={() => onAddWatchlist(current.id)} 
            className={`flex items-center gap-2 px-6 py-3 font-semibold rounded-xl transition-all duration-300 backdrop-blur-sm border ${
              watchlistIds.has(current.id) 
                ? 'bg-sunset text-midnight border-sunset' 
                : 'bg-deep-plum/50 border-slate-blue/30 text-blush hover:border-sunset hover:text-sunset'
            }`}
          >
            <BookmarkIcon /> {watchlistIds.has(current.id) ? 'In Watchlist' : 'Add to Watchlist'}
          </button>
        </div>
      </div>

      <div className="absolute bottom-8 left-8 md:left-12 lg:left-20 flex gap-2">
        {heroContent.map((_, i) => (
          <button key={i} onClick={() => setCurrentSlide(i)} className={`h-1 rounded-full transition-all duration-300 ${i === currentSlide ? 'w-12 bg-gradient-to-r from-sunset to-slate-blue' : 'w-8 bg-slate-blue/40 hover:bg-slate-blue/60'}`} />
        ))}
      </div>
    </div>
  );
};

const SearchModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onInfoClick: (id: number) => void;
  onAddWatched: (id: number) => void;
  onAddWatchlist: (id: number) => void;
  watchedIds: Set<number>;
  watchlistIds: Set<number>;
}> = ({ isOpen, onClose, onInfoClick, onAddWatched, onAddWatchlist, watchedIds, watchlistIds }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchResults, setSearchResults] = useState<Anime[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  const [genres, setGenres] = useState<string[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [isLoadingFilters, setIsLoadingFilters] = useState(true);
  const [activeFilterTab, setActiveFilterTab] = useState<'genres' | 'tags'>('genres');
  
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      
      if (genres.length === 0 || tags.length === 0) {
        setIsLoadingFilters(true);
        Promise.all([
          genresApi.getAll(),
          tagsApi.getAll()
        ]).then(([genreList, tagList]) => {
          console.log('Loaded genres:', genreList);
          console.log('Loaded tags:', tagList);
          setGenres(genreList.map(g => g.name));
          setTags(tagList);
        }).catch(err => {
          console.error('Failed to fetch filters:', err);
        }).finally(() => {
          setIsLoadingFilters(false);
        });
      }
    }
  }, [isOpen]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim() || selectedGenres.length > 0 || selectedTags.length > 0) {
        setIsSearching(true);
        try {
          console.log('Searching with:', { 
            query: searchQuery, 
            genres: selectedGenres, 
            tags: selectedTags.map(t => t) 
          });
          
          const results = await animeApi.searchAdvanced({
            query: searchQuery.trim() || undefined,
            genres: selectedGenres.length > 0 ? selectedGenres : undefined,
            tags: selectedTags.length > 0 ? selectedTags : undefined,
            limit: 60
          });
          
          console.log('Search results:', results.length);
          setSearchResults(results);
        } catch (err) {
          console.error('Search failed:', err);
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedGenres, selectedTags]);

  const toggleGenre = (genre: string) => {
    setSelectedGenres(prev => 
      prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre]
    );
  };

  const toggleTag = (tagName: string) => {
    setSelectedTags(prev => 
      prev.includes(tagName) ? prev.filter(t => t !== tagName) : [...prev, tagName]
    );
  };

  const clearAll = () => {
    setSearchQuery('');
    setSelectedGenres([]);
    setSelectedTags([]);
    setSearchResults([]);
  };

  const hasActiveFilters = searchQuery.trim() || selectedGenres.length > 0 || selectedTags.length > 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-midnight/95 backdrop-blur-md" onClick={onClose} />
      <div className="relative h-full overflow-y-auto">
        <div className="min-h-full px-8 md:px-12 lg:px-20 py-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-display font-bold gradient-text">Search Anime</h2>
            <button onClick={onClose} className="p-2 text-slate-blue hover:text-sunset transition-colors">
              <CloseIcon />
            </button>
          </div>

          <div className="relative mb-6">
            <input 
              ref={inputRef} 
              type="text" 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              placeholder="Search by title (fuzzy search)..."
              className="w-full pl-12 pr-24 py-4 bg-deep-plum/50 border border-slate-blue/30 rounded-xl text-blush placeholder-slate-blue/60 focus:border-sunset focus:ring-2 focus:ring-sunset/20 transition-all duration-300 text-lg" 
            />
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-blue/60">
              <SearchIcon />
            </div>
            {hasActiveFilters && (
              <button 
                onClick={clearAll} 
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-blue/60 hover:text-sunset transition-colors text-sm"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex gap-2 mb-4">
            <button 
              onClick={() => setActiveFilterTab('genres')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                activeFilterTab === 'genres' 
                  ? 'bg-sunset text-midnight' 
                  : 'bg-deep-plum/50 text-slate-blue hover:text-blush'
              }`}
            >
              Genres {selectedGenres.length > 0 && `(${selectedGenres.length})`}
            </button>
            <button 
              onClick={() => setActiveFilterTab('tags')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                activeFilterTab === 'tags' 
                  ? 'bg-sunset text-midnight' 
                  : 'bg-deep-plum/50 text-slate-blue hover:text-blush'
              }`}
            >
              Tags {selectedTags.length > 0 && `(${selectedTags.length})`}
            </button>
          </div>

          <div className="mb-6 p-4 bg-deep-plum/30 rounded-xl border border-slate-blue/20 max-h-48 overflow-y-auto">
            {isLoadingFilters ? (
              <div className="flex flex-wrap gap-2">
                {[...Array(12)].map((_, i) => <TagSkeleton key={i} />)}
              </div>
            ) : activeFilterTab === 'genres' ? (
              <div className="flex flex-wrap gap-2">
                {genres.length > 0 ? genres.map(genre => (
                  <button 
                    key={genre} 
                    onClick={() => toggleGenre(genre)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
                      selectedGenres.includes(genre) 
                        ? 'bg-gradient-to-r from-sunset to-slate-blue text-midnight scale-105' 
                        : 'bg-deep-plum/50 border border-slate-blue/30 text-slate-blue hover:border-sunset hover:text-sunset'
                    }`}
                  >
                    {genre}
                  </button>
                )) : (
                  <p className="text-slate-blue/60">No genres found</p>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.length > 0 ? tags.map(tag => (
                  <button 
                    key={tag.name} 
                    onClick={() => toggleTag(tag.name)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${
                      selectedTags.includes(tag.name) 
                        ? 'bg-gradient-to-r from-slate-blue to-sunset text-midnight scale-105' 
                        : 'bg-deep-plum/50 border border-slate-blue/30 text-slate-blue hover:border-slate-blue hover:text-blush'
                    }`}
                  >
                    {tag.name}
                    {tag.anime_count && <span className="ml-1 opacity-60">({tag.anime_count})</span>}
                  </button>
                )) : (
                  <p className="text-slate-blue/60">No tags found</p>
                )}
              </div>
            )}
          </div>

          {(selectedGenres.length > 0 || selectedTags.length > 0) && (
            <div className="mb-6 flex flex-wrap gap-2 items-center">
              <span className="text-slate-blue/60 text-sm">Active:</span>
              {selectedGenres.map(genre => (
                <span 
                  key={`g-${genre}`}
                  className="px-3 py-1 bg-sunset/20 border border-sunset/30 rounded-full text-sunset text-sm flex items-center gap-2"
                >
                  🎬 {genre}
                  <button onClick={() => toggleGenre(genre)} className="hover:text-blush">×</button>
                </span>
              ))}
              {selectedTags.map(tag => (
                <span 
                  key={`t-${tag}`}
                  className="px-3 py-1 bg-slate-blue/20 border border-slate-blue/30 rounded-full text-slate-blue text-sm flex items-center gap-2"
                >
                  🏷️ {tag}
                  <button onClick={() => toggleTag(tag)} className="hover:text-blush">×</button>
                </span>
              ))}
            </div>
          )}

          <div>
            <h3 className="text-lg font-semibold text-blush mb-4">
              {isSearching ? 'Searching...' : searchResults.length > 0 ? `Found ${searchResults.length} anime` : 'Results'}
            </h3>
            
            {isSearching ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                {[...Array(8)].map((_, i) => <CardSkeleton key={i} />)}
              </div>
            ) : searchResults.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                {searchResults.map((item, index) => (
                  <ContentCard 
                    key={item.id} 
                    item={item} 
                    index={index} 
                    onInfoClick={onInfoClick} 
                    onAddWatched={onAddWatched} 
                    onAddWatchlist={onAddWatchlist} 
                    isWatched={watchedIds.has(item.id)} 
                    isInWatchlist={watchlistIds.has(item.id)} 
                  />
                ))}
              </div>
            ) : hasActiveFilters ? (
              <div className="text-center py-16">
                <div className="text-6xl mb-4">😔</div>
                <p className="text-slate-blue/60 text-lg">No anime found</p>
                <p className="text-slate-blue/40 text-sm mt-2">Try different filters or search terms</p>
              </div>
            ) : (
              <div className="text-center py-16">
                <div className="text-6xl mb-4">🔍</div>
                <p className="text-slate-blue/60 text-lg">Search for anime by title</p>
                <p className="text-slate-blue/40 text-sm mt-2">Or select genres/tags above to browse</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const Dashboard: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'home' | 'account'>('home');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  
  const [trendingAnime, setTrendingAnime] = useState<Anime[]>([]);
  const [recommendations, setRecommendations] = useState<Anime[]>([]);
  const [seasonalAnime, setSeasonalAnime] = useState<Anime[]>([]);
  const [topRatedAnime, setTopRatedAnime] = useState<Anime[]>([]);
  const [watchedAnime, setWatchedAnime] = useState<Anime[]>([]);
  const [watchlistAnime, setWatchlistAnime] = useState<Anime[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  
  const [becauseYouWatched, setBecauseYouWatched] = useState<{ sourceAnime: string; items: Anime[] }>({ sourceAnime: '', items: [] });
  const [becauseYouLikeGenre, setBecauseYouLikeGenre] = useState<{ genre: string; items: Anime[] }>({ genre: '', items: [] });
  const [becauseYouLikeTag, setBecauseYouLikeTag] = useState<{ tag: string; items: Anime[] }>({ tag: '', items: [] });
  const [top10AllTime, setTop10AllTime] = useState<Anime[]>([]);
  
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [loadingSeasonal, setLoadingSeasonal] = useState(true);
  const [loadingTopRated, setLoadingTopRated] = useState(true);
  const [loadingLists, setLoadingLists] = useState(true);
  const [loadingBecauseWatched, setLoadingBecauseWatched] = useState(true);
  const [loadingBecauseGenre, setLoadingBecauseGenre] = useState(true);
  const [loadingBecauseTag, setLoadingBecauseTag] = useState(true);
  const [loadingTop10, setLoadingTop10] = useState(true);
  const [loadingUserStats, setLoadingUserStats] = useState(true);
  
  const [watchedIds, setWatchedIds] = useState<Set<number>>(new Set());
  const [watchlistIds, setWatchlistIds] = useState<Set<number>>(new Set());
  
  const [userStats, setUserStats] = useState<UserDetailedStats | null>(null);
  
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingAnimeId, setRatingAnimeId] = useState<number | null>(null);
  const [ratingAnimeTitle, setRatingAnimeTitle] = useState<string>('');
  const [pendingRating, setPendingRating] = useState(0);

  const getCurrentSeason = () => {
    const month = new Date().getMonth();
    if (month < 3) return { season: 'WINTER', year: new Date().getFullYear() };
    if (month < 6) return { season: 'SPRING', year: new Date().getFullYear() };
    if (month < 9) return { season: 'SUMMER', year: new Date().getFullYear() };
    return { season: 'FALL', year: new Date().getFullYear() };
  };
  const { season: currentSeason, year: currentYear } = getCurrentSeason();

  const fetchData = useCallback(async () => {
    setLoadingTrending(true);
    try {
      const trending = await animeApi.getTrending(20);
      setTrendingAnime(trending);
    } catch (err) { console.error('Failed to fetch trending:', err); }
    finally { setLoadingTrending(false); }

    setLoadingSeasonal(true);
    try {
      const seasonal = await animeApi.getSeasonal(currentYear, currentSeason, 20);
      setSeasonalAnime(seasonal);
    } catch (err) { console.error('Failed to fetch seasonal:', err); }
    finally { setLoadingSeasonal(false); }

    setLoadingTopRated(true);
    try {
      const topRated = await animeApi.getList({ sort_by: 'score', limit: 10 });
      setTopRatedAnime(topRated.map((anime, index) => ({ ...anime, rank: index + 1 })));
    } catch (err) { console.error('Failed to fetch top rated:', err); }
    finally { setLoadingTopRated(false); }

    setLoadingTop10(true);
    try {
      const top10 = await recommendationsApi.getTopAllTime(10);
      setTop10AllTime(top10.map((anime, index) => ({ ...anime, rank: index + 1 })));
    } catch (err) { 
      console.error('Failed to fetch top 10:', err);
      try {
        const top10Fallback = await animeApi.getList({ sort_by: 'score', limit: 10 });
        setTop10AllTime(top10Fallback.map((anime, index) => ({ ...anime, rank: index + 1 })));
      } catch (e) { console.error('Fallback also failed:', e); }
    }
    finally { setLoadingTop10(false); }

    try {
      const genreList = await genresApi.getAll();
      setGenres(genreList.map(g => g.name));
    } catch (err) { console.error('Failed to fetch genres:', err); }
  }, [currentSeason, currentYear]);

  const fetchUserData = useCallback(async () => {
    if (!isAuthenticated) {
      setLoadingRecs(false);
      setLoadingLists(false);
      setLoadingBecauseWatched(false);
      setLoadingBecauseGenre(false);
      setLoadingBecauseTag(false);
      setLoadingUserStats(false);
      return;
    }

    setLoadingRecs(true);
    try {
      const recs = await recommendationsApi.get('hybrid', 20);
      setRecommendations(recs);
    } catch (err) { setRecommendations([]); }
    finally { setLoadingRecs(false); }

    setLoadingLists(true);
    try {
      const [watched, watchlist] = await Promise.all([
        userListsApi.getWatched(),
        userListsApi.getWatchlist()
      ]);
      
      const watchedConverted = watched.map(w => convertAnime(w));
      
      const watchlistConverted = watchlist.map(w => convertAnime(w));

      setWatchedAnime(watchedConverted);
      setWatchlistAnime(watchlistConverted);
      setWatchedIds(new Set(watched.map(w => w.anime_id)));
      setWatchlistIds(new Set(watchlist.map(w => w.anime_id)));

      if (watched.length > 0) {
        setLoadingBecauseWatched(true);
        try {
          const randomIndex = Math.floor(Math.random() * watched.length);
          const randomWatched = watched[randomIndex];
          const becauseWatched = await recommendationsApi.getBecauseYouWatched(randomWatched.anime_id, 15);
          setBecauseYouWatched({
            sourceAnime: randomWatched.title_english || randomWatched.title_romaji || 'Unknown',
            items: becauseWatched.recommendations
          });
        } catch (err) { 
          console.error('Failed to fetch because-you-watched:', err);
          setBecauseYouWatched({ sourceAnime: '', items: [] });
        }
        finally { setLoadingBecauseWatched(false); }
      } else {
        setLoadingBecauseWatched(false);
      }
    } catch (err) { console.error('Failed to fetch user lists:', err); }
    finally { setLoadingLists(false); }


    setLoadingBecauseGenre(true);
    try {
      const userGenres = await genresApi.getUserPreferences();
      if (userGenres.length > 0) {

        const topGenres = userGenres.slice(0, Math.min(10, userGenres.length));
        const randomGenre = topGenres[Math.floor(Math.random() * topGenres.length)];
        const becauseGenre = await recommendationsApi.getBecauseYouLikeGenre(randomGenre.name, 15);
        setBecauseYouLikeGenre({
          genre: randomGenre.name,
          items: becauseGenre.recommendations
        });
      }
    } catch (err) { 
      console.error('Failed to fetch because-you-like-genre:', err);
      setBecauseYouLikeGenre({ genre: '', items: [] });
    }
    finally { setLoadingBecauseGenre(false); }

    setLoadingBecauseTag(true);
    try {
      const allTags = await tagsApi.getAll();
      if (allTags.length > 0) {
        const topTags = allTags.slice(0, Math.min(10, allTags.length));
        const randomTag = topTags[Math.floor(Math.random() * topTags.length)];
        const becauseTag = await recommendationsApi.getBecauseYouLikeTag(randomTag.name, 15);
        setBecauseYouLikeTag({
          tag: randomTag.name,
          items: becauseTag.recommendations
        });
      }
    } catch (err) { 
      console.error('Failed to fetch because-you-like-tag:', err);
      setBecauseYouLikeTag({ tag: '', items: [] });
    }
    finally { setLoadingBecauseTag(false); }

    setLoadingUserStats(true);
    try {
      const stats = await userListsApi.getDetailedStats();
      setUserStats(stats);
    } catch (err) {
      console.error('Failed to fetch user stats:', err);
      setUserStats(null);
    }
    finally { setLoadingUserStats(false); }

  }, [isAuthenticated]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { fetchUserData(); }, [fetchUserData]);

  const handleLogout = () => { logout(); navigate('/'); };
  const handleInfoClick = (animeId: number) => navigate(`/anime/${animeId}`);

  const findAnimeTitle = (animeId: number): string => {
    const allAnime = [...trendingAnime, ...recommendations, ...seasonalAnime, ...topRatedAnime, ...top10AllTime, ...watchedAnime, ...watchlistAnime, ...becauseYouWatched.items, ...becauseYouLikeGenre.items, ...becauseYouLikeTag.items];
    const found = allAnime.find(a => a.id === animeId);
    return found?.title || 'this anime';
  };

  const handleAddWatched = async (animeId: number) => {
    if (!isAuthenticated) { navigate('/login'); return; }
    
    if (watchedIds.has(animeId)) {
      try {
        await userListsApi.removeFromWatched(animeId);
        setWatchedIds(prev => { const s = new Set(prev); s.delete(animeId); return s; });
        setWatchedAnime(prev => prev.filter(a => a.id !== animeId));
      } catch (err) { console.error('Failed to remove from watched:', err); }
    } else {
      setRatingAnimeId(animeId);
      setRatingAnimeTitle(findAnimeTitle(animeId));
      setPendingRating(0);
      setShowRatingModal(true);
    }
  };

  const handleConfirmRating = async () => {
    if (!ratingAnimeId || pendingRating === 0) return;
    
    try {
      await userListsApi.addToWatched(ratingAnimeId, { score: pendingRating, status: 'COMPLETED' });
      setWatchedIds(prev => new Set([...prev, ratingAnimeId]));
      
      if (watchlistIds.has(ratingAnimeId)) {
        setWatchlistIds(prev => { const s = new Set(prev); s.delete(ratingAnimeId); return s; });
        setWatchlistAnime(prev => prev.filter(a => a.id !== ratingAnimeId));
      }
      
      setShowRatingModal(false);
      setRatingAnimeId(null);
      setPendingRating(0);
      fetchUserData();
    } catch (err) { 
      console.error('Failed to add to watched:', err); 
    }
  };

  const handleCancelRating = () => {
    setShowRatingModal(false);
    setRatingAnimeId(null);
    setPendingRating(0);
  };

  const handleAddWatchlist = async (animeId: number) => {
    if (!isAuthenticated) { navigate('/login'); return; }
    try {
      if (watchlistIds.has(animeId)) {
        await userListsApi.removeFromWatchlist(animeId);
        setWatchlistIds(prev => { const s = new Set(prev); s.delete(animeId); return s; });
        setWatchlistAnime(prev => prev.filter(a => a.id !== animeId));
      } else if (!watchedIds.has(animeId)) {
        await userListsApi.addToWatchlist(animeId);
        setWatchlistIds(prev => new Set([...prev, animeId]));
        fetchUserData();
      }
    } catch (err) { console.error('Failed to update watchlist:', err); }
  };

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => { 
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setShowRatingModal(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="floating-shape w-80 h-80 top-20 left-20 opacity-20" style={{ animationDelay: '0s' }}></div>
      <div className="floating-shape w-40 h-40 top-1/2 right-10 opacity-30" style={{ animationDelay: '3s' }}></div>
      <div className="floating-shape w-60 h-60 bottom-10 left-1/3 opacity-25" style={{ animationDelay: '6s' }}></div>

      <nav className="glass-card mx-6 md:mx-8 lg:mx-12 mt-4 p-4 sticky top-4 z-40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3"> 
      <img 
        src="/logo_animagus_gradient.png" 
        alt="AniMagus Logo" 
        className="w-10 h-10 object-contain drop-shadow-md"
      />
          <h1 className="text-xl md:text-2xl font-display font-bold gradient-text">AniMagus</h1>
          </div>
          <div className="flex items-center space-x-1 md:space-x-2">
            <button onClick={() => setActiveTab('home')}
              className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-all duration-300 ${activeTab === 'home' ? 'bg-gradient-to-r from-sunset/20 to-slate-blue/20 text-blush border border-sunset/30' : 'text-slate-blue/80 hover:text-blush hover:bg-deep-plum/30'}`}>
              <HomeIcon /><span className="hidden md:inline font-medium">Home</span>
            </button>
            <button onClick={() => setIsSearchOpen(true)} className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg text-slate-blue/80 hover:text-blush hover:bg-deep-plum/30 transition-all duration-300">
              <SearchIcon /><span className="hidden md:inline font-medium">Search</span>
            </button>
            <button onClick={() => setActiveTab('account')}
              className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-all duration-300 ${activeTab === 'account' ? 'bg-gradient-to-r from-sunset/20 to-slate-blue/20 text-blush border border-sunset/30' : 'text-slate-blue/80 hover:text-blush hover:bg-deep-plum/30'}`}>
              <UserIcon /><span className="hidden md:inline font-medium">My Account</span>
            </button>
          </div>

          <div className="flex items-center space-x-3 md:space-x-4">
            {user && (
              <div className="hidden sm:flex items-center space-x-3">
                <div className="w-9 h-9 bg-gradient-to-r from-sunset to-slate-blue rounded-full flex items-center justify-center">
                  <span className="text-midnight font-semibold text-sm">{(user.username || 'U').charAt(0).toUpperCase()}</span>
                </div>
                <span className="hidden lg:inline text-blush font-medium">{user.username}</span>
              </div>
            )}
            <button onClick={handleLogout} className="px-3 md:px-4 py-2 bg-transparent border border-slate-blue/50 text-slate-blue text-sm rounded-lg hover:bg-slate-blue hover:text-midnight transition-all duration-300">
              Logout
            </button>
          </div>
        </div>
      </nav>

      <SearchModal 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)}
        onInfoClick={(id) => { setIsSearchOpen(false); handleInfoClick(id); }}
        onAddWatched={handleAddWatched} 
        onAddWatchlist={handleAddWatchlist}
        watchedIds={watchedIds} 
        watchlistIds={watchlistIds}
      />

      {showRatingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-midnight/90 backdrop-blur-md"
            onClick={handleCancelRating}
          />
          <div className="relative glass-card p-8 max-w-md w-full animate-slide-up">
            <h3 className="text-2xl font-display font-bold gradient-text mb-2 text-center">
              Rate this Anime
            </h3>
            <p className="text-slate-blue/70 text-center mb-6 line-clamp-2">{ratingAnimeTitle}</p>
            
            <div className="flex justify-center mb-6">
              <RatingStars 
                rating={pendingRating} 
                onRate={setPendingRating}
                interactive={true}
                size="lg"
              />
            </div>
            
            <p className="text-center text-2xl font-bold text-sunset mb-6">
              {pendingRating > 0 ? `${pendingRating}/10` : 'Select a rating'}
            </p>
            
            <div className="flex gap-4">
              <button
                onClick={handleCancelRating}
                className="flex-1 py-3 px-4 bg-deep-plum/50 border border-slate-blue/30 rounded-xl text-slate-blue font-semibold hover:border-sunset transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRating}
                disabled={pendingRating === 0}
                className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all duration-300 ${
                  pendingRating > 0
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

      <main className="pt-4">
        {activeTab === 'home' ? (
          <>
            <HeroBanner items={trendingAnime} onInfoClick={handleInfoClick} onAddWatchlist={handleAddWatchlist} onAddWatched={handleAddWatched} watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingTrending} />
            <div className="space-y-4">
              {isAuthenticated && (
                <ContentRow title="✨ Recommended For You" items={recommendations.length > 0 ? recommendations : trendingAnime}
                  onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                  watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingRecs} />
              )}

              <ContentRow title="🔥 Trending Now" items={trendingAnime}
                onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingTrending} />

              <ContentRow title={`📅 ${currentSeason} ${currentYear} Season`} items={seasonalAnime}
                onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingSeasonal} />

              {isAuthenticated && becauseYouWatched.sourceAnime && becauseYouWatched.items.length > 0 && (
                <ContentRow title={`🎬 Because You Watched "${becauseYouWatched.sourceAnime}"`} items={becauseYouWatched.items}
                  onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                  watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingBecauseWatched} />
              )}

              {isAuthenticated && becauseYouLikeGenre.genre && becauseYouLikeGenre.items.length > 0 && (
                <ContentRow title={`❤️ Because You Like ${becauseYouLikeGenre.genre}`} items={becauseYouLikeGenre.items}
                  onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                  watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingBecauseGenre} />
              )}


              {isAuthenticated && becauseYouLikeTag.tag && becauseYouLikeTag.items.length > 0 && (
                <ContentRow title={`🏷️ Because You Like ${becauseYouLikeTag.tag}`} items={becauseYouLikeTag.items}
                  onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                  watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingBecauseTag} />
              )}

              <ContentRow title="🏆 Top 10 All Time" items={top10AllTime} variant="popular"
                onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingTop10} />

              {isAuthenticated && watchedAnime.length > 0 && (
                <ContentRow title="📺 Your Watched List" items={watchedAnime}
                  onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                  watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingLists} />
              )}

              {isAuthenticated && watchlistAnime.length > 0 && (
                <ContentRow title="📋 Your Watchlist" items={watchlistAnime}
                  onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist}
                  watchedIds={watchedIds} watchlistIds={watchlistIds} isLoading={loadingLists} />
              )}
            </div>
          </>
        ) : (
          <div className="px-8 md:px-12 lg:px-20 py-8">
            <div className="max-w-6xl mx-auto">
              <h2 className="text-3xl font-display font-bold gradient-text mb-8">My Account</h2>
              <div className="grid gap-6">
                <div className="glass-card p-6 md:p-8">
                  <h3 className="text-xl font-semibold text-blush mb-6">Profile Information</h3>
                  {user ? (
                    <div className="space-y-6">
                      <div className="flex items-center space-x-4">
                        <div className="w-20 h-20 bg-gradient-to-r from-sunset to-slate-blue rounded-full flex items-center justify-center shadow-lg shadow-sunset/30">
                          <span className="text-midnight font-bold text-3xl">{(user.username || 'U').charAt(0).toUpperCase()}</span>
                        </div>
                        <div>
                          <p className="text-blush font-semibold text-xl">{user.username}</p>
                          <p className="text-slate-blue/70">{user.email}</p>
                          <p className="text-green-400 text-sm mt-1">● {user.is_active ? 'Active' : 'Inactive'}</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-slate-blue/80 mb-4">Sign in to access your profile.</p>
                      <a href="/login" className="btn-primary inline-block">Sign In</a>
                    </div>
                  )}
                </div>

                {user && (
                  <div className="glass-card p-6 md:p-8">
                    <h3 className="text-xl font-semibold text-blush mb-6 flex items-center gap-2">
                      📊 Your Statistics
                      {loadingUserStats && <span className="text-sm text-slate-blue/60 animate-pulse">Loading...</span>}
                    </h3>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-4 mb-8">
                      <div className="bg-gradient-to-br from-sunset/20 to-transparent p-4 rounded-xl border border-sunset/30">
                        <p className="text-slate-blue/80 text-xs uppercase tracking-wide">Anime Watched</p>
                        <p className="text-blush font-bold text-3xl">{userStats?.total_anime_watched || watchedIds.size}</p>
                      </div>
                      <div className="bg-gradient-to-br from-slate-blue/20 to-transparent p-4 rounded-xl border border-slate-blue/30">
                        <p className="text-slate-blue/80 text-xs uppercase tracking-wide">Episodes</p>
                        <p className="text-blush font-bold text-3xl">{userStats?.total_episodes || 0}</p>
                      </div>
                      
                      <div className="bg-gradient-to-br from-yellow-500/20 to-transparent p-4 rounded-xl border border-yellow-500/30">
                        <p className="text-slate-blue/80 text-xs uppercase tracking-wide">Avg Score</p>
                        <p className="text-yellow-400 font-bold text-3xl flex items-center gap-1">
                          {userStats?.average_score?.toFixed(1) || '—'}
                          <span className="text-lg">⭐</span>
                        </p>
                      </div>
                      <div className="bg-gradient-to-br from-green-500/20 to-transparent p-4 rounded-xl border border-green-500/30">
                        <p className="text-slate-blue/80 text-xs uppercase tracking-wide">Plan to Watch</p>
                        <p className="text-blush font-bold text-3xl">{watchlistIds.size}</p>
                      </div>
                      
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                      <div className="bg-deep-plum/40 p-5 rounded-xl border border-slate-blue/20">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-2xl">❤️</span>
                          <h4 className="text-blush font-semibold">Favorite Genre</h4>
                        </div>
                        {userStats?.favorite_genre ? (
                          <div>
                            <p className="text-sunset font-bold text-2xl">{userStats.favorite_genre.genre}</p>
                            <p className="text-slate-blue/70 text-sm mt-1">
                              {userStats.favorite_genre.watch_count} anime watched • {userStats.favorite_genre.avg_rating?.toFixed(1)}⭐ avg
                            </p>
                          </div>
                        ) : (
                          <p className="text-slate-blue/50">Watch more anime to see your favorite genre</p>
                        )}
                      </div>

                      <div className="bg-deep-plum/40 p-5 rounded-xl border border-slate-blue/20">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-2xl">🏷️</span>
                          <h4 className="text-blush font-semibold">Favorite Tag</h4>
                        </div>
                        {userStats?.favorite_tag ? (
                          <div>
                            <p className="text-sunset font-bold text-2xl">{userStats.favorite_tag.tag}</p>
                            <p className="text-slate-blue/70 text-sm mt-1">
                              {userStats.favorite_tag.watch_count} anime watched • {userStats.favorite_tag.avg_rating?.toFixed(1)}⭐ avg
                            </p>
                          </div>
                        ) : (
                          <p className="text-slate-blue/50">Watch more anime to see your favorite tag</p>
                        )}
                      </div>

                      <div className="bg-deep-plum/40 p-5 rounded-xl border border-slate-blue/20">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-2xl">🎯</span>
                          <h4 className="text-blush font-semibold">Favorite Combo</h4>
                        </div>
                        {userStats?.favorite_combinations && userStats.favorite_combinations.length > 0 ? (
                          <div>
                            <p className="text-sunset font-bold text-lg">
                              {userStats.favorite_combinations[0].genre} + {userStats.favorite_combinations[0].tag}
                            </p>
                            <p className="text-slate-blue/70 text-sm mt-1">
                              {userStats.favorite_combinations[0].combo_count} anime • {userStats.favorite_combinations[0].avg_rating?.toFixed(1)}⭐ avg
                            </p>
                          </div>
                        ) : (
                          <p className="text-slate-blue/50">Watch more anime to see your favorite combo</p>
                        )}
                      </div>
                    </div>

                    {userStats?.top_5_genres && userStats.top_5_genres.length > 0 && (
                      <div className="mb-8">
                        <h4 className="text-blush font-semibold mb-4 flex items-center gap-2">
                          <span className="text-xl">📈</span> Top 5 Genres
                        </h4>
                        <div className="space-y-3">
                          {userStats.top_5_genres.map((genre, index) => {
                            const maxCount = userStats.top_5_genres[0]?.anime_count || 1;
                            const percentage = (genre.anime_count / maxCount) * 100;
                            const colors = ['from-sunset to-orange-400', 'from-slate-blue to-blue-400', 'from-purple-500 to-pink-400', 'from-green-500 to-emerald-400', 'from-yellow-500 to-amber-400'];
                            return (
                              <div key={genre.genre} className="flex items-center gap-4">
                                <div className="w-8 h-8 rounded-full bg-deep-plum/50 flex items-center justify-center text-blush font-bold">
                                  {index + 1}
                                </div>
                                <div className="flex-1">
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="text-blush font-medium">{genre.genre}</span>
                                    <span className="text-slate-blue/70 text-sm">
                                      {genre.anime_count} anime • {genre.avg_rating?.toFixed(1)}⭐
                                    </span>
                                  </div>
                                  <div className="h-3 bg-deep-plum/50 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full bg-gradient-to-r ${colors[index]} rounded-full transition-all duration-1000`}
                                      style={{ width: `${percentage}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {userStats?.top_rated_by_user && userStats.top_rated_by_user.length > 0 && (
                      <div className="mb-8">
                        <h4 className="text-blush font-semibold mb-4 flex items-center gap-2">
                          <span className="text-xl">🏆</span> Your Top Rated Anime
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                          {userStats.top_rated_by_user.slice(0, 5).map((anime, index) => (
                            <div 
                              key={anime.anime_id}
                              className="relative group cursor-pointer"
                              onClick={() => handleInfoClick(anime.anime_id)}
                            >
                              <div className="relative aspect-[2/3] rounded-xl overflow-hidden">
                                <img 
                                  src={anime.cover_image || `https://picsum.photos/seed/${anime.anime_id}/300/450`}
                                  alt={anime.title_english || anime.title_romaji || 'Anime'}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-midnight via-transparent to-transparent" />
                                <div className="absolute top-2 left-2 w-8 h-8 bg-yellow-500/90 rounded-full flex items-center justify-center text-midnight font-bold text-sm">
                                  #{index + 1}
                                </div>
                                <div className="absolute top-2 right-2 px-2 py-1 bg-yellow-500/90 rounded-full text-midnight text-xs font-bold flex items-center gap-1">
                                  ⭐ {anime.user_score}
                                </div>
                                <div className="absolute bottom-0 left-0 right-0 p-3">
                                  <p className="text-blush font-semibold text-sm line-clamp-2">
                                    {anime.title_english || anime.title_romaji}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {userStats?.favorite_combinations && userStats.favorite_combinations.length > 1 && (
                      <div>
                        <h4 className="text-blush font-semibold mb-4 flex items-center gap-2">
                          <span className="text-xl">🎨</span> Your Favorite Genre + Tag Combinations
                        </h4>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {userStats.favorite_combinations.slice(0, 6).map((combo, index) => (
                            <div 
                              key={`${combo.genre}-${combo.tag}`}
                              className="bg-deep-plum/30 p-3 rounded-xl border border-slate-blue/20 flex items-center gap-3"
                            >
                              <div className="w-8 h-8 rounded-full bg-gradient-to-r from-sunset/50 to-slate-blue/50 flex items-center justify-center text-blush font-bold text-sm">
                                {index + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-blush font-medium text-sm truncate">
                                  {combo.genre} + {combo.tag}
                                </p>
                                <p className="text-slate-blue/60 text-xs">
                                  {combo.combo_count} anime • {combo.avg_rating?.toFixed(1)}⭐
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {user && watchedAnime.length > 0 && (
                  <div className="glass-card p-6 md:p-8">
                    <h3 className="text-xl font-semibold text-blush mb-6 flex items-center gap-2">
                      📺 Already Watched ({watchedAnime.length})
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                      {watchedAnime.map((anime, index) => (
                        <ContentCard key={anime.id} item={anime} index={index} onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist} isWatched={true} isInWatchlist={false} />
                      ))}
                    </div>
                  </div>
                )}

                {user && watchlistAnime.length > 0 && (
                  <div className="glass-card p-6 md:p-8">
                    <h3 className="text-xl font-semibold text-blush mb-6 flex items-center gap-2">
                      📋 Plan to Watch ({watchlistAnime.length})
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                      {watchlistAnime.map((anime, index) => (
                        <ContentCard key={anime.id} item={anime} index={index} onInfoClick={handleInfoClick} onAddWatched={handleAddWatched} onAddWatchlist={handleAddWatchlist} isWatched={false} isInWatchlist={true} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <footer className="glass-card mx-6 md:mx-8 lg:mx-12 mt-12 mb-4 p-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img 
                src="/logo_animagus_gradient.png" 
                alt="AniMagus Logo" 
                className="w-8 h-8 object-contain opacity-80 group-hover:opacity-100 transition-opacity"
              />
              <span className="text-2xl font-display font-bold gradient-text pb-1">
                AniMagus
              </span>
            </div>

            <p className="text-slate-blue/60 text-sm">© 2026 AniMagus. All rights reserved.</p>
          </div>
        </footer>
      </main>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .line-clamp-3 { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        @keyframes fade-in { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.5s ease-out; }
        @keyframes slide-up { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-slide-up { animation: slide-up 0.3s ease-out; }
      `}</style>
    </div>
  );
};

export default Dashboard;
