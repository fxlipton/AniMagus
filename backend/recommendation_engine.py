from typing import List, Dict, Optional, Set
from dataclasses import dataclass, field
from collections import defaultdict
import logging
import math
import re

logger = logging.getLogger(__name__)

@dataclass
class UserProfile:
    user_id: int
    watched_anime: List[Dict]
    genre_preferences: Dict[str, float]
    tag_preferences: Dict[str, float]
    avg_rating: float
    rating_count: int

class TextProcessor:
    
    K1 = 1.5
    B = 0.75
    
    STOPWORDS = {'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 
                 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
                 'would', 'could', 'should', 'may', 'might', 'must', 'shall',
                 'can', 'need', 'to', 'of', 'in', 'for', 'on', 'with', 'at',
                 'by', 'from', 'as', 'into', 'through', 'during', 'before',
                 'after', 'above', 'below', 'between', 'under', 'and', 'but',
                 'or', 'nor', 'so', 'yet', 'both', 'either', 'neither', 'not',
                 'only', 'own', 'same', 'than', 'too', 'very', 'just', 'also',
                 'now', 'here', 'there', 'when', 'where', 'why', 'how', 'all',
                 'each', 'every', 'few', 'more', 'most', 'other', 'some', 'such',
                 'no', 'any', 'this', 'that', 'these', 'those', 'his', 'her',
                 'its', 'their', 'what', 'which', 'who', 'he', 'she', 'it',
                 'they', 'him', 'them', 'i', 'me', 'my', 'we', 'us', 'our', 'you'}
    
    @classmethod
    def tokenize(cls, text: str) -> List[str]:
        if not text:
            return []
        text = re.sub(r'<[^>]+>', '', text)
        text = text.lower()
        tokens = re.findall(r'\b[a-z]{2,}\b', text)
        return [t for t in tokens if t not in cls.STOPWORDS]
    
    @staticmethod
    def compute_tf(tokens: List[str]) -> Dict[str, float]:
        tf = defaultdict(int)
        for token in tokens:
            tf[token] += 1
        total = len(tokens) if tokens else 1
        return {k: v / total for k, v in tf.items()}
    
    @staticmethod
    def compute_idf(documents: List[List[str]]) -> Dict[str, float]:
        N = len(documents)
        df = defaultdict(int)
        for doc in documents:
            for term in set(doc):
                df[term] += 1
        return {term: math.log((N + 1) / (freq + 1)) + 1 for term, freq in df.items()}
    
    @classmethod
    def compute_bm25_score(cls, query_tokens: List[str], doc_tokens: List[str], 
                          idf: Dict[str, float], avg_dl: float) -> float:
        score = 0.0
        doc_len = len(doc_tokens)
        tf = cls.compute_tf(doc_tokens)
        
        for term in query_tokens:
            if term in tf:
                term_idf = idf.get(term, 0)
                term_tf = tf[term] * doc_len
                numerator = term_tf * (cls.K1 + 1)
                denominator = term_tf + cls.K1 * (1 - cls.B + cls.B * doc_len / max(avg_dl, 1))
                score += term_idf * (numerator / denominator)
        
        return score

class VectorUtils:
    @staticmethod
    def cosine_similarity(vec1: Dict[str, float], vec2: Dict[str, float]) -> float:
        if not vec1 or not vec2:
            return 0.0
        common_keys = set(vec1.keys()) & set(vec2.keys())
        if not common_keys:
            return 0.0
        dot_product = sum(vec1[k] * vec2[k] for k in common_keys)
        norm1 = math.sqrt(sum(v ** 2 for v in vec1.values()))
        norm2 = math.sqrt(sum(v ** 2 for v in vec2.values()))
        if norm1 == 0 or norm2 == 0:
            return 0.0
        return dot_product / (norm1 * norm2)
    
    @staticmethod
    def jaccard_similarity(set1: Set, set2: Set) -> float:
        if not set1 or not set2:
            return 0.0
        intersection = len(set1 & set2)
        union = len(set1 | set2)
        return intersection / union if union > 0 else 0.0

