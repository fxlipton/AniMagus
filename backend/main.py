from fastapi import FastAPI, Depends, HTTPException, status, Query, Body
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Optional, List
from pydantic import BaseModel
import logging

from database import (
    get_db, engine, Neo4jDB,
    ensure_user_node,
    get_user_watched, add_to_watched, update_watched_score, 
    update_watched_progress, remove_from_watched, get_watched_stats,
    get_user_watchlist, add_to_watchlist, update_watchlist_priority,
    remove_from_watchlist, move_watchlist_to_watched,
    set_user_genre_preferences, get_user_genre_preferences,
    get_anime_list, get_anime_by_id, get_anime_relations,
    search_anime, get_trending_anime, get_seasonal_anime,
    get_all_genres, get_all_tags, search_anime_advanced, get_anime_user_status
)
from models import Base, User
from schemas import UserCreate, UserResponse, Token, UserLogin
from auth import verify_password, get_password_hash, create_access_token, verify_token
from recommendation_engine import RecommendationEngine

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AniMagus API",
    description="Anime tracking and recommendation system with hybrid recommendations",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)

class WatchedAnimeRequest(BaseModel):
    score: Optional[float] = None
    status: str = "COMPLETED"
    progress: Optional[int] = None
    notes: Optional[str] = None


class WatchlistRequest(BaseModel):
    priority: int = 0
    notes: Optional[str] = None


class GenrePreferencesRequest(BaseModel):
    genres: List[str]


class AdvancedSearchRequest(BaseModel):
    query: Optional[str] = None
    genres: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    limit: int = 50

