import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const PlayIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="5 3 19 12 5 21 5 3"></polygon>
  </svg>
);

const UserIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
    <circle cx="12" cy="7" r="4"></circle>
  </svg>
);

const StarIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
  </svg>
);

const ListIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6"></line>
    <line x1="8" y1="12" x2="21" y2="12"></line>
    <line x1="8" y1="18" x2="21" y2="18"></line>
    <line x1="3" y1="6" x2="3.01" y2="6"></line>
    <line x1="3" y1="12" x2="3.01" y2="12"></line>
    <line x1="3" y1="18" x2="3.01" y2="18"></line>
  </svg>
);

const TrendingIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
    <polyline points="17 6 23 6 23 12"></polyline>
  </svg>
);

const SearchIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"></circle>
    <path d="m21 21-4.35-4.35"></path>
  </svg>
);

const BellIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
  </svg>
);

const CalendarIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
    <line x1="16" y1="2" x2="16" y2="6"></line>
    <line x1="8" y1="2" x2="8" y2="6"></line>
    <line x1="3" y1="10" x2="21" y2="10"></line>
  </svg>
);

const TagIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
    <line x1="7" y1="7" x2="7.01" y2="7"></line>
  </svg>
);

const ChartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10"></line>
    <line x1="12" y1="20" x2="12" y2="4"></line>
    <line x1="6" y1="20" x2="6" y2="14"></line>
  </svg>
);

const HeartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
  </svg>
);

const CheckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>
);

const ArrowRightIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12"></line>
    <polyline points="12 5 19 12 12 19"></polyline>
  </svg>
);

const FeatureCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  delay: number;
}> = ({ icon, title, description, delay }) => {
  return (
    <div 
      className="glass-card p-6 hover:scale-105 transition-all duration-300 hover:shadow-xl hover:shadow-sunset/10 group animate-slide-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="w-12 h-12 bg-gradient-to-r from-sunset to-slate-blue rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform text-midnight">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-blush mb-2">{title}</h3>
      <p className="text-slate-blue/80 text-sm leading-relaxed">{description}</p>
    </div>
  );
};

const FloatingCard: React.FC<{
  image: string;
  className: string;
  delay: number;
}> = ({ image, className, delay }) => {
  return (
    <div 
      className={`absolute rounded-xl overflow-hidden shadow-2xl opacity-60 hover:opacity-90 transition-opacity duration-500 ${className}`}
      style={{ 
        animation: `float ${8 + delay}s ease-in-out infinite`,
        animationDelay: `${delay}s`
      }}
    >
      <img src={image} alt="" className="w-full h-full object-cover" />
    </div>
  );
};

