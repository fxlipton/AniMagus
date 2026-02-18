from sqlalchemy import create_engine, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from neo4j import GraphDatabase
from typing import List, Dict, Any, Optional
import os
import logging
import time

from secret import DATABASE_URL

logger = logging.getLogger(__name__)

def create_sql_engine():
    max_retries = 15
    
    for attempt in range(max_retries):
        try:
            logger.info(f"SQL Server connection attempt {attempt + 1}/{max_retries}...")
            master_url = DATABASE_URL.replace("/animagus?", "/master?")
            master_engine = create_engine(master_url, echo=False, pool_pre_ping=True,
                connect_args={"timeout": 60, "autocommit": True})
            
            with master_engine.connect() as conn:
                conn.execute(text("""
                    IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'animagus')
                    CREATE DATABASE animagus
                """))
            
            engine = create_engine(DATABASE_URL, echo=False, pool_pre_ping=True, pool_recycle=300,
                connect_args={"timeout": 30})
            
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            
            logger.info("SQL Server connected")
            return engine
            
        except Exception as e:
            logger.warning(f"SQL Server attempt {attempt + 1} failed: {e}")
            if attempt < max_retries - 1:
                time.sleep(min(10, (attempt + 1) * 2))
            else:
                raise


engine = create_sql_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://neo4j:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "animagus_secret_123")

class Neo4jDB: 
    _driver = None
    @classmethod
    def get_driver(cls):
        if cls._driver is None:
            max_retries = 15
            for attempt in range(max_retries):
                try:
                    logger.info(f"Neo4j connection attempt {attempt + 1}/{max_retries}...")
                    cls._driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
                    cls._driver.verify_connectivity()
                    logger.info("Neo4j connected")
                    break
                except Exception as e:
                    logger.warning(f"Neo4j attempt {attempt + 1} failed: {e}")
                    if attempt < max_retries - 1:
                        time.sleep(min(10, (attempt + 1) * 2))
                    else:
                        raise
        return cls._driver
    
    @classmethod
    def close(cls):
        if cls._driver:
            cls._driver.close()
            cls._driver = None
    
    @classmethod
    def query(cls, cypher: str, params: dict = None) -> List[Dict]:
        driver = cls.get_driver()
        with driver.session() as session:
            result = session.run(cypher, params or {})
            return [record.data() for record in result]
    
    @classmethod
    def write(cls, cypher: str, params: dict = None):
        driver = cls.get_driver()
        with driver.session() as session:
            session.execute_write(lambda tx: tx.run(cypher, params or {}))


def ensure_user_node(user_id: int, username: str):
    Neo4jDB.write("""
        MERGE (u:User {id: $id})
        SET u.username = $username,
            u.updated_at = datetime()
    """, {"id": user_id, "username": username})


def get_user_watched(user_id: int) -> List[Dict]:
    """Get user's complete watched list with ratings"""
    query = """
    MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
    RETURN a.id as anime_id,
           a.title_english as title_english,
           a.title_romaji as title_romaji,
           a.cover_image_large as cover_image,
           a.average_score as anime_score,
           a.episodes as total_episodes,
           a.status as anime_status,
           w.score as user_score,
           w.status as watch_status,
           w.progress as episodes_watched,
           w.started_at as started_at,
           w.completed_at as completed_at,
           w.notes as notes,
           w.rewatches as rewatches,
           w.updated_at as updated_at
    ORDER BY w.updated_at DESC
    """
    return Neo4jDB.query(query, {"user_id": user_id})

