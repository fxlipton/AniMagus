import os
import time
import logging
import schedule
from datetime import datetime
from typing import Dict, Optional
import requests
from neo4j import GraphDatabase

from secret import NEO4J_PASSWORD,NEO4J_URI,NEO4J_USER,SCRAPE_INTERVAL_HOURS,INITIAL_SCRAPE_ON_START

os.makedirs('/app/logs', exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('/app/logs/scraper.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

MAX_ANIME = int(os.getenv("MAX_ANIME", "5000"))
REQUESTS_PER_MINUTE = 30
PAGE_SIZE = 50

ANILIST_URL = "https://graphql.anilist.co"

class Neo4jConnection:
    def __init__(self):
        self.driver = None
        self._connect()
    
    def _connect(self):
        try:
            self.driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
            self.driver.verify_connectivity()
            logger.info("Connected to Neo4j")
        except Exception as e:
            logger.error(f"Neo4j connection failed: {e}")
            raise
    
    def close(self):
        if self.driver:
            self.driver.close()
    
    def query(self, cypher: str, params: dict = None):
        with self.driver.session() as session:
            result = session.run(cypher, params or {})
            return [record.data() for record in result]
    
    def write(self, cypher: str, params: dict = None):
        with self.driver.session() as session:
            session.execute_write(lambda tx: tx.run(cypher, params or {}))


class AniListClient:
    def __init__(self):
        self.session = requests.Session()
        self.request_times = []
    
    def _rate_limit(self):
        now = time.time()
        self.request_times = [t for t in self.request_times if now - t < 60]
        
        if len(self.request_times) >= REQUESTS_PER_MINUTE:
            sleep_time = 60 - (now - self.request_times[0]) + 1
            logger.info(f"Rate limit: sleeping {sleep_time:.1f}s")
            time.sleep(sleep_time)
            self.request_times = []
        
        self.request_times.append(time.time())
    
    def query(self, query: str, variables: Dict = None) -> Dict:
        self._rate_limit()
        try:
            response = self.session.post(
                ANILIST_URL,
                json={"query": query, "variables": variables or {}},
                headers={"Content-Type": "application/json"},
                timeout=30
            )
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"API request failed: {e}")
            raise
    
    def get_anime_page(self, page: int = 1) -> Dict:
        query = """
        query ($page: Int, $perPage: Int) {
            Page(page: $page, perPage: $perPage) {
                pageInfo {
                    hasNextPage
                }
                media(type: ANIME, sort: POPULARITY_DESC) {
                    id
                    title { romaji english native }
                    description(asHtml: false)
                    format
                    status
                    episodes
                    duration
                    season
                    seasonYear
                    startDate { year month day }
                    endDate { year month day }
                    averageScore
                    meanScore
                    popularity
                    trending
                    favourites
                    isAdult
                    countryOfOrigin
                    source
                    coverImage { large medium }
                    bannerImage
                    genres
                    tags {
                        id
                        name
                        description
                        category
                        rank
                        isGeneralSpoiler
                        isMediaSpoiler
                    }
                    studios(isMain: true) {
                        nodes { id name isAnimationStudio }
                    }
                    relations {
                        edges {
                            relationType
                            node { id title { romaji english } format }
                        }
                    }
                }
            }
        }
        """
        return self.query(query, {"page": page, "perPage": PAGE_SIZE})


class AnimeScraper:
    def __init__(self):
        self.db = Neo4jConnection()
        self.client = AniListClient()
        self.stats = {"anime": 0, "genres": 0, "tags": 0, "studios": 0, "relations": 0, "errors": 0}
    
    def init_schema(self):
        logger.info("Initializing schema...")
        
        constraints = [
            "CREATE CONSTRAINT anime_id IF NOT EXISTS FOR (a:Anime) REQUIRE a.id IS UNIQUE",
            "CREATE CONSTRAINT genre_name IF NOT EXISTS FOR (g:Genre) REQUIRE g.name IS UNIQUE",
            "CREATE CONSTRAINT tag_id IF NOT EXISTS FOR (t:Tag) REQUIRE t.id IS UNIQUE",
            "CREATE CONSTRAINT studio_id IF NOT EXISTS FOR (s:Studio) REQUIRE s.id IS UNIQUE",
            "CREATE CONSTRAINT user_id IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE",
        ]
        
        indexes = [
            "CREATE INDEX anime_title IF NOT EXISTS FOR (a:Anime) ON (a.title_romaji)",
            "CREATE INDEX anime_score IF NOT EXISTS FOR (a:Anime) ON (a.average_score)",
            "CREATE INDEX anime_popularity IF NOT EXISTS FOR (a:Anime) ON (a.popularity)",
            "CREATE INDEX anime_season IF NOT EXISTS FOR (a:Anime) ON (a.season_year, a.season)",
            "CREATE INDEX anime_status IF NOT EXISTS FOR (a:Anime) ON (a.status)",
            "CREATE INDEX tag_category IF NOT EXISTS FOR (t:Tag) ON (t.category)",
        ]
        
        for c in constraints:
            try: self.db.write(c)
            except: pass
        for i in indexes:
            try: self.db.write(i)
            except: pass

        genres = [
            ("Action", "Exciting combat sequences and intense physical activity"),
            ("Adventure", "Characters embarking on journeys and exploring new worlds"),
            ("Comedy", "Humor and funny situations intended to make you laugh"),
            ("Drama", "Emotional and serious themes with realistic characters"),
            ("Ecchi", "Mild sexual content and fanservice"),
            ("Fantasy", "Magical elements and imaginary worlds"),
            ("Horror", "Frightening content intended to scare or disturb"),
            ("Mahou Shoujo", "Magical girls with special transformation powers"),
            ("Mecha", "Giant robots and mechanical suits"),
            ("Music", "Focus on musicians, singers, or idol culture"),
            ("Mystery", "Solving crimes, puzzles, or uncovering secrets"),
            ("Psychological", "Complex mental states and mind games"),
            ("Romance", "Love relationships between characters"),
            ("Sci-Fi", "Futuristic technology and scientific concepts"),
            ("Slice of Life", "Everyday experiences in realistic settings"),
            ("Sports", "Athletic competitions and team dynamics"),
            ("Supernatural", "Phenomena beyond scientific explanation"),
            ("Thriller", "Suspense and tension-driven narratives"),
        ]
        
        for name, desc in genres:
            self.db.write("MERGE (g:Genre {name: $name}) SET g.description = $desc", 
                         {"name": name, "desc": desc})
        
        logger.info("Schema ready")
    
    def _parse_date(self, d: Dict) -> Optional[str]:
        if not d or not d.get('year'): return None
        return f"{d['year']}-{d.get('month',1):02d}-{d.get('day',1):02d}"
    
    def process_anime(self, anime: Dict):
        try:
            aid = anime['id']
            title = anime.get('title', {})
            cover = anime.get('coverImage', {})

            self.db.write("""
                MERGE (a:Anime {id: $id})
                SET a.title_romaji = $tr, a.title_english = $te, a.title_native = $tn,
                    a.description = $desc, a.format = $fmt, a.status = $status,
                    a.episodes = $eps, a.duration = $dur, a.season = $season,
                    a.season_year = $year, a.start_date = $sd, a.end_date = $ed,
                    a.average_score = $score, a.mean_score = $mean, a.popularity = $pop,
                    a.trending = $trend, a.favourites = $fav, a.is_adult = $adult,
                    a.country_of_origin = $country, a.source = $source,
                    a.cover_image_large = $cl, a.cover_image_medium = $cm,
                    a.banner_image = $banner, a.updated_at = datetime()
            """, {
                "id": aid, "tr": title.get('romaji'), "te": title.get('english'),
                "tn": title.get('native'), "desc": anime.get('description'),
                "fmt": anime.get('format'), "status": anime.get('status'),
                "eps": anime.get('episodes'), "dur": anime.get('duration'),
                "season": anime.get('season'), "year": anime.get('seasonYear'),
                "sd": self._parse_date(anime.get('startDate')),
                "ed": self._parse_date(anime.get('endDate')),
                "score": anime.get('averageScore'), "mean": anime.get('meanScore'),
                "pop": anime.get('popularity'), "trend": anime.get('trending'),
                "fav": anime.get('favourites'), "adult": anime.get('isAdult', False),
                "country": anime.get('countryOfOrigin'), "source": anime.get('source'),
                "cl": cover.get('large'), "cm": cover.get('medium'),
                "banner": anime.get('bannerImage')
            })
            self.stats["anime"] += 1
            
            for g in anime.get('genres', []):
                self.db.write("""
                    MATCH (a:Anime {id: $aid}) MERGE (g:Genre {name: $g})
                    MERGE (a)-[:HAS_GENRE]->(g)
                """, {"aid": aid, "g": g})
                self.stats["genres"] += 1

            for t in anime.get('tags', []):
                if t.get('isMediaSpoiler') or t.get('isGeneralSpoiler'): continue
                self.db.write("""
                    MERGE (t:Tag {id: $tid})
                    SET t.name = $name, t.description = $desc, t.category = $cat
                    WITH t MATCH (a:Anime {id: $aid})
                    MERGE (a)-[r:HAS_TAG]->(t) SET r.rank = $rank
                """, {"tid": t['id'], "name": t.get('name'), "desc": t.get('description'),
                      "cat": t.get('category'), "aid": aid, "rank": t.get('rank', 0)})
                self.stats["tags"] += 1
            
            studios = anime.get('studios', {}).get('nodes', [])
            if studios:
                s = studios[0]
                self.db.write("""
                    MERGE (s:Studio {id: $sid}) SET s.name = $name
                    WITH s MATCH (a:Anime {id: $aid})
                    MERGE (s)-[:PRODUCED]->(a)
                """, {"sid": s['id'], "name": s.get('name'), "aid": aid})
                self.stats["studios"] += 1

            for e in (anime.get('relations', {}).get('edges') or []):
                rt = e.get('relationType')
                if rt not in ['SEQUEL', 'PREQUEL', 'PARENT', 'SIDE_STORY']: continue
                rel = e.get('node')
                if not rel or rel.get('format') not in ['TV', 'MOVIE', 'OVA', 'ONA']: continue
                
                self.db.write("""
                    MATCH (a1:Anime {id: $from})
                    MERGE (a2:Anime {id: $to})
                    ON CREATE SET a2.title_romaji = $tr, a2.title_english = $te, a2.format = $fmt
                    MERGE (a1)-[r:RELATED_TO]->(a2) SET r.type = $rt
                """, {"from": aid, "to": rel['id'], 
                      "tr": rel.get('title', {}).get('romaji'),
                      "te": rel.get('title', {}).get('english'),
                      "fmt": rel.get('format'), "rt": rt})
                self.stats["relations"] += 1
                
        except Exception as e:
            logger.error(f"Error processing anime {anime.get('id')}: {e}")
            self.stats["errors"] += 1
    
    def scrape(self):
        logger.info("=" * 50)
        logger.info("STARTING SCRAPE (ToS-Compliant)")
        logger.info(f"Max: {MAX_ANIME} anime, {REQUESTS_PER_MINUTE} req/min")
        logger.info("=" * 50)
        
        start = datetime.now()
        self.stats = {"anime": 0, "genres": 0, "tags": 0, "studios": 0, "relations": 0, "errors": 0}
        self.init_schema()
        
        page = 1
        max_pages = MAX_ANIME // PAGE_SIZE
        
        while page <= max_pages:
            try:
                logger.info(f"Page {page}/{max_pages}...")
                resp = self.client.get_anime_page(page)
                data = resp.get('data', {}).get('Page', {})
                anime_list = data.get('media', [])
                
                if not anime_list:
                    break
                
                for a in anime_list:
                    if a: self.process_anime(a)
                
                if not data.get('pageInfo', {}).get('hasNextPage'):
                    break
                
                logger.info(f"Page {page} done - {self.stats['anime']} anime")
                page += 1
                time.sleep(0.5)
                
            except Exception as e:
                logger.error(f"Page {page} error: {e}")
                self.stats["errors"] += 1
                page += 1
                time.sleep(5)
        
        dur = (datetime.now() - start).total_seconds()
        logger.info("=" * 50)
        logger.info(f"DONE in {dur:.0f}s | Anime: {self.stats['anime']} | Errors: {self.stats['errors']}")
        logger.info("=" * 50)
    
    def close(self):
        self.db.close()


def run_scraper():
    s = AnimeScraper()
    try: s.scrape()
    finally: s.close()


def main():
    logger.info("AniList Scraper (ToS-Compliant)")
    logger.info(f"Max: {MAX_ANIME} | Rate: {REQUESTS_PER_MINUTE}/min | Interval: {SCRAPE_INTERVAL_HOURS}h")
    
    for i in range(30):
        try:
            db = Neo4jConnection()
            db.query("RETURN 1")
            db.close()
            logger.info("Neo4j ready")
            break
        except:
            logger.warning(f"Waiting for Neo4j ({i+1}/30)...")
            time.sleep(5)
    else:
        logger.error("Neo4j connection failed")
        return
    
    if INITIAL_SCRAPE_ON_START:
        run_scraper()
    
    schedule.every(SCRAPE_INTERVAL_HOURS).hours.do(run_scraper)
    logger.info(f"Next scrape in {SCRAPE_INTERVAL_HOURS}h")
    
    while True:
        schedule.run_pending()
        time.sleep(60)


if __name__ == "__main__":
    main()