const LandingPage: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const features = [
    {
      icon: <UserIcon />,
      title: "Personal Profile",
      description: "Track your watched anime with detailed statistics, watch time analytics, and a complete history of your anime journey."
    },

    {
      icon: <ListIcon />,
      title: "Watchlist Management",
      description: "Organize your anime with 'Plan to Watch' and 'Currently Watching'."
    },
    {
      icon: <HeartIcon />,
      title: "Smart Recommendations",
      description: "Get personalized suggestions based on your ratings, favorite genres, and viewing patterns powered by intelligent algorithms."
    },
    {
      icon: <TrendingIcon />,
      title: "Trending & Popular",
      description: "Discover what's hot right now with real-time trending charts, community favorites, and critically acclaimed titles."
    },
    {
      icon: <CalendarIcon />,
      title: "Seasonal Highlights",
      description: "Stay up-to-date with current season releases, upcoming premieres, and curated seasonal recommendations."
    },

    {
      icon: <SearchIcon />,
      title: "Powerful Search",
      description: "Find any anime instantly by title (Japanese or English), tags, studios, year, or any combination of filters."
    },
  ];

  const animeImages = [
    "https://cdn.myanimelist.net/images/anime/1015/138006.jpg",
    "https://cdn.myanimelist.net/images/anime/1141/142503.jpg",
    "https://cdn.myanimelist.net/images/anime/1286/99889.jpg",
    "https://cdn.myanimelist.net/images/anime/1171/109222.jpg",
    "https://cdn.myanimelist.net/images/anime/1806/126216.jpg",
    "https://cdn.myanimelist.net/images/anime/1935/127974.jpg",
  ];

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="floating-shape w-96 h-96 -top-20 -left-20 opacity-20" style={{ animationDelay: '0s' }}></div>
      <div className="floating-shape w-64 h-64 top-1/3 right-10 opacity-25" style={{ animationDelay: '2s' }}></div>
      <div className="floating-shape w-80 h-80 bottom-20 left-1/4 opacity-20" style={{ animationDelay: '4s' }}></div>
      <div className="floating-shape w-48 h-48 top-2/3 right-1/3 opacity-30" style={{ animationDelay: '6s' }}></div>

      <nav className="glass-card mx-6 md:mx-8 lg:mx-12 mt-4 p-4 sticky top-4 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img 
              src="/favicon192.ico" 
              alt="Logo" 
              className="w-8 h-8 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <h1 className="text-xl md:text-2xl font-display font-bold gradient-text">
              AniMagus
            </h1>
          </div>
          
          <div className="flex items-center space-x-3">
            <Link
              to="/login"
              className="px-4 py-2 text-slate-blue hover:text-blush transition-colors font-medium"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-5 py-2 bg-gradient-to-r from-sunset to-slate-blue text-midnight font-semibold rounded-lg hover:scale-105 transition-transform"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative px-6 md:px-12 lg:px-20 pt-16 pb-24">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <FloatingCard 
            image={animeImages[0]} 
            className="w-32 h-48 top-20 left-[10%] rotate-[-8deg]" 
            delay={0} 
          />
          <FloatingCard 
            image={animeImages[1]} 
            className="w-28 h-40 top-40 right-[15%] rotate-[12deg]" 
            delay={1.5} 
          />
          <FloatingCard 
            image={animeImages[2]} 
            className="w-24 h-36 bottom-32 left-[20%] rotate-[6deg]" 
            delay={3} 
          />
          <FloatingCard 
            image={animeImages[3]} 
            className="w-28 h-40 top-60 left-[5%] rotate-[-12deg] hidden lg:block" 
            delay={2} 
          />
          <FloatingCard 
            image={animeImages[4]} 
            className="w-32 h-48 bottom-20 right-[8%] rotate-[-6deg]" 
            delay={4} 
          />
          <FloatingCard 
            image={animeImages[5]} 
            className="w-24 h-36 top-32 right-[5%] rotate-[15deg] hidden lg:block" 
            delay={2.5} 
          />
        </div>

        <div className={`relative z-10 max-w-4xl mx-auto text-center transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          
                  <div className="inline-flex items-center justify-center gap-4 mb-8">
              <img 
                src="/logo_animagus_gradient.png" 
                alt="AniMagus Logo" 
                className="w-24 h-24 md:w-60 md:h-60 object-contain drop-shadow-xl"
              />

              
              <div className="flex flex-col text-left">
                <h1 className="text-6xl md:text-6xl font-display font-bold gradient-text leading-none pb-2">
                  AniMagus
                </h1>
                <p className="text-slate-blue/70 text-m md:text-2xl font-large tracking-wide">
                  Your Ultimate Anime Companion
                </p>
              </div>
            </div>

          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold mb-6 leading-tight">
            <span className="gradient-text">Discover, Track & </span>
            <br />
            <span className="text-blush">Experience Anime</span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-blue/90 mb-10 max-w-2xl mx-auto leading-relaxed">
            Your personalized anime hub. Track what you watch, get smart recommendations, 
            and never miss a new episode of your favorite shows.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="group flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-sunset to-slate-blue text-midnight font-bold rounded-xl hover:scale-105 transition-all duration-300 shadow-lg shadow-sunset/25"
            >
              <PlayIcon />
              <span>Start Your Journey</span>
              <ArrowRightIcon />
            </Link>
            <Link
              to="/login"
              className="flex items-center gap-2 px-8 py-4 bg-deep-plum/50 backdrop-blur-sm border border-slate-blue/30 text-blush font-semibold rounded-xl hover:bg-deep-plum/70 transition-colors"
            >
              Already have an account? Sign In
            </Link>
          </div>

          
        </div>
      </section>

      <section className="px-6 md:px-12 lg:px-20 py-20 relative">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-display font-bold gradient-text mb-4">
            Everything You Need
          </h2>
          <p className="text-slate-blue/80 max-w-2xl mx-auto">
            From tracking your progress to discovering your next favorite anime, 
            AniMagus has all the tools to enhance your anime experience.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {features.map((feature, index) => (
            <FeatureCard
              key={index}
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
              delay={index * 100}
            />
          ))}
        </div>
      </section>

      <section className="px-6 md:px-12 lg:px-20 py-20">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold gradient-text mb-4">
              Get Started in Minutes
            </h2>
            <p className="text-slate-blue/80">
              Three simple steps to your personalized anime experience
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: "01",
                title: "Create Your Profile",
                description: "Sign up for free and set up your anime preferences and favorite genres."
              },
              {
                step: "02",
                title: "Rate & Track",
                description: "Start rating anime you've watched and add shows to your watchlist."
              },
              {
                step: "03",
                title: "Get Recommendations",
                description: "Receive personalized suggestions based on your unique taste."
              }
            ].map((item, index) => (
              <div key={index} className="relative animate-slide-up" style={{ animationDelay: `${index * 150}ms` }}>
                <div className="glass-card p-8 h-full relative overflow-hidden group hover:shadow-xl hover:shadow-sunset/10 transition-all duration-300">
                  <span className="absolute -top-4 -right-4 text-8xl font-display font-bold text-sunset/10 group-hover:text-sunset/20 transition-colors">
                    {item.step}
                  </span>
                  <div className="relative z-10">
                    <div className="w-10 h-10 bg-gradient-to-r from-sunset to-slate-blue rounded-full flex items-center justify-center text-midnight font-bold mb-4">
                      {index + 1}
                    </div>
                    <h3 className="text-xl font-semibold text-blush mb-3">{item.title}</h3>
                    <p className="text-slate-blue/80">{item.description}</p>
                  </div>
                </div>
                {index < 2 && (
                  <div className="hidden md:block absolute top-1/2 -right-4 transform -translate-y-1/2 text-slate-blue/30">
                    <ArrowRightIcon />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>


      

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

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) rotate(var(--rotation, 0deg)); }
          50% { transform: translateY(-20px) rotate(var(--rotation, 0deg)); }
        }
        .animate-slide-up {
          animation: slideUp 0.6s ease-out forwards;
          opacity: 0;
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default LandingPage;