def get_current_user_optional(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    if not token:
        return None
    payload = verify_token(token)
    if not payload:
        return None
    email = payload.get("sub")
    return db.query(User).filter(User.email == email).first() if email else None


def require_auth(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    user = get_current_user_optional(token, db)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

@app.get("/")
async def root():
    return {
        "message": "AniMagus API", 
        "version": "2.0.0",
        "features": [
            "Content-Based Recommendations",
            "Collaborative Filtering",
            "Hybrid Recommendations",
            "User Lists (Watched, Watchlist)",
            "Genre Preferences"
        ]
    }


@app.get("/health")
async def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        Neo4jDB.query("RETURN 1")
        return {"status": "healthy", "sql_server": "connected", "neo4j": "connected"}
    except Exception as e:
        return {"status": "unhealthy", "error": str(e)}

@app.post("/register", response_model=UserResponse)
async def register(user: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == user.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if db.query(User).filter(User.username == user.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")
    
    db_user = User(
        email=user.email,
        username=user.username,
        hashed_password=get_password_hash(user.password),
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    try:
        ensure_user_node(db_user.id, db_user.username)
    except Exception as e:
        logger.warning(f"Could not create Neo4j user node: {e}")
    
    logger.info(f"User registered: {user.email}")
    return db_user


@app.post("/token", response_model=Token)
async def login_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=401, detail="Inactive user")
    ensure_user_node(user.id, user.username)
    return {"access_token": create_access_token(data={"sub": user.email}), "token_type": "bearer"}


@app.post("/login", response_model=Token)
async def login(user_login: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_login.email).first()
    if not user or not verify_password(user_login.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=401, detail="Inactive user")
    ensure_user_node(user.id, user.username)
    return {"access_token": create_access_token(data={"sub": user.email}), "token_type": "bearer"}


@app.get("/users/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(require_auth)):
    return current_user

@app.get("/recommendations")
async def get_recommendations(
    type: str = Query("hybrid", regex="^(content|collaborative|hybrid)$"),
    limit: int = Query(20, ge=1, le=50),
    current_user: User = Depends(require_auth)
):
    engine = RecommendationEngine(Neo4jDB.query)
    
    if type == "content":
        return engine.get_content_based_recommendations(current_user.id, limit)
    elif type == "collaborative":
        return engine.get_collaborative_recommendations(current_user.id, limit)
    else:
        return engine.get_hybrid_recommendations(current_user.id, limit)


@app.get("/recommendations/because-you-watched")
async def get_because_you_watched(
    anime_id: Optional[int] = None,
    limit: int = Query(10, ge=1, le=20),
    current_user: User = Depends(require_auth)
):
    engine = RecommendationEngine(Neo4jDB.query)
    return engine.get_because_you_watched(current_user.id, anime_id, limit)


@app.get("/recommendations/trending")
async def get_personalized_trending(
    limit: int = Query(10, ge=1, le=20),
    current_user: User = Depends(require_auth)
):
    engine = RecommendationEngine(Neo4jDB.query)
    return engine.get_personalized_trending(current_user.id, limit)


@app.get("/recommendations/because-you-like-genre")
async def get_because_you_like_genre(
    genre: str = Query(..., min_length=1),
    limit: int = Query(10, ge=1, le=20),
    current_user: User = Depends(require_auth)
):
    try:
        query = """
        MATCH (a:Anime)-[:HAS_GENRE]->(g:Genre {name: $genre})
        WHERE a.average_score IS NOT NULL
          AND NOT EXISTS {
            MATCH (u:User {id: $user_id})-[:WATCHED]->(a)
          }
        
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(og:Genre)
        WITH a, collect(DISTINCT og.name) as genres
        
        RETURN a.id as anime_id,
               a.title_english as title_english,
               a.title_romaji as title_romaji,
               a.cover_image_large as cover_image,
               a.average_score as score,
               a.popularity as popularity,
               a.episodes as episodes,
               genres
        ORDER BY a.average_score DESC, a.popularity DESC
        LIMIT $limit
        """
        
        results = Neo4jDB.query(query, {
            "genre": genre,
            "user_id": current_user.id,
            "limit": limit
        })
        
        return {
            "genre": genre,
            "recommendations": results
        }
    except Exception as e:
        logger.error(f"Error in because-you-like-genre: {e}")
        return {"genre": genre, "recommendations": []}


@app.get("/recommendations/because-you-like-tag")
async def get_because_you_like_tag(
    tag: str = Query(..., min_length=1),
    limit: int = Query(10, ge=1, le=20),
    current_user: User = Depends(require_auth)
):
    try:
        query = """
        MATCH (a:Anime)-[:HAS_TAG]->(t:Tag {name: $tag})
        WHERE a.average_score IS NOT NULL
          AND NOT EXISTS {
            MATCH (u:User {id: $user_id})-[:WATCHED]->(a)
          }
        
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        WITH a, collect(DISTINCT g.name) as genres
        
        OPTIONAL MATCH (a)-[:HAS_TAG]->(ot:Tag)
        WITH a, genres, collect(DISTINCT ot.name) as tags
        
        RETURN a.id as anime_id,
               a.title_english as title_english,
               a.title_romaji as title_romaji,
               a.cover_image_large as cover_image,
               a.average_score as score,
               a.popularity as popularity,
               a.episodes as episodes,
               genres,
               tags
        ORDER BY a.average_score DESC, a.popularity DESC
        LIMIT $limit
        """
        
        results = Neo4jDB.query(query, {
            "tag": tag,
            "user_id": current_user.id,
            "limit": limit
        })
        
        return {
            "tag": tag,
            "recommendations": results
        }
    except Exception as e:
        logger.error(f"Error in because-you-like-tag: {e}")
        return {"tag": tag, "recommendations": []}


@app.get("/anime/top")
async def get_top_anime_all_time(
    limit: int = Query(10, ge=1, le=100)
):
    try:
        query = """
        MATCH (a:Anime)
        WHERE a.average_score IS NOT NULL
        
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        WITH a, collect(DISTINCT g.name) as genres
        
        RETURN a.id as id,
               a.title_english as title_english,
               a.title_romaji as title_romaji,
               a.cover_image_large as cover_image,
               a.average_score as score,
               a.popularity as popularity,
               a.episodes as episodes,
               a.status as status,
               genres
        ORDER BY a.average_score DESC
        LIMIT $limit
        """
        
        results = Neo4jDB.query(query, {"limit": limit})
        
        for i, r in enumerate(results):
            r['rank'] = i + 1
        
        return results
    except Exception as e:
        logger.error(f"Error getting top anime: {e}")
        return []

@app.get("/users/me/watched")
async def my_watched(current_user: User = Depends(require_auth)):
    return get_user_watched(current_user.id)


@app.get("/users/me/watched/stats")
async def my_watched_stats(current_user: User = Depends(require_auth)):
    return get_watched_stats(current_user.id)


@app.get("/users/me/stats/detailed")
async def my_detailed_stats(current_user: User = Depends(require_auth)):
    try:
        user_id = current_user.id
        logger.info(f"Fetching detailed stats for user {user_id}")
        
        basic_stats_query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
        RETURN count(a) as total_anime,
               avg(w.score) as avg_score,
               sum(COALESCE(a.episodes, 0)) as total_episodes,
               sum(COALESCE(a.duration, 24) * COALESCE(a.episodes, 1)) as total_minutes,
               max(w.score) as max_score,
               min(w.score) as min_score
        """
        basic_result = Neo4jDB.query(basic_stats_query, {"user_id": user_id})
        basic = basic_result[0] if basic_result else {}
        logger.info(f"Basic stats: {basic}")
        
        genres_query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)-[:HAS_GENRE]->(g:Genre)
        WITH g.name as genre, 
             count(DISTINCT a) as anime_count,
             avg(COALESCE(w.score, 7.0)) as avg_rating
        RETURN genre, anime_count, avg_rating
        ORDER BY anime_count DESC, avg_rating DESC
        LIMIT 5
        """
        top_genres = Neo4jDB.query(genres_query, {"user_id": user_id})
        logger.info(f"Top genres: {top_genres}")
        
        favorite_genre = top_genres[0] if top_genres else None
        if favorite_genre:
            favorite_genre = {
                "genre": favorite_genre.get("genre"),
                "watch_count": favorite_genre.get("anime_count"),
                "avg_rating": favorite_genre.get("avg_rating")
            }
        
        tags_query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)-[:HAS_TAG]->(t:Tag)
        WITH t.name as tag, 
             count(DISTINCT a) as anime_count,
             avg(COALESCE(w.score, 7.0)) as avg_rating
        RETURN tag, anime_count, avg_rating
        ORDER BY anime_count DESC, avg_rating DESC
        LIMIT 5
        """
        top_tags = Neo4jDB.query(tags_query, {"user_id": user_id})
        logger.info(f"Top tags: {top_tags}")
        
        favorite_tag = top_tags[0] if top_tags else None
        if favorite_tag:
            favorite_tag = {
                "tag": favorite_tag.get("tag"),
                "watch_count": favorite_tag.get("anime_count"),
                "avg_rating": favorite_tag.get("avg_rating")
            }
        
        top_rated_query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
        WHERE w.score IS NOT NULL AND w.score > 0
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        WITH a, w, collect(DISTINCT g.name) as genres
        RETURN a.id as anime_id,
               a.title_english as title_english,
               a.title_romaji as title_romaji,
               a.cover_image_large as cover_image,
               w.score as user_score,
               a.average_score as global_score,
               genres
        ORDER BY w.score DESC, a.popularity DESC
        LIMIT 5
        """
        top_rated_anime = Neo4jDB.query(top_rated_query, {"user_id": user_id})
        logger.info(f"Top rated anime: {len(top_rated_anime)} items")
        
        combinations_query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)-[:HAS_GENRE]->(g:Genre)
        MATCH (a)-[:HAS_TAG]->(t:Tag)
        WITH g.name as genre, t.name as tag, 
             count(DISTINCT a) as combo_count,
             avg(COALESCE(w.score, 7.0)) as avg_rating
        WHERE combo_count >= 2
        RETURN genre, tag, combo_count, avg_rating
        ORDER BY combo_count DESC, avg_rating DESC
        LIMIT 5
        """
        try:
            favorite_combos = Neo4jDB.query(combinations_query, {"user_id": user_id})
        except Exception as combo_err:
            logger.warning(f"Combinations query failed: {combo_err}")
            favorite_combos = []
        
        rating_dist_query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
        WHERE w.score IS NOT NULL AND w.score > 0
        WITH CASE 
            WHEN w.score >= 9 THEN '9-10'
            WHEN w.score >= 7 THEN '7-8'
            WHEN w.score >= 5 THEN '5-6'
            ELSE '1-4'
        END as rating_range, count(*) as count
        RETURN rating_range, count
        ORDER BY rating_range DESC
        """
        try:
            rating_distribution = Neo4jDB.query(rating_dist_query, {"user_id": user_id})
        except Exception as rating_err:
            logger.warning(f"Rating distribution query failed: {rating_err}")
            rating_distribution = []

        total_minutes = int(basic.get('total_minutes') or 0)
        hours = total_minutes // 60
        days = hours // 24
        
        response = {
            "total_anime_watched": int(basic.get('total_anime') or 0),
            "total_episodes": int(basic.get('total_episodes') or 0),
            "total_watch_time": {
                "minutes": total_minutes,
                "hours": hours,
                "days": round(days, 1) if days > 0 else 0,
                "formatted": f"{days}d {hours % 24}h" if days > 0 else f"{hours}h {total_minutes % 60}m"
            },
            "average_score": round(float(basic.get('avg_score') or 0), 2),
            "highest_score": basic.get('max_score'),
            "lowest_score": basic.get('min_score'),
            "favorite_genre": favorite_genre,
            "favorite_tag": favorite_tag,
            "top_5_genres": top_genres,
            "top_5_tags": top_tags,
            "top_rated_by_user": top_rated_anime,
            "favorite_combinations": favorite_combos,
            "rating_distribution": rating_distribution
        }
        
        logger.info(f"Returning stats: total_anime={response['total_anime_watched']}, avg_score={response['average_score']}")
        return response
        
    except Exception as e:
        logger.error(f"Error getting detailed stats: {e}", exc_info=True)
        return {
            "total_anime_watched": 0,
            "total_episodes": 0,
            "total_watch_time": {"minutes": 0, "hours": 0, "days": 0, "formatted": "0h 0m"},
            "average_score": 0,
            "highest_score": None,
            "lowest_score": None,
            "favorite_genre": None,
            "favorite_tag": None,
            "top_5_genres": [],
            "top_5_tags": [],
            "top_rated_by_user": [],
            "favorite_combinations": [],
            "rating_distribution": []
        }


@app.post("/users/me/watched/{anime_id}")
async def add_to_my_watched(
    anime_id: int,
    data: WatchedAnimeRequest = Body(default=WatchedAnimeRequest()),
    current_user: User = Depends(require_auth)
):
    anime = get_anime_by_id(anime_id)
    if not anime:
        raise HTTPException(status_code=404, detail="Anime not found")
    
    return add_to_watched(
        user_id=current_user.id,
        anime_id=anime_id,
        score=data.score,
        status=data.status,
        progress=data.progress,
        notes=data.notes
    )


@app.patch("/users/me/watched/{anime_id}/score")
async def update_my_watched_score(
    anime_id: int,
    score: float = Query(..., ge=1, le=10),
    current_user: User = Depends(require_auth)
):
    return update_watched_score(current_user.id, anime_id, score)


@app.patch("/users/me/watched/{anime_id}/progress")
async def update_my_watched_progress(
    anime_id: int,
    progress: int = Query(..., ge=0),
    current_user: User = Depends(require_auth)
):
    return update_watched_progress(current_user.id, anime_id, progress)


@app.delete("/users/me/watched/{anime_id}")
async def remove_from_my_watched(
    anime_id: int,
    current_user: User = Depends(require_auth)
):
    return remove_from_watched(current_user.id, anime_id)

@app.get("/users/me/watchlist")
async def my_watchlist(current_user: User = Depends(require_auth)):
    return get_user_watchlist(current_user.id)


@app.post("/users/me/watchlist/{anime_id}")
async def add_to_my_watchlist(
    anime_id: int,
    data: WatchlistRequest = Body(default=WatchlistRequest()),
    current_user: User = Depends(require_auth)
):
    anime = get_anime_by_id(anime_id)
    if not anime:
        raise HTTPException(status_code=404, detail="Anime not found")
    
    try:
        return add_to_watchlist(
            user_id=current_user.id,
            anime_id=anime_id,
            priority=data.priority,
            notes=data.notes
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.patch("/users/me/watchlist/{anime_id}/priority")
async def update_watchlist_item_priority(
    anime_id: int,
    priority: int = Query(..., ge=0, le=10),
    current_user: User = Depends(require_auth)
):
    return update_watchlist_priority(current_user.id, anime_id, priority)


@app.delete("/users/me/watchlist/{anime_id}")
async def remove_from_my_watchlist(
    anime_id: int,
    current_user: User = Depends(require_auth)
):
    return remove_from_watchlist(current_user.id, anime_id)


@app.post("/users/me/watchlist/{anime_id}/start-watching")
async def start_watching(
    anime_id: int,
    current_user: User = Depends(require_auth)
):
    return move_watchlist_to_watched(current_user.id, anime_id, status="WATCHING")

@app.get("/users/me/genres")
async def my_genres(current_user: User = Depends(require_auth)):
    return get_user_genre_preferences(current_user.id)


@app.post("/users/me/genres")
async def set_my_genres(
    data: GenrePreferencesRequest,
    current_user: User = Depends(require_auth)
):
    set_user_genre_preferences(current_user.id, data.genres)
    return {"message": "Preferences updated", "genres": data.genres}

@app.get("/anime")
async def list_anime(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    genre: Optional[str] = None,
    status: Optional[str] = None,
    season: Optional[str] = None,
    year: Optional[int] = None,
    sort_by: str = Query("popularity", regex="^(popularity|score|trending|title)$"),
    sort_order: str = Query("desc", regex="^(asc|desc)$")
):
    data = get_anime_list(page, limit, genre, status, season, year, sort_by, sort_order)
    return {"data": data, "page": page, "limit": limit}


@app.get("/anime/search")
async def anime_search(
    q: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=100)
):
    return search_anime(q, limit)


@app.get("/anime/{anime_id}")
async def get_anime(
    anime_id: int,
    current_user: User = Depends(get_current_user_optional)
):
    logger.info(f"Fetching anime details for ID: {anime_id}")
    
    try:
        anime = get_anime_by_id(anime_id)
        if not anime:
            raise HTTPException(status_code=404, detail="Anime not found")
        try:
            anime["relations"] = get_anime_relations(anime_id)
        except Exception as e:
            logger.warning(f"Failed to get relations for anime {anime_id}: {e}")
            anime["relations"] = []
        try:
            engine = RecommendationEngine(Neo4jDB.query)
            anime["similar"] = engine.get_similar_anime(anime_id, limit=10)
        except Exception as e:
            logger.warning(f"Failed to get similar anime for {anime_id}: {e}")
            anime["similar"] = []
        if current_user:
            try:
                anime["user_status"] = get_anime_user_status(current_user.id, anime_id)
            except Exception as e:
                logger.warning(f"Failed to get user status for anime {anime_id}: {e}")
                anime["user_status"] = None
        
        logger.info(f"Successfully fetched anime {anime_id}: {anime.get('title_english') or anime.get('title_romaji')}")
        return anime
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching anime {anime_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@app.get("/anime/{anime_id}/similar")
async def get_similar_anime_endpoint(
    anime_id: int,
    limit: int = Query(10, ge=1, le=30)
):
    try:
        engine = RecommendationEngine(Neo4jDB.query)
        return engine.get_similar_anime(anime_id, limit)
    except Exception as e:
        logger.error(f"Error getting similar anime for {anime_id}: {e}")
        return []


@app.get("/anime/{anime_id}/relations")
async def anime_relations(anime_id: int):
    return get_anime_relations(anime_id)

@app.get("/genres")
async def list_genres():
    return get_all_genres()

@app.get("/tags")
async def list_tags():
    return get_all_tags()

@app.post("/anime/search/advanced")
async def advanced_search(request: AdvancedSearchRequest):
    logger.info(f"Advanced search request: query='{request.query}', genres={request.genres}, tags={request.tags}")
    return search_anime_advanced(request.query, request.genres, request.tags, request.limit)


@app.get("/trending")
async def trending(limit: int = Query(20, ge=1, le=50)):
    return get_trending_anime(limit)


@app.get("/seasonal/{year}/{season}")
async def seasonal(
    year: int,
    season: str,
    limit: int = Query(50, ge=1, le=100)
):
    if season.upper() not in ["WINTER", "SPRING", "SUMMER", "FALL"]:
        raise HTTPException(status_code=400, detail="Invalid season")
    return get_seasonal_anime(year, season, limit)

@app.post("/anime/{anime_id}/quick-add/watched")
async def quick_add_watched(
    anime_id: int,
    score: Optional[float] = Query(None, ge=1, le=10),
    current_user: User = Depends(require_auth)
):
    anime = get_anime_by_id(anime_id)
    if not anime:
        raise HTTPException(status_code=404, detail="Anime not found")
    return add_to_watched(current_user.id, anime_id, score=score, status="COMPLETED")


@app.post("/anime/{anime_id}/quick-add/watchlist")
async def quick_add_watchlist(
    anime_id: int,
    current_user: User = Depends(require_auth)
):
    anime = get_anime_by_id(anime_id)
    if not anime:
        raise HTTPException(status_code=404, detail="Anime not found")
    try:
        return add_to_watchlist(current_user.id, anime_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/anime/{anime_id}/quick-remove")
async def quick_remove(
    anime_id: int,
    current_user: User = Depends(require_auth)
):
    remove_from_watched(current_user.id, anime_id)
    remove_from_watchlist(current_user.id, anime_id)
    return {"message": "Removed from all lists", "anime_id": anime_id}