class ContentBasedFilter:
    
    def __init__(self, neo4j_query_func):
        self.query = neo4j_query_func
        self.vector_utils = VectorUtils()
    
    def _build_cold_start_profile(self, user_id: int) -> Optional[UserProfile]:
        query = """
        MATCH (u:User {id: $user_id})-[:LIKES_GENRE]->(g:Genre)
        RETURN collect(DISTINCT g.name) as preferred_genres
        """
        results = self.query(query, {"user_id": user_id})
        
        if not results or not results[0]['preferred_genres']:
            return None
            
        genres = results[0]['preferred_genres']
        genre_prefs = {g: 1.0 for g in genres}
        
        return UserProfile(
            user_id=user_id,
            watched_anime=[],
            genre_preferences=genre_prefs,
            tag_preferences={},
            avg_rating=0.0,
            rating_count=0
        )

    def build_user_profile(self, user_id: int) -> Optional[UserProfile]:
        query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        OPTIONAL MATCH (a)-[ht:HAS_TAG]->(t:Tag)
        WITH u, a, w, 
             collect(DISTINCT g.name) as genres,
             collect(DISTINCT {name: t.name, rank: coalesce(ht.rank, 50)}) as tags
        RETURN a.id as anime_id,
               coalesce(w.score, 7.0) as score,
               genres, tags
        """
        results = self.query(query, {"user_id": user_id})
        
        if not results:
            logger.info(f"User {user_id} has no history. Attempting cold-start profile.")
            return self._build_cold_start_profile(user_id)
        
        genre_prefs = defaultdict(float)
        tag_prefs = defaultdict(float)
        total_score = 0
        
        for r in results:
            weight = r['score'] / 10.0
            for genre in r['genres']:
                if genre:
                    genre_prefs[genre] += weight
            for tag in r['tags']:
                if tag and tag.get('name'):
                    tag_weight = weight * (100 - tag.get('rank', 50)) / 100
                    tag_prefs[tag['name']] += tag_weight
            total_score += r['score']
        
        max_genre = max(genre_prefs.values()) if genre_prefs else 1
        max_tag = max(tag_prefs.values()) if tag_prefs else 1
        
        return UserProfile(
            user_id=user_id,
            watched_anime=results,
            genre_preferences={k: v / max_genre for k, v in genre_prefs.items()},
            tag_preferences={k: v / max_tag for k, v in tag_prefs.items()},
            avg_rating=total_score / len(results) if results else 0,
            rating_count=len(results)
        )
    
    def get_recommendations(self, user_id: int, limit: int = 20) -> List[Dict]:
        profile = self.build_user_profile(user_id)
        if not profile:
            return []
        
        candidate_query = """
        MATCH (u:User {id: $user_id})
        MATCH (a:Anime)
        WHERE NOT EXISTS((u)-[:WATCHED]->(a))
          AND NOT EXISTS((u)-[:WANTS_TO_WATCH]->(a))
          AND a.average_score IS NOT NULL
          AND (a.is_adult IS NULL OR a.is_adult = false)
        
        OPTIONAL MATCH (a)-[:HAS_GENRE]->(g:Genre)
        OPTIONAL MATCH (a)-[ht:HAS_TAG]->(t:Tag)
        
        WITH a, 
             collect(DISTINCT g.name) as genres,
             collect(DISTINCT {name: t.name, rank: coalesce(ht.rank, 50)}) as tags
        
        RETURN a.id as anime_id,
               a.title_english as title_english,
               a.title_romaji as title_romaji,
               a.cover_image_large as cover_image,
               a.average_score as score,
               a.popularity as popularity,
               genres, tags
        ORDER BY a.popularity DESC
        LIMIT 500
        """
        
        candidates = self.query(candidate_query, {"user_id": user_id})
        if not candidates:
            return []
        
        scored = []
        for candidate in candidates:
            candidate_genres = set(g for g in candidate['genres'] if g)
            user_genres = set(profile.genre_preferences.keys())
            
            genre_jaccard = self.vector_utils.jaccard_similarity(candidate_genres, user_genres)
            genre_weighted = sum(profile.genre_preferences.get(g, 0) for g in candidate_genres) / max(len(candidate_genres), 1)
            
            candidate_tags = {t['name']: (100 - t.get('rank', 50)) / 100 
                           for t in candidate['tags'] if t and t.get('name')}
            tag_score = self.vector_utils.cosine_similarity(candidate_tags, profile.tag_preferences)
            
            anime_score = candidate['score'] or 0
            quality_bonus = (anime_score - 50) / 50 if anime_score > 50 else 0
            
            pop = candidate['popularity'] or 1
            popularity_factor = math.log10(pop + 1) / 6
            
            final_score = (
                (genre_jaccard * 0.2 + genre_weighted * 0.2) * 100 +
                tag_score * 30 +
                quality_bonus * 20 +
                popularity_factor * 10
            )
            
            scored.append({
                'anime_id': candidate['anime_id'],
                'title_english': candidate['title_english'],
                'title_romaji': candidate['title_romaji'],
                'cover_image': candidate['cover_image'],
                'score': candidate['score'],
                'recommendation_score': final_score,
                'recommendation_type': 'content',
                'reason': 'Based on your genre and tag preferences'
            })
        
        scored.sort(key=lambda x: x['recommendation_score'], reverse=True)
        return scored[:limit]

class CollaborativeFilter:
    
    def __init__(self, neo4j_query_func):
        self.query = neo4j_query_func
    
    def find_similar_users(self, user_id: int, k: int = 20) -> List[Dict]:
        query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
        WHERE w.score IS NOT NULL
        WITH u, collect({anime_id: a.id, score: w.score}) as user_ratings, avg(w.score) as user_avg
        
        UNWIND user_ratings as ur
        MATCH (other:User)-[ow:WATCHED]->(shared:Anime {id: ur.anime_id})
        WHERE other.id <> $user_id AND ow.score IS NOT NULL
        
        WITH u, other, user_ratings, user_avg,
             collect({anime_id: shared.id, user_score: ur.score, other_score: ow.score}) as shared_ratings
        WHERE size(shared_ratings) >= 3
        
        MATCH (other)-[ow2:WATCHED]->(a2:Anime)
        WHERE ow2.score IS NOT NULL
        WITH u, other, user_ratings, user_avg, shared_ratings, avg(ow2.score) as other_avg
        
        WITH other, user_avg, other_avg, shared_ratings,
             reduce(dot = 0.0, r IN shared_ratings | 
                 dot + (r.user_score - user_avg) * (r.other_score - other_avg)) as dot_product,
             reduce(norm = 0.0, r IN shared_ratings | 
                 norm + (r.user_score - user_avg) * (r.user_score - user_avg)) as user_norm,
             reduce(norm = 0.0, r IN shared_ratings | 
                 norm + (r.other_score - other_avg) * (r.other_score - other_avg)) as other_norm,
             size(shared_ratings) as overlap
        
        WHERE user_norm > 0 AND other_norm > 0
        WITH other, dot_product / (sqrt(user_norm) * sqrt(other_norm)) as similarity, overlap
        WHERE similarity > 0.3
        
        RETURN other.id as user_id, similarity, overlap
        ORDER BY similarity DESC
        LIMIT $k
        """
        return self.query(query, {"user_id": user_id, "k": k})
    
    def get_recommendations(self, user_id: int, limit: int = 20, k: int = 15) -> List[Dict]:
        similar_users = self.find_similar_users(user_id, k)
        
        if not similar_users:
            return []
        
        similar_user_ids = [u['user_id'] for u in similar_users]
        similarity_map = {u['user_id']: u['similarity'] for u in similar_users}
        
        rec_query = """
        MATCH (u:User {id: $user_id})
        MATCH (similar:User)-[sw:WATCHED]->(a:Anime)
        WHERE similar.id IN $similar_ids
          AND sw.score >= 7
          AND NOT EXISTS((u)-[:WATCHED]->(a))
          AND NOT EXISTS((u)-[:WANTS_TO_WATCH]->(a))
          AND (a.is_adult IS NULL OR a.is_adult = false)
        
        WITH a, collect({user_id: similar.id, score: sw.score}) as ratings,
             count(DISTINCT similar) as num_raters
        WHERE num_raters >= 2
        
        RETURN a.id as anime_id,
               a.title_english as title_english,
               a.title_romaji as title_romaji,
               a.cover_image_large as cover_image,
               a.average_score as score,
               ratings, num_raters
        """
        
        candidates = self.query(rec_query, {"user_id": user_id, "similar_ids": similar_user_ids})
        
        scored = []
        for candidate in candidates:
            weighted_sum = 0
            similarity_sum = 0
            
            for r in candidate['ratings']:
                sim = similarity_map.get(r['user_id'], 0)
                weighted_sum += sim * r['score']
                similarity_sum += abs(sim)
            
            predicted_rating = weighted_sum / similarity_sum if similarity_sum > 0 else 0
            confidence = min(candidate['num_raters'] / 5, 1.0)
            final_score = predicted_rating * 10 * confidence
            
            scored.append({
                'anime_id': candidate['anime_id'],
                'title_english': candidate['title_english'],
                'title_romaji': candidate['title_romaji'],
                'cover_image': candidate['cover_image'],
                'score': candidate['score'],
                'recommendation_score': final_score,
                'recommendation_type': 'collaborative',
                'reason': f'Recommended by {candidate["num_raters"]} users with similar taste'
            })
        
        scored.sort(key=lambda x: x['recommendation_score'], reverse=True)
        return scored[:limit]

class MatrixFactorization:
    
    def __init__(self, neo4j_query_func):
        self.query = neo4j_query_func
    
    def get_recommendations(self, user_id: int, limit: int = 20) -> List[Dict]:
        query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(watched:Anime)
        WHERE w.score IS NOT NULL
        
        OPTIONAL MATCH (watched)-[:HAS_GENRE]->(g:Genre)
        WITH u, watched, w, collect(DISTINCT g.name) as genres
        
        UNWIND genres as genre
        WITH u, genre, avg(w.score) as genre_affinity
        WITH u, collect({factor: genre, weight: genre_affinity}) as user_factors
        
        MATCH (candidate:Anime)
        WHERE NOT EXISTS((u)-[:WATCHED]->(candidate))
          AND NOT EXISTS((u)-[:WANTS_TO_WATCH]->(candidate))
          AND candidate.average_score IS NOT NULL
          AND (candidate.is_adult IS NULL OR candidate.is_adult = false)
        
        OPTIONAL MATCH (candidate)-[:HAS_GENRE]->(cg:Genre)
        WITH u, candidate, user_factors, collect(DISTINCT cg.name) as candidate_genres
        
        WITH candidate, user_factors, candidate_genres,
             reduce(score = 0.0, uf IN user_factors |
                 score + CASE WHEN uf.factor IN candidate_genres THEN uf.weight ELSE 0 END
             ) as factor_score
        
        WHERE factor_score > 0
        
        WITH candidate, factor_score,
             CASE WHEN candidate.popularity > 100000 THEN 0.8
                  WHEN candidate.popularity > 50000 THEN 0.9
                  ELSE 1.0 END as penalty
        
        RETURN candidate.id as anime_id,
               candidate.title_english as title_english,
               candidate.title_romaji as title_romaji,
               candidate.cover_image_large as cover_image,
               candidate.average_score as score,
               factor_score * penalty * 10 as recommendation_score
        ORDER BY recommendation_score DESC
        LIMIT $limit
        """
        
        results = self.query(query, {"user_id": user_id, "limit": limit})
        
        for r in results:
            r['recommendation_type'] = 'matrix_factorization'
            r['reason'] = 'Discovered through latent feature analysis'
        
        return results

class HybridRecommendationEngine:
    def __init__(self, neo4j_query_func):
        self.query = neo4j_query_func
        self.content_filter = ContentBasedFilter(neo4j_query_func)
        self.collab_filter = CollaborativeFilter(neo4j_query_func)
        self.matrix_factor = MatrixFactorization(neo4j_query_func)
        
        self.weights = {
            'content': 0.70,
            'collaborative': 0.15,
            'matrix_factorization': 0.15
        }
    
    def _get_user_data_availability(self, user_id: int) -> Dict[str, int]:
        query = """
        MATCH (u:User {id: $user_id})
        OPTIONAL MATCH (u)-[w:WATCHED]->(a:Anime)
        WITH u, count(w) as watch_count,
             count(CASE WHEN w.score IS NOT NULL THEN 1 END) as rated_count
        
        OPTIONAL MATCH (other:User)-[ow:WATCHED]->(shared:Anime)<-[uw:WATCHED]-(u)
        WHERE other.id <> $user_id AND ow.score IS NOT NULL AND uw.score IS NOT NULL
        
        RETURN watch_count, rated_count, count(DISTINCT other) as similar_users
        """
        result = self.query(query, {"user_id": user_id})
        
        if result:
            return {
                'watch_count': result[0]['watch_count'] or 0,
                'rated_count': result[0]['rated_count'] or 0,
                'similar_users': result[0]['similar_users'] or 0
            }
        return {'watch_count': 0, 'rated_count': 0, 'similar_users': 0}
    
    def _adapt_weights(self, data: Dict) -> Dict[str, float]:
        weights = self.weights.copy()
        
        if data['watch_count'] < 5:
            weights = {'content': 0.80, 'collaborative': 0.10, 'matrix_factorization': 0.10}
        elif data['watch_count'] < 20:
            weights = {'content': 0.40, 'collaborative': 0.40, 'matrix_factorization': 0.20}
        elif data['watch_count'] >= 20:
            weights = {'content': 0.10, 'collaborative': 0.70, 'matrix_factorization': 0.20}
        
        return weights
    
    def _reciprocal_rank_fusion(self, rankings: List[List[Dict]], k: int = 60) -> List[Dict]:
        anime_scores = defaultdict(lambda: {'score': 0, 'data': None, 'sources': []})
        
        for ranking in rankings:
            for rank, item in enumerate(ranking):
                anime_id = item['anime_id']
                rrf_score = 1 / (k + rank + 1)
                anime_scores[anime_id]['score'] += rrf_score
                anime_scores[anime_id]['sources'].append(item['recommendation_type'])
                if anime_scores[anime_id]['data'] is None:
                    anime_scores[anime_id]['data'] = item
        
        results = []
        for anime_id, info in anime_scores.items():
            item = info['data'].copy()
            item['recommendation_score'] = info['score'] * 100
            item['recommendation_type'] = 'hybrid'
            item['sources'] = list(set(info['sources']))
            item['reason'] = f"Combined from {', '.join(item['sources'])}"
            results.append(item)
        
        results.sort(key=lambda x: x['recommendation_score'], reverse=True)
        return results
    
    def _weighted_combination(self, recommendations: Dict[str, List[Dict]], 
                             weights: Dict[str, float]) -> List[Dict]:
        for method, recs in recommendations.items():
            if recs:
                max_score = max(r['recommendation_score'] for r in recs)
                if max_score > 0:
                    for r in recs:
                        r['normalized_score'] = r['recommendation_score'] / max_score
        
        anime_scores = defaultdict(lambda: {'weighted_score': 0, 'data': None, 'sources': []})
        
        for method, recs in recommendations.items():
            weight = weights.get(method, 0)
            for r in recs:
                anime_id = r['anime_id']
                normalized = r.get('normalized_score', 0)
                anime_scores[anime_id]['weighted_score'] += normalized * weight
                anime_scores[anime_id]['sources'].append(method)
                if anime_scores[anime_id]['data'] is None:
                    anime_scores[anime_id]['data'] = r
        
        results = []
        for anime_id, info in anime_scores.items():
            item = info['data'].copy()
            item['recommendation_score'] = info['weighted_score'] * 100
            item['recommendation_type'] = 'hybrid'
            item['sources'] = list(set(info['sources']))
            item['reason'] = f"Recommended based on {', '.join(item['sources'])}"
            results.append(item)
        
        results.sort(key=lambda x: x['recommendation_score'], reverse=True)
        return results
    
    def get_recommendations(self, user_id: int, limit: int = 20,
                           method: str = 'hybrid', fusion: str = 'weighted') -> List[Dict]:
        
        if method == 'content':
            return self.content_filter.get_recommendations(user_id, limit)
        elif method == 'collaborative':
            return self.collab_filter.get_recommendations(user_id, limit)
        elif method == 'matrix_factorization':
            return self.matrix_factor.get_recommendations(user_id, limit)
        elif method == 'hybrid':
            data = self._get_user_data_availability(user_id)
            weights = self._adapt_weights(data)
            
            recommendations = {}
            
            try:
                recommendations['content'] = self.content_filter.get_recommendations(user_id, limit * 2)
            except Exception as e:
                logger.error(f"Content error: {e}")
                recommendations['content'] = []
            
            if data['similar_users'] >= 2:
                try:
                    recommendations['collaborative'] = self.collab_filter.get_recommendations(user_id, limit * 2)
                except Exception as e:
                    logger.error(f"Collab error: {e}")
                    recommendations['collaborative'] = []
            else:
                recommendations['collaborative'] = []
            
            try:
                recommendations['matrix_factorization'] = self.matrix_factor.get_recommendations(user_id, limit * 2)
            except Exception as e:
                logger.error(f"MF error: {e}")
                recommendations['matrix_factorization'] = []
            
            if fusion == 'rrf':
                combined = self._reciprocal_rank_fusion([
                    recommendations.get('content', []),
                    recommendations.get('collaborative', []),
                    recommendations.get('matrix_factorization', [])
                ])
            else:
                combined = self._weighted_combination(recommendations, weights)
            
            return combined[:limit]
        
        raise ValueError(f"Unknown method: {method}")
    
    def get_similar_anime(self, anime_id: int, limit: int = 10) -> List[Dict]:
        query = """
        MATCH (source:Anime {id: $anime_id})
        OPTIONAL MATCH (source)-[:HAS_GENRE]->(sg:Genre)
        OPTIONAL MATCH (source)-[sht:HAS_TAG]->(st:Tag)
        OPTIONAL MATCH (studio:Studio)-[:PRODUCED]->(source)
        
        WITH source, 
             collect(DISTINCT sg.name) as source_genres,
             collect(DISTINCT st.name) as source_tags,
             CASE WHEN studio IS NOT NULL THEN studio.id ELSE null END as source_studio
        
        MATCH (candidate:Anime)-[:HAS_GENRE]->(cg:Genre)
        WHERE cg.name IN source_genres
          AND candidate.id <> $anime_id
          AND candidate.average_score IS NOT NULL
        
        WITH source, candidate, source_genres, source_tags, source_studio,
             collect(DISTINCT cg.name) as candidate_genres
        
        WITH candidate, source_genres, source_tags, source_studio, candidate_genres,
             size([g IN candidate_genres WHERE g IN source_genres]) as genre_matches
        
        OPTIONAL MATCH (candidate)-[:HAS_TAG]->(ct:Tag)
        WITH candidate, source_genres, source_studio, genre_matches,
             collect(DISTINCT ct.name) as candidate_tags, source_tags
        
        WITH candidate, genre_matches,
             size([t IN candidate_tags WHERE t IN source_tags]) as tag_matches,
             size(source_genres) as total_genres
        
        OPTIONAL MATCH (cs:Studio)-[:PRODUCED]->(candidate)
        WITH candidate, genre_matches, tag_matches,
             CASE WHEN cs.id = source_studio THEN 15 ELSE 0 END as studio_bonus,
             total_genres
        
        WITH candidate,
             (toFloat(genre_matches) / CASE WHEN total_genres > 0 THEN total_genres ELSE 1 END) * 50 +
             tag_matches * 3 + studio_bonus + candidate.average_score / 10 as similarity
        
        WHERE similarity > 15
        
        RETURN candidate.id as anime_id,
               candidate.title_english as title_english,
               candidate.title_romaji as title_romaji,
               candidate.cover_image_large as cover_image,
               candidate.average_score as score,
               similarity as recommendation_score
        ORDER BY similarity DESC
        LIMIT $limit
        """
        
        results = self.query(query, {"anime_id": anime_id, "limit": limit})
        for r in results:
            r['recommendation_type'] = 'similar'
            r['reason'] = 'Similar genres, tags, and style'
        return results
    
    def get_because_you_watched(self, user_id: int, source_anime_id: int = None, 
                                limit: int = 10) -> Dict:
        if source_anime_id is None:
            source_query = """
            MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)
            WHERE w.score IS NOT NULL
            RETURN a.id as anime_id
            ORDER BY w.score DESC, a.popularity DESC
            LIMIT 1
            """
            source_result = self.query(source_query, {"user_id": user_id})
            if not source_result:
                return {"source_anime": None, "recommendations": []}
            source_anime_id = source_result[0]['anime_id']
        
        source_info_query = """
        MATCH (a:Anime {id: $anime_id})
        RETURN a.id as anime_id, a.title_english as title_english,
               a.title_romaji as title_romaji, a.cover_image_large as cover_image
        """
        source_info = self.query(source_info_query, {"anime_id": source_anime_id})
        
        similar = self.get_similar_anime(source_anime_id, limit * 2)
        
        watched_query = """
        MATCH (u:User {id: $user_id})-[:WATCHED]->(a:Anime)
        RETURN collect(a.id) as watched_ids
        """
        watched_result = self.query(watched_query, {"user_id": user_id})
        watched_ids = set(watched_result[0]['watched_ids']) if watched_result else set()
        
        filtered = [r for r in similar if r['anime_id'] not in watched_ids][:limit]
        
        return {
            "source_anime": source_info[0] if source_info else None,
            "recommendations": filtered
        }
    
    def get_personalized_trending(self, user_id: int, limit: int = 10) -> List[Dict]:
        query = """
        MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)-[:HAS_GENRE]->(g:Genre)
        WHERE w.score >= 7 OR w.status = 'COMPLETED'
        WITH u, g.name as genre, count(*) as weight
        ORDER BY weight DESC
        LIMIT 5
        WITH u, collect(genre) as preferred_genres
        
        MATCH (trending:Anime)-[:HAS_GENRE]->(tg:Genre)
        WHERE trending.trending > 0
          AND tg.name IN preferred_genres
          AND NOT EXISTS((u)-[:WATCHED]->(trending))
          AND NOT EXISTS((u)-[:WANTS_TO_WATCH]->(trending))
        
        WITH DISTINCT trending, trending.trending as trend_score, count(DISTINCT tg) as genre_match
        
        RETURN trending.id as anime_id,
               trending.title_english as title_english,
               trending.title_romaji as title_romaji,
               trending.cover_image_large as cover_image,
               trending.average_score as score,
               (trend_score + genre_match * 100) as recommendation_score
        ORDER BY recommendation_score DESC
        LIMIT $limit
        """
        
        results = self.query(query, {"user_id": user_id, "limit": limit})
        for r in results:
            r['recommendation_type'] = 'trending'
            r['reason'] = 'Trending in your preferred genres'
        return results

class RecommendationEngine:
    def __init__(self, neo4j_query_func):
        self.hybrid = HybridRecommendationEngine(neo4j_query_func)
        self.query = neo4j_query_func
    
    def get_content_based_recommendations(self, user_id: int, limit: int = 20, min_score: float = 6.0):
        return self.hybrid.get_recommendations(user_id, limit, method='content')
    
    def get_collaborative_recommendations(self, user_id: int, limit: int = 20, min_similar_users: int = 2):
        return self.hybrid.get_recommendations(user_id, limit, method='collaborative')
    
    def get_hybrid_recommendations(self, user_id: int, limit: int = 30, content_weight: float = 0.4, collab_weight: float = 0.6):
        return self.hybrid.get_recommendations(user_id, limit, method='hybrid')
    
    def get_similar_anime(self, anime_id: int, limit: int = 10):
        return self.hybrid.get_similar_anime(anime_id, limit)
    
    def get_because_you_watched(self, user_id: int, source_anime_id: int = None, limit: int = 10):
        return self.hybrid.get_because_you_watched(user_id, source_anime_id, limit)
    
    def get_personalized_trending(self, user_id: int, limit: int = 10):
        return self.hybrid.get_personalized_trending(user_id, limit)

def get_content_recommendations(neo4j_query, user_id: int, limit: int = 20):
    return HybridRecommendationEngine(neo4j_query).get_recommendations(user_id, limit, method='content')

def get_collaborative_recommendations(neo4j_query, user_id: int, limit: int = 20):
    return HybridRecommendationEngine(neo4j_query).get_recommendations(user_id, limit, method='collaborative')

def get_matrix_factorization_recommendations(neo4j_query, user_id: int, limit: int = 20):
    return HybridRecommendationEngine(neo4j_query).get_recommendations(user_id, limit, method='matrix_factorization')

def get_hybrid_recommendations(neo4j_query, user_id: int, limit: int = 30):
    return HybridRecommendationEngine(neo4j_query).get_recommendations(user_id, limit, method='hybrid')

def get_similar_anime(neo4j_query, anime_id: int, limit: int = 10):
    return HybridRecommendationEngine(neo4j_query).get_similar_anime(anime_id, limit)

def get_because_you_watched(neo4j_query, user_id: int, anime_id: int = None, limit: int = 10):
    return HybridRecommendationEngine(neo4j_query).get_because_you_watched(user_id, anime_id, limit)

def get_personalized_trending(neo4j_query, user_id: int, limit: int = 10):
    return HybridRecommendationEngine(neo4j_query).get_personalized_trending(user_id, limit)
