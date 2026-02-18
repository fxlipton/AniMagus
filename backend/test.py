import random
import numpy as np
import pandas as pd
from typing import List, Dict, Set, Any
from collections import defaultdict
from recommendation_engine import HybridRecommendationEngine

class EvaluationMetrics:
    @staticmethod
    def precision_at_k(recommended: List[int], actual: Set[int], k: int) -> float:
        if not actual: return 0.0
        rec_k = recommended[:k]
        hits = sum(1 for item in rec_k if item in actual)
        return hits / k

    @staticmethod
    def recall_at_k(recommended: List[int], actual: Set[int], k: int) -> float:
        if not actual: return 0.0
        rec_k = recommended[:k]
        hits = sum(1 for item in rec_k if item in actual)
        return hits / len(actual)

    @staticmethod
    def average_precision(recommended: List[int], actual: Set[int], k: int) -> float:
        if not actual: return 0.0
        hits = 0
        sum_precisions = 0
        for i, item in enumerate(recommended[:k]):
            if item in actual:
                hits += 1
                sum_precisions += hits / (i + 1)
        return sum_precisions / len(actual) if actual else 0.0

class StageAwareMockNeo4jSession:
    def __init__(self, training_data, all_anime, other_users_data=None, forced_watch_count=None):
        self.training_data = training_data
        self.all_anime = all_anime
        self.other_users_data = other_users_data or {}
        self.forced_watch_count = forced_watch_count

    def query_func(self, query: str, params: Dict = None) -> List[Dict]:
        user_id = params.get('user_id')
        if "RETURN watch_count" in query:
            count = self.forced_watch_count if self.forced_watch_count is not None else len(self.training_data.get(user_id, []))
            return [{'watch_count': count, 'rated_count': count, 'similar_users': 10}] 

        if "MATCH (other:User)" in query:
            my_ratings = {item['anime_id']: item['score'] for item in self.training_data.get(user_id, [])}
            my_ids = set(my_ratings.keys())
            
            neighbors = []
            
            min_overlap = 3

            for other_uid, history in self.other_users_data.items():
                if other_uid == user_id: continue
                
                other_ratings = {item['anime_id']: item['score'] for item in history}
                other_ids = set(other_ratings.keys())
                
                common_ids = my_ids & other_ids
                overlap = len(common_ids)
                
                if overlap >= min_overlap:

                    dot_product = sum(my_ratings[aid] * other_ratings[aid] for aid in common_ids)
                    
                    norm_my = np.sqrt(sum(my_ratings[aid]**2 for aid in common_ids))
                    norm_other = np.sqrt(sum(other_ratings[aid]**2 for aid in common_ids))
                    
                    if norm_my > 0 and norm_other > 0:
                        similarity = dot_product / (norm_my * norm_other)
                        
                        if overlap < 5:
                            similarity *= 0.8
                        
                        neighbors.append({'user_id': other_uid, 'similarity': similarity})
            
            neighbors.sort(key=lambda x: x['similarity'], reverse=True)
            return neighbors[:25]

        if "MATCH (similar:User)" in query:
            similar_ids = params.get('similar_ids', [])
            my_train_ids = {x['anime_id'] for x in self.training_data.get(user_id, [])}
            candidates = {}
            
            for sim_id in similar_ids:
                history = self.other_users_data.get(sim_id, [])
                for item in history:
                    aid = item['anime_id']
                    if aid not in my_train_ids and aid in self.all_anime:
                        if aid not in candidates:
                            data = self.all_anime[aid]
                            candidates[aid] = {
                                'anime_id': aid, 
                                'title_english': data.get('title', 'Unknown'),
                                'title_romaji': data.get('title', 'Unknown'),
                                'cover_image': data.get('cover_image', 'placeholder.jpg'),
                                'score': data['score'], 
                                'recommendation_score': data['score'], 
                                'num_raters': 0, 
                                'ratings': []
                            }
                        candidates[aid]['num_raters'] += 1
                        candidates[aid]['ratings'].append({'user_id': sim_id, 'score': item['score']})
            return list(candidates.values())

        if "MATCH (u:User {id: $user_id})-[w:WATCHED]->(a:Anime)" in query:
            history = self.training_data.get(user_id, [])
            return [{
                'anime_id': item['anime_id'], 'score': item.get('score', 7.0),
                'genres': self.all_anime[item['anime_id']].get('genres', []),
                'tags': self.all_anime[item['anime_id']].get('tags', [])
            } for item in history if item['anime_id'] in self.all_anime]

        if "WHERE NOT EXISTS" in query:
            history = self.training_data.get(user_id, [])
            liked_genres = set()
            for item in history:
                if item['score'] >= 6:
                    data = self.all_anime.get(item['anime_id'])
                    if data: liked_genres.update(data.get('genres', []))
            
            if not liked_genres: liked_genres = {'Action', 'Comedy', 'Drama', 'Romance'}

            my_ids = {x['anime_id'] for x in history}
            candidates = []
            sample_keys = list(self.all_anime.keys())
            if len(sample_keys) > 5000: sample_keys = random.sample(sample_keys, 5000)
            
            for aid in sample_keys:
                data = self.all_anime[aid]
                if aid in my_ids: continue
                
                if liked_genres & set(data.get('genres', [])):
                    candidates.append({
                        'anime_id': aid, 
                        'title_english': data.get('title', 'Unknown'),
                        'title_romaji': data.get('title', 'Unknown'),
                        'cover_image': data.get('cover_image', 'placeholder.jpg'),
                        'score': data['score'], 
                        'recommendation_score': data['score'],
                        'popularity': data['popularity'],
                        'genres': data.get('genres', []), 
                        'tags': data.get('tags', [])
                    })
            
            candidates.sort(key=lambda x: x['popularity'], reverse=True)
            return candidates[:5000]

        return []