def add_to_watched(
    user_id: int, 
    anime_id: int, 
    score: float = None,
    status: str = "COMPLETED",
    progress: int = None,
    notes: str = None,
    started_at: str = None,
    completed_at: str = None
) -> Dict:

    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[r:WANTS_TO_WATCH]->(a:Anime {id: $anime_id})
        DELETE r
    """, {"user_id": user_id, "anime_id": anime_id})
    
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})
        MATCH (a:Anime {id: $anime_id})
        MERGE (u)-[w:WATCHED]->(a)
        SET w.score = $score,
            w.status = $status,
            w.progress = CASE 
                WHEN $progress IS NOT NULL THEN $progress
                WHEN $status = 'COMPLETED' AND a.episodes IS NOT NULL THEN a.episodes
                ELSE w.progress
            END,
            w.notes = COALESCE($notes, w.notes),
            w.started_at = CASE 
                WHEN $started_at IS NOT NULL THEN datetime($started_at)
                WHEN w.started_at IS NULL THEN datetime()
                ELSE w.started_at
            END,
            w.completed_at = CASE 
                WHEN $status = 'COMPLETED' AND w.completed_at IS NULL THEN datetime()
                WHEN $completed_at IS NOT NULL THEN datetime($completed_at)
                ELSE w.completed_at
            END,
            w.rewatches = CASE 
                WHEN $status = 'REWATCHING' THEN COALESCE(w.rewatches, 0) + 1
                ELSE COALESCE(w.rewatches, 0)
            END,
            w.updated_at = datetime()
    """, {
        "user_id": user_id,
        "anime_id": anime_id,
        "score": score,
        "status": status,
        "progress": progress,
        "notes": notes,
        "started_at": started_at,
        "completed_at": completed_at
    })
    
    return {"success": True, "anime_id": anime_id, "status": status}


def update_watched_score(user_id: int, anime_id: int, score: float) -> Dict:
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime {id: $anime_id})
        SET w.score = $score, w.updated_at = datetime()
    """, {"user_id": user_id, "anime_id": anime_id, "score": score})
    return {"success": True, "anime_id": anime_id, "score": score}


def update_watched_progress(user_id: int, anime_id: int, progress: int) -> Dict:
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime {id: $anime_id})
        SET w.progress = $progress, 
            w.updated_at = datetime(),
            w.status = CASE 
                WHEN $progress >= a.episodes AND a.episodes IS NOT NULL THEN 'COMPLETED'
                ELSE COALESCE(w.status, 'WATCHING')
            END,
            w.completed_at = CASE 
                WHEN $progress >= a.episodes AND a.episodes IS NOT NULL AND w.completed_at IS NULL 
                THEN datetime()
                ELSE w.completed_at
            END
    """, {"user_id": user_id, "anime_id": anime_id, "progress": progress})
    return {"success": True, "anime_id": anime_id, "progress": progress}


def remove_from_watched(user_id: int, anime_id: int) -> Dict:
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime {id: $anime_id})
        DELETE w
    """, {"user_id": user_id, "anime_id": anime_id})
    return {"success": True, "anime_id": anime_id}


def get_watched_stats(user_id: int) -> Dict:
    query = """
    MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
    RETURN count(a) as total_anime,
           sum(CASE WHEN w.status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
           sum(CASE WHEN w.status = 'WATCHING' THEN 1 ELSE 0 END) as watching,
           sum(CASE WHEN w.status = 'PAUSED' THEN 1 ELSE 0 END) as paused,
           sum(CASE WHEN w.status = 'DROPPED' THEN 1 ELSE 0 END) as dropped,
           avg(w.score) as mean_score,
           sum(COALESCE(w.progress, 0)) as total_episodes_watched,
           sum(COALESCE(w.rewatches, 0)) as total_rewatches
    """
    results = Neo4jDB.query(query, {"user_id": user_id})
    return results[0] if results else {}

def get_user_watchlist(user_id: int) -> List[Dict]:
    """Get user's plan-to-watch list"""
    query = """
    MATCH (u:User {id: $user_id})-[w:WANTS_TO_WATCH]->(a:Anime)
    RETURN a.id as anime_id,
           a.title_english as title_english,
           a.title_romaji as title_romaji,
           a.cover_image_large as cover_image,
           a.average_score as score,
           a.episodes as episodes,
           a.status as anime_status,
           a.format as format,
           w.priority as priority,
           w.notes as notes,
           w.added_at as added_at
    ORDER BY w.priority DESC, w.added_at DESC
    """
    return Neo4jDB.query(query, {"user_id": user_id})


def add_to_watchlist(
    user_id: int, 
    anime_id: int, 
    priority: int = 0,
    notes: str = None
) -> Dict:
    watched = Neo4jDB.query("""
        MATCH (u:User {id: $user_id})-[:WATCHED]->(a:Anime {id: $anime_id})
        RETURN count(*) as count
    """, {"user_id": user_id, "anime_id": anime_id})
    
    if watched and watched[0]['count'] > 0:
        raise ValueError("Anime is already in watched list")
    
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})
        MATCH (a:Anime {id: $anime_id})
        MERGE (u)-[w:WANTS_TO_WATCH]->(a)
        SET w.priority = $priority,
            w.notes = $notes,
            w.added_at = COALESCE(w.added_at, datetime()),
            w.updated_at = datetime()
    """, {
        "user_id": user_id, 
        "anime_id": anime_id, 
        "priority": priority,
        "notes": notes
    })
    
    return {"success": True, "anime_id": anime_id}


def update_watchlist_priority(user_id: int, anime_id: int, priority: int) -> Dict:
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[w:WANTS_TO_WATCH]->(a:Anime {id: $anime_id})
        SET w.priority = $priority, w.updated_at = datetime()
    """, {"user_id": user_id, "anime_id": anime_id, "priority": priority})
    return {"success": True, "anime_id": anime_id, "priority": priority}


