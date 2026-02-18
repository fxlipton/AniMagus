import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np

try:
    ratings = pd.read_csv('backend/rating.csv')
    anime = pd.read_csv('backend/anime.csv')
except FileNotFoundError:
    print("Błąd: Nie znaleziono plików rating.csv lub anime.csv w katalogu roboczym.")
    exit()

ratings_clean = ratings[ratings['rating'] > 0]

user_counts = ratings_clean.groupby('user_id').size()

print(f"--- Statystyki Użytkowników ---")
print(f"Liczba użytkowników: {len(user_counts)}")
print(f"Średnia liczba ocen na użytkownika: {user_counts.mean():.2f}")
print(f"Mediana liczby ocen: {user_counts.median()}")
print(f"Odchylenie standardowe liczby ocen: {user_counts.std():.2f}")

cold_start_users = len(user_counts[user_counts < 10])
print(f"Użytkownicy z < 10 ocenami (Cold Start): {cold_start_users} ({cold_start_users/len(user_counts):.1%})")

plt.figure(figsize=(14, 6))

plt.subplot(1, 2, 1)
sns.histplot(
    user_counts, 
    bins=50, 
    color='skyblue', 
)
plt.yscale('log')
plt.title('Rozkład liczby ocen na użytkownika (Skala Log)')
plt.xlabel('Liczba ocen wystawionych przez użytkownika')
plt.ylabel('Liczba użytkowników (log)')
plt.grid(True, alpha=0.3, axis='y')

item_counts = ratings_clean.groupby('anime_id').size()

print(f"\n--- Statystyki Anime ---")
print(f"Liczba ocenianych anime: {len(item_counts)}")
print(f"Średnia liczba ocen na anime: {item_counts.mean():.2f}")
print(f"Mediana liczby ocen na anime: {item_counts.median()}")

plt.subplot(1, 2, 2)
sns.histplot(
    item_counts, 
    bins=50, 
    color='salmon', 
)
plt.yscale('log')
plt.title('Rozkład liczby ocen na anime (Skala Log)')
plt.xlabel('Liczba ocen jakie otrzymało anime')
plt.ylabel('Liczba anime (log)')
plt.grid(True, alpha=0.3, axis='y')

plt.tight_layout()
plt.savefig('backend/analiza_rozkladu_danych.png')

n_users = len(ratings['user_id'].unique())
n_items = len(ratings['anime_id'].unique())
n_ratings = len(ratings)
sparsity = 1 - (n_ratings / (n_users * n_items))

print(f"\n--- Rzadkość Macierzy (Sparsity) ---")
print(f"Sparsity: {sparsity:.6%}")
if sparsity > 0.99:
    print("INTERPRETACJA: Bardzo wysoka rzadkość (>99%). To główny powód wysokiego odchylenia standardowego.")