class StageAnalysisRunner:
    def __init__(self, user_history, all_anime, engine_class):
        self.user_history = user_history
        self.all_anime = all_anime
        self.EngineClass = engine_class
        self.metrics = EvaluationMetrics()

    def run_analysis(self, num_iterations=10, k_values=[5, 10, 20]):
        stages = {
            'Cold Start (<5)': {'forced_count': 3, 'train_size': 3},
            'Warm Start (5-20)': {'forced_count': 12, 'train_size': 12},
            'Established (>=20)': {'forced_count': 40, 'train_size': 40}
        }
        methods = ['content', 'collaborative', 'hybrid']

        valid_users = [uid for uid, hist in self.user_history.items() if len(hist) >= 45]
        test_users = np.random.choice(valid_users, size=min(100, len(valid_users)), replace=False)
        print(f"Wybrano {len(test_users)} użytkowników do analizy.")

        final_results = defaultdict(lambda: defaultdict(lambda: defaultdict(lambda: defaultdict(list))))

        for stage_name, config in stages.items():
            print(f"\n--- Analiza etapu: {stage_name} ---")
            
            for i in range(num_iterations):
                if (i+1) % 2 == 0: print(f"   Iteracja {i+1}/{num_iterations}...")

                for user_id in test_users:
                    full_history = self.user_history[user_id]
                    shuffled_history = random.sample(full_history, len(full_history))
                    
                    train_limit = config['train_size']
                    train_set = shuffled_history[:train_limit]
                    test_set = shuffled_history[train_limit:]
                    ground_truth_ids = {item['anime_id'] for item in test_set}

                    if not ground_truth_ids: continue

                    other_users_data = self.user_history.copy()
                    other_users_data[user_id] = train_set

                    mock_session = StageAwareMockNeo4jSession(
                        training_data={user_id: train_set},
                        all_anime=self.all_anime,
                        other_users_data=other_users_data,
                        forced_watch_count=config['forced_count']
                    )

                    engine = self.EngineClass(mock_session.query_func)

                    for method in methods:
                        try:
                            recs = engine.get_recommendations(user_id, limit=max(k_values), method=method)
                            rec_ids = [r['anime_id'] for r in recs]

                            for k in k_values:
                                p = self.metrics.precision_at_k(rec_ids, ground_truth_ids, k)
                                r = self.metrics.recall_at_k(rec_ids, ground_truth_ids, k)
                                map_k = self.metrics.average_precision(rec_ids, ground_truth_ids, k)
                                
                                final_results[stage_name][method][k]['precision'].append(p)
                                final_results[stage_name][method][k]['recall'].append(r)
                                final_results[stage_name][method][k]['map'].append(map_k) 

                        except Exception:
                            for k in k_values:
                                final_results[stage_name][method][k]['precision'].append(0.0)
                                final_results[stage_name][method][k]['recall'].append(0.0)
                                final_results[stage_name][method][k]['map'].append(0.0)
            
        self.print_detailed_tables(final_results, k_values)

    def print_detailed_tables(self, results, k_values):
        for stage_name, methods_data in results.items():
            print(f"RAPORT: {stage_name.upper()} (tylko udane trafienia)")
            
            for method in ['content', 'collaborative', 'hybrid']:
                if method not in methods_data: continue
                
                print(f"\n>>> METHOD: {method.upper()}")
                print(f"{'METRIC':<10} | {'K':<3} | {'MEAN':<8} | {'STD DEV':<8} | {'MIN':<8} | {'MAX':<8}")
                
                k_dict = methods_data[method]
                
                for k in k_values:
                    vals_p = [v for v in k_dict[k]['precision']]
                    if vals_p:
                        print(f"{'Precision':<10} | {k:<3} | {np.mean(vals_p):.4f}   | {np.std(vals_p):.4f}   | {np.min(vals_p):.4f}   | {np.max(vals_p):.4f}")
                    else:
                        print(f"{'Precision':<10} | {k:<3} | BRAK UDANYCH TRAFIEŃ")

                    vals_r = [v for v in k_dict[k]['recall']]
                    if vals_r:
                        print(f"{'Recall':<10} | {k:<3} | {np.mean(vals_r):.4f}   | {np.std(vals_r):.4f}   | {np.min(vals_r):.4f}   | {np.max(vals_r):.4f}")
                    else:
                        print(f"{'Recall':<10} | {k:<3} | BRAK UDANYCH TRAFIEŃ")

                    vals_m = [v for v in k_dict[k]['map']]
                    if vals_m:
                        print(f"{'MAP':<10} | {k:<3} | {np.mean(vals_m):.4f}   | {np.std(vals_m):.4f}   | {np.min(vals_m):.4f}   | {np.max(vals_m):.4f}")
                    else:
                        print(f"{'MAP':<10} | {k:<3} | BRAK UDANYCH TRAFIEŃ")