def remove_from_watchlist(user_id: int, anime_id: int) -> Dict:
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[w:WANTS_TO_WATCH]->(a:Anime {id: $anime_id})
        DELETE w
    """, {"user_id": user_id, "anime_id": anime_id})
    return {"success": True, "anime_id": anime_id}


def move_watchlist_to_watched(
    user_id: int, 
    anime_id: int,
    score: float = None,
    status: str = "COMPLETED"
) -> Dict:
    return add_to_watched(user_id, anime_id, score=score, status=status)

def set_user_genre_preferences(user_id: int, genres: List[str], scores: List[int] = None):
    Neo4jDB.write("""
        MATCH (u:User {id: $user_id})-[r:LIKES_GENRE]->()
        DELETE r
    """, {"user_id": user_id})
    
    for i, genre in enumerate(genres):
        score = scores[i] if scores and i < len(scores) else 80
        Neo4jDB.write("""
            MATCH (u:User {id: $user_id})
            MATCH (g:Genre {name: $genre})
            MERGE (u)-[r:LIKES_GENRE]->(g)
            SET r.score = $score, 
                r.set_at = datetime(),
                r.source = 'manual'
        """, {"user_id": user_id, "genre": genre, "score": score})

def get_user_genre_preferences(user_id: int) -> List[Dict]:
    query = """
    MATCH (u:User {id: $user_id})-[r:LIKES_GENRE]->(g:Genre)
    RETURN g.name as name, g.description as description, r.score as score, r.source as source
    ORDER BY r.score DESC
    """
    return Neo4jDB.query(query, {"user_id": user_id})

def update_genre_preferences_from_history(user_id: int, blend_factor: float = 0.3):
    learned_query = """
    MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)-[:HAS_GENRE]->(g:Genre)
    WHERE w.score IS NOT NULL AND w.score >= 6
    WITH g.name as genre, 
         count(*) as watch_count,
         avg(w.score) as avg_rating
    WHERE watch_count >= 2
    RETURN genre, 
           watch_count,
           avg_rating,
           (watch_count * 10 + avg_rating * 5) as learned_score
    ORDER BY learned_score DESC
    LIMIT 10
    """
    learned = Neo4jDB.query(learned_query, {"user_id": user_id})
    
    if not learned:
        return 
    
    current = get_user_genre_preferences(user_id)
    current_dict = {p['name']: p['score'] for p in current}
    
    for item in learned:
        genre = item['genre']
        learned_score = min(100, item['learned_score'])
        
        if genre in current_dict:
            original = current_dict[genre]
            new_score = original * (1 - blend_factor) + learned_score * blend_factor
        else:
            new_score = learned_score * blend_factor
        
        if new_score >= 30:
            Neo4jDB.write("""
                MATCH (u:User {id: $user_id})
                MATCH (g:Genre {name: $genre})
                MERGE (u)-[r:LIKES_GENRE]->(g)
                SET r.score = $score,
                    r.updated_at = datetime(),
                    r.source = CASE 
                        WHEN r.source = 'manual' THEN 'blended'
                        ELSE 'learned'
                    END
            """, {"user_id": user_id, "genre": genre, "score": int(new_score)})


def get_user_genre_stats(user_id: int) -> Dict:
    query = """
    OPTIONAL MATCH (u:User {id: $user_id})-[r:LIKES_GENRE]->(pg:Genre)
    WITH u, collect({name: pg.name, score: r.score, source: r.source}) as preferred
    
    OPTIONAL MATCH (u)-[w:WATCHED]->(a:Anime)-[:HAS_GENRE]->(wg:Genre)
    WITH u, preferred,
         wg.name as watched_genre,
         count(*) as watch_count,
         avg(coalesce(w.score, 7)) as avg_rating
    
    WITH u, preferred, 
         collect({name: watched_genre, count: watch_count, avg_rating: avg_rating}) as watched_stats
    
    RETURN preferred, watched_stats
    """
    result = Neo4jDB.query(query, {"user_id": user_id})
    
    if not result:
        return {"preferred": [], "watched": [], "alignment": 0}
    
    data = result[0]
    preferred = data.get('preferred', [])
    watched = data.get('watched_stats', [])
    
    preferred_names = {p['name'] for p in preferred if p.get('name')}
    watched_names = {w['name'] for w in watched if w.get('name') and w.get('count', 0) >= 2}
    
    if preferred_names and watched_names:
        overlap = len(preferred_names & watched_names)
        alignment = (overlap / len(preferred_names)) * 100
    else:
        alignment = 0
    
    return {
        "preferred": preferred,
        "watched": watched,
        "alignment": round(alignment, 1)
    }

def get_anime_list(
    page: int = 1,
    limit: int = 20,
    genre: str = None,
    status: str = None,
    season: str = None,
    year: int = None,
    sort_by: str = "popularity",
    sort_order: str = "desc"
) -> List[Dict]:
    skip = (page - 1) * limit
    
    where_parts = []
    params = {"skip": skip, "limit": limit}
    
    if status:
        where_parts.append("a.status = $status")
        params["status"] = status
    if season:
        where_parts.append("a.season = $season")
        params["season"] = season
    if year:
        where_parts.append("a.season_year = $year")
        params["year"] = year
    
    where_clause = "WHERE " + " AND ".join(where_parts) if where_parts else ""
    
    sort_map = {
        "popularity": "a.popularity",
        "score": "a.average_score", 
        "trending": "a.trending",
        "title": "a.title_romaji"
    }
    sort_field = sort_map.get(sort_by, "a.popularity")
    order = "DESC" if sort_order == "desc" else "ASC"
    
    if genre:
        params["genre"] = genre
        query = f"""
            MATCH (a:Anime)-[:HAS_GENRE]->(g:Genre {{name: $genre}})
            {where_clause}
            RETURN DISTINCT a.id as id, a.title_english as title_english, 
                   a.title_romaji as title_romaji, a.cover_image_large as cover_image,
                   a.average_score as score, a.popularity as popularity, 
                   a.episodes as episodes, a.status as status,
                   a.season as season, a.season_year as season_year, a.format as format
            ORDER BY {sort_field} {order}
            SKIP $skip LIMIT $limit
        """
    else:
        query = f"""
            MATCH (a:Anime)
            {where_clause}
            RETURN a.id as id, a.title_english as title_english, 
                   a.title_romaji as title_romaji, a.cover_image_large as cover_image,
                   a.average_score as score, a.popularity as popularity,
                   a.episodes as episodes, a.status as status,
                   a.season as season, a.season_year as season_year, a.format as format
            ORDER BY {sort_field} {order}
            SKIP $skip LIMIT $limit
        """
    
    return Neo4jDB.query(query, params)


def get_anime_by_id(anime_id: int) -> Optional[Dict]:
    query = """
    MATCH (a:Anime {id: $id})
    OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
    OPTIONAL MATCH (a)-[ht:HAS_TAG]->(t:Tag)
    OPTIONAL MATCH (s:Studio)-[:PRODUCED]->(a)
    WITH a, 
         collect(DISTINCT g.name) as genres,
         collect(DISTINCT {name: t.name, category: t.category, rank: ht.rank}) as tags,
         collect(DISTINCT {id: s.id, name: s.name}) as studios
    RETURN a.id as id, a.title_english as title_english, a.title_romaji as title_romaji,
           a.title_native as title_native, a.description as description,
           a.format as format, a.status as status, a.episodes as episodes,
           a.duration as duration, a.season as season, a.season_year as season_year,
           a.start_date as start_date, a.end_date as end_date,
           a.average_score as average_score, a.popularity as popularity,
           a.favourites as favourites, a.is_adult as is_adult, a.source as source,
           a.cover_image_large as cover_image, a.cover_image_medium as cover_image_medium,
           a.banner_image as banner_image, genres, tags, studios
    """
    results = Neo4jDB.query(query, {"id": anime_id})
    return results[0] if results else None


def get_anime_relations(anime_id: int) -> List[Dict]:
    query = """
    MATCH (a:Anime {id: $id})-[r:RELATED_TO]->(b:Anime)
    RETURN b.id as id, b.title_english as title_english, b.title_romaji as title_romaji,
           b.cover_image_large as cover_image, b.format as format, r.type as relation_type
    ORDER BY CASE r.type
        WHEN 'PREQUEL' THEN 1 WHEN 'SEQUEL' THEN 2 
        WHEN 'PARENT' THEN 3 WHEN 'SIDE_STORY' THEN 4 ELSE 10 END
    """
    return Neo4jDB.query(query, {"id": anime_id})


def search_anime(query_str: str, limit: int = 20) -> List[Dict]:
    query = """
    MATCH (a:Anime)
    WHERE toLower(a.title_english) CONTAINS toLower($search)
       OR toLower(a.title_romaji) CONTAINS toLower($search)
       OR toLower(a.title_native) CONTAINS toLower($search)
    RETURN a.id as id, a.title_english as title_english, a.title_romaji as title_romaji,
           a.cover_image_large as cover_image, a.average_score as score, a.popularity as popularity
    ORDER BY a.popularity DESC
    LIMIT $limit
    """
    return Neo4jDB.query(query, {"search": query_str, "limit": limit})


def get_trending_anime(limit: int = 20) -> List[Dict]:
    query = """
    MATCH (a:Anime)
    WHERE a.trending > 0
    RETURN a.id as id, a.title_english as title_english, a.title_romaji as title_romaji,
           a.cover_image_large as cover_image, a.average_score as score,
           a.trending as trending, a.episodes as episodes, a.status as status
    ORDER BY a.trending DESC
    LIMIT $limit
    """
    return Neo4jDB.query(query, {"limit": limit})


def get_seasonal_anime(year: int, season: str, limit: int = 50) -> List[Dict]:
    query = """
    MATCH (a:Anime)
    WHERE a.season_year = $year AND a.season = $season
    RETURN a.id as id, a.title_english as title_english, a.title_romaji as title_romaji,
           a.cover_image_large as cover_image, a.average_score as score,
           a.popularity as popularity, a.episodes as episodes, 
           a.status as status, a.format as format
    ORDER BY a.popularity DESC
    LIMIT $limit
    """
    return Neo4jDB.query(query, {"year": year, "season": season.upper(), "limit": limit})


def get_all_genres() -> List[Dict]:
    query = """
    MATCH (g:Genre)
    OPTIONAL MATCH (a:Anime)-[:HAS_GENRE]->(g)
    RETURN g.name as name, g.description as description, count(a) as anime_count
    ORDER BY anime_count DESC
    """
    return Neo4jDB.query(query)


def get_all_tags() -> List[Dict]:
    query = """
    MATCH (t:Tag)
    OPTIONAL MATCH (a:Anime)-[:HAS_TAG]->(t)
    RETURN t.name as name, t.category as category, count(a) as anime_count
    ORDER BY anime_count DESC
    LIMIT 100
    """
    return Neo4jDB.query(query)


def fuzzy_match(search_term: str) -> str:
    return search_term.lower()


def search_anime_advanced(
    query_str: str = None, 
    genres: List[str] = None, 
    tags: List[str] = None,
    limit: int = 50
) -> List[Dict]:
    params = {"limit": limit}
    
    has_text = bool(query_str and str(query_str).strip())
    has_genres = bool(genres and len(genres) > 0)
    has_tags = bool(tags and len(tags) > 0)
    
    logger.info(f"search_anime_advanced called: query='{query_str}' (has_text={has_text}), genres={genres}, tags={tags}")
    
    if has_text:
        search_lower = str(query_str).lower().strip()
        params["search"] = search_lower
        logger.info(f"Text search mode: searching for '{search_lower}'")
        
        if has_genres or has_tags:
            params["genres"] = genres if has_genres else []
            params["tags"] = tags if has_tags else []
            params["genre_count"] = len(genres) if has_genres else 0
            params["tag_count"] = len(tags) if has_tags else 0
            
            query = """
            MATCH (a:Anime)
            WHERE (a.title_english IS NOT NULL AND toLower(a.title_english) CONTAINS $search)
               OR (a.title_romaji IS NOT NULL AND toLower(a.title_romaji) CONTAINS $search)
               OR (a.title_native IS NOT NULL AND toLower(a.title_native) CONTAINS $search)
            
            OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
            WITH a, collect(DISTINCT g.name) as anime_genres
            
            OPTIONAL MATCH (a)-[:HAS_TAG]->(t:Tag)
            WITH a, anime_genres, collect(DISTINCT t.name) as anime_tags
            
            WITH a, anime_genres, anime_tags,
                 CASE WHEN size($genres) > 0 
                      THEN size([x IN $genres WHERE x IN anime_genres])
                      ELSE 0 
                 END as genre_matches,
                 CASE WHEN size($tags) > 0 
                      THEN size([x IN $tags WHERE x IN anime_tags])
                      ELSE 0 
                 END as tag_matches
            
            WITH a, anime_genres, anime_tags, genre_matches, tag_matches,
                 (genre_matches + tag_matches) as total_matches,
                 CASE WHEN ($genre_count + $tag_count) > 0
                      THEN toFloat(genre_matches + tag_matches) / toFloat($genre_count + $tag_count) * 100
                      ELSE 0
                 END as match_percentage
            
            WHERE ($genre_count + $tag_count) = 0 OR total_matches > 0
            
            RETURN a.id as id, 
                   a.title_english as title_english, 
                   a.title_romaji as title_romaji, 
                   a.title_native as title_native,
                   a.cover_image_large as cover_image, 
                   a.banner_image as banner_image,
                   a.average_score as score, 
                   a.popularity as popularity,
                   a.episodes as episodes, 
                   a.status as status,
                   a.season as season, 
                   a.season_year as season_year,
                   a.description as description, 
                   a.format as format,
                   anime_genres as genres, 
                   anime_tags as tags,
                   toInteger(match_percentage) as match_score
            
            ORDER BY match_percentage DESC, a.popularity DESC
            LIMIT $limit
            """
        else:
            query = """
            MATCH (a:Anime)
            WHERE (a.title_english IS NOT NULL AND toLower(a.title_english) CONTAINS $search)
               OR (a.title_romaji IS NOT NULL AND toLower(a.title_romaji) CONTAINS $search)
               OR (a.title_native IS NOT NULL AND toLower(a.title_native) CONTAINS $search)
            
            OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
            WITH a, collect(DISTINCT g.name) as genres
            
            OPTIONAL MATCH (a)-[:HAS_TAG]->(t:Tag)
            
            RETURN a.id as id, 
                   a.title_english as title_english, 
                   a.title_romaji as title_romaji, 
                   a.title_native as title_native,
                   a.cover_image_large as cover_image, 
                   a.banner_image as banner_image,
                   a.average_score as score, 
                   a.popularity as popularity,
                   a.episodes as episodes, 
                   a.status as status,
                   a.season as season, 
                   a.season_year as season_year,
                   a.description as description, 
                   a.format as format,
                   genres, 
                   collect(DISTINCT t.name) as tags,
                   0 as match_score
            
            ORDER BY a.popularity DESC
            LIMIT $limit
            """
    
    elif has_genres or has_tags:
        params["genres"] = genres if has_genres else []
        params["tags"] = tags if has_tags else []
        params["genre_count"] = len(genres) if has_genres else 0
        params["tag_count"] = len(tags) if has_tags else 0
        
        query = """
        MATCH (a:Anime)
        
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        WITH a, collect(DISTINCT g.name) as anime_genres
        
        OPTIONAL MATCH (a)-[:HAS_TAG]->(t:Tag)
        WITH a, anime_genres, collect(DISTINCT t.name) as anime_tags
        
        WITH a, anime_genres, anime_tags,
             CASE WHEN size($genres) > 0 
                  THEN size([x IN $genres WHERE x IN anime_genres])
                  ELSE 0 
             END as genre_matches,
             CASE WHEN size($tags) > 0 
                  THEN size([x IN $tags WHERE x IN anime_tags])
                  ELSE 0 
             END as tag_matches
        
        WITH a, anime_genres, anime_tags, genre_matches, tag_matches,
             (genre_matches + tag_matches) as total_matches,
             CASE WHEN ($genre_count + $tag_count) > 0
                  THEN toFloat(genre_matches + tag_matches) / toFloat($genre_count + $tag_count) * 100
                  ELSE 0
             END as match_percentage
        
        WHERE total_matches > 0
        
        RETURN a.id as id, 
               a.title_english as title_english, 
               a.title_romaji as title_romaji, 
               a.title_native as title_native,
               a.cover_image_large as cover_image, 
               a.banner_image as banner_image,
               a.average_score as score, 
               a.popularity as popularity,
               a.episodes as episodes, 
               a.status as status,
               a.season as season, 
               a.season_year as season_year,
               a.description as description, 
               a.format as format,
               anime_genres as genres, 
               anime_tags as tags,
               toInteger(match_percentage) as match_score
        
        ORDER BY match_percentage DESC, a.popularity DESC
        LIMIT $limit
        """
    
    else:
        query = """
        MATCH (a:Anime)
        
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        WITH a, collect(DISTINCT g.name) as genres
        
        OPTIONAL MATCH (a)-[:HAS_TAG]->(t:Tag)
        
        RETURN a.id as id, 
               a.title_english as title_english, 
               a.title_romaji as title_romaji, 
               a.title_native as title_native,
               a.cover_image_large as cover_image, 
               a.banner_image as banner_image,
               a.average_score as score, 
               a.popularity as popularity,
               a.episodes as episodes, 
               a.status as status,
               a.season as season, 
               a.season_year as season_year,
               a.description as description, 
               a.format as format,
               genres, 
               collect(DISTINCT t.name) as tags,
               0 as match_score
        
        ORDER BY a.popularity DESC
        LIMIT $limit
        """
    
    results = Neo4jDB.query(query, params)
    logger.info(f"Search: text='{query_str}', genres={genres}, tags={tags} -> {len(results)} results")
    return results


def get_anime_user_status(user_id: int, anime_id: int) -> Optional[Dict]:
    query = """
    MATCH (u:User {id: $user_id})
    MATCH (a:Anime {id: $anime_id})
    OPTIONAL MATCH (u)-[w:WATCHED]->(a)
    OPTIONAL MATCH (u)-[wl:WANTS_TO_WATCH]->(a)
    RETURN CASE 
        WHEN w IS NOT NULL THEN 'watched'
        WHEN wl IS NOT NULL THEN 'watchlist'
        ELSE 'none'
    END as status,
    w.score as user_score,
    w.status as watch_status,
    w.progress as progress,
    wl.priority as priority
    """
    results = Neo4jDB.query(query, {"user_id": user_id, "anime_id": anime_id})
    return results[0] if results else None