def load_kaggle_data(path_anime='backend/anime.csv', path_rating='backend/rating.csv', 
                     num_users_limit=70, min_ratings_per_user=50):
    
    print("1. Wczytywanie anime.csv...")
    try:
        df_anime = pd.read_csv(path_anime)
    except FileNotFoundError:
        print("BŁĄD: Nie znaleziono pliku anime.csv!")
        return {}, {}

    all_anime = {}
    df_anime['genre'] = df_anime['genre'].fillna('')
    
    for _, row in df_anime.iterrows():
        try:
            aid = int(row['anime_id'])
            genres = [g.strip() for g in row['genre'].split(',')] if row['genre'] else []
            tags = [{'name': g, 'rank': 1} for g in genres]
            title = str(row['name'])
            
            all_anime[aid] = {
                'id': aid, 'title': title, 'score': float(row['rating'] or 5.0),
                'popularity': int(row['members'] or 0), 'genres': genres, 'tags': tags,
                'title_english': title, 'title_romaji': title, 'cover_image': 'placeholder.jpg',
                'cover_image_large': 'placeholder.jpg', 'is_adult': False 
            }
        except Exception: continue

    print(f"   Załadowano {len(all_anime)} anime.")
    print("2. Wczytywanie rating.csv...")
    try:
        df_rating = pd.read_csv(path_rating, usecols=['user_id', 'anime_id', 'rating'])
    except FileNotFoundError:
        print("BŁĄD: Nie znaleziono pliku rating.csv!")
        return {}, {}

    df_rating = df_rating[df_rating['rating'] > 0]
    print("3. Wybieranie aktywnych użytkowników...")
    user_counts = df_rating['user_id'].value_counts()
    valid_users_pool = user_counts[user_counts >= min_ratings_per_user].index.tolist()
    
    if len(valid_users_pool) < num_users_limit:
        selected_users = valid_users_pool
    else:
        selected_users = np.random.choice(valid_users_pool, size=num_users_limit, replace=False)
    
    df_filtered = df_rating[df_rating['user_id'].isin(selected_users)]
    users_history = defaultdict(list)
    for _, row in df_filtered.iterrows():
        if int(row['anime_id']) in all_anime:
            users_history[int(row['user_id'])].append({'anime_id': int(row['anime_id']), 'score': float(row['rating'])})

    print(f"   Gotowe! Przygotowano dane dla {len(users_history)} użytkowników.")
    return users_history, all_anime

if __name__ == "__main__":
    kaggle_users, kaggle_anime = load_kaggle_data(num_users_limit=500, min_ratings_per_user=50)
    if kaggle_users:
        runner = StageAnalysisRunner(kaggle_users, kaggle_anime, HybridRecommendationEngine)
        runner.run_analysis(num_iterations=10, k_values=[5, 10, 20])