# Culture Reco : assistant de recommandation culturelle (RAG + LLM)

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![ChromaDB](https://img.shields.io/badge/ChromaDB-vector_store-orange)
![Gemini](https://img.shields.io/badge/LLM-Gemini-4285F4)

Projet NLP du Master DSSD (Projet 4 : *Assistant de recommandation culturelle*), également utilisé comme application Angular pour le module *Programmation Web Avancée 2*.

L'utilisateur décrit ce qu'il a envie de voir (« un film de science-fiction qui retourne le cerveau »). Le système retrouve les films du catalogue par **recherche sémantique**, les **re-classe selon le profil de goût** de l'utilisateur (likes / dislikes) et fait **expliquer** chaque recommandation par un **LLM**, en s'appuyant uniquement sur des données et des liens calculés (pas d'invention).

## Table des matières

1. [Présentation](#1-présentation)
2. [Fonctionnalités](#2-fonctionnalités)
3. [Aperçu visuel](#3-aperçu-visuel)
4. [Architecture](#4-architecture)
5. [Pipeline RAG en détail](#5-pipeline-rag-en-détail)
6. [Choix techniques](#6-choix-techniques)
7. [Prérequis](#7-prérequis)
8. [Installation](#8-installation)
9. [Configuration](#9-configuration)
10. [Utilisation](#10-utilisation)
11. [Référence API](#11-référence-api)
12. [Frontend Angular](#12-frontend-angular)
13. [Données et stockage](#13-données-et-stockage)
14. [Évaluation](#14-évaluation)
15. [Sécurité](#15-sécurité)
16. [Tests](#16-tests)
17. [Dépannage](#17-dépannage)
18. [Limites connues](#18-limites-connues)
19. [Feuille de route](#19-feuille-de-route)
20. [Idées d'amélioration](#20-idées-damélioration)
21. [Structure du dépôt](#21-structure-du-dépôt)
22. [Conventions de contribution](#22-conventions-de-contribution)
23. [Crédits et licence](#23-crédits-et-licence)

---

## 1. Présentation

### Contexte

Le cahier des charges du Projet 4 demande un assistant culturel capable de recommander des œuvres en fonction des préférences déclarées de l'utilisateur, de son historique de likes / dislikes et des descriptions d'œuvres d'un corpus, avec des recommandations **explicables**.

### Périmètre actuel

- **Domaine : films uniquement** (dataset TMDB 5000). Les livres et la musique, également cités dans le cahier des charges, figurent dans la [feuille de route](#19-feuille-de-route).
- Le catalogue contient **4 798 films** après nettoyage.

### Correspondance avec le cahier des charges NLP (Projet 4)

| Exigence | Réalisation |
|---|---|
| RAG sur des métadonnées culturelles (titres, synopsis, mots-clés) | Un document texte par film (titre, genres, mots-clés, réalisateur, casting, synopsis), indexé dans ChromaDB |
| Embeddings adaptés aux textes courts | `all-MiniLM-L6-v2` (sentence-transformers, 384 dimensions) |
| Profil utilisateur dynamique | Vecteur de goût recalculé à chaque requête à partir des likes / dislikes stockés en base |
| Scoring combinant contenu et préférences | `0.5 × similarité requête + 0.4 × similarité goût + 0.1 × note moyenne` |
| Filtres genre, année, pays | Année filtrée dans ChromaDB, genre et pays en post-filtrage (voir [pipeline](#5-pipeline-rag-en-détail)) |
| Explications textuelles | LLM Gemini, avec repli (fallback) sans LLM fondé sur des liens calculés |
| Mise à jour du profil par feedback | Boutons « J'aime » / « Bof », persistés en base (SQLite) |
| Exemples de sessions | Section [Utilisation](#10-utilisation) et dossier `docs/` |
| Visualisation des clusters (optionnelle) | t-SNE des 4 798 films : `docs/figures/clusters_tsne.png` |

---

## 2. Fonctionnalités

### Implémentées

**Recommandation**
- Recherche sémantique en langage naturel (anglais recommandé, voir [limites](#18-limites-connues)).
- Filtres : genre, année minimale / maximale, nombre de résultats.
- Détection d'un **film nommé** dans la demande (« i want to watch interstellar », « movies like inception »).
- Profil de goût dynamique (likes et dislikes), films déjà notés exclus des résultats.
- Explication de chaque recommandation, avec des **liens factuels** calculés (genres communs avec un film aimé, même réalisateur, proximité avec le film demandé).
- Mode de repli sans LLM quand aucune clé API n'est disponible, avec indicateur de la source dans l'interface.

**Application web**
- Catalogue de films : recherche par titre (avec *debounce*), filtres, pagination, états de chargement / vide / erreur.
- Page de détail d'un film accessible par URL (`/films/12`).
- Like / dislike depuis le catalogue, le détail et le chat.
- Assistant conversationnel : suggestions de départ, cartes de recommandations, profil de goût visible, conversation conservée pendant la navigation.
- Authentification par jeton JWT, inscription, connexion, déconnexion, session persistante.
- Deux rôles (`admin`, `user`) appliqués côté interface (guards) **et** côté API.
- Espace administrateur : liste des films avec recherche, création, modification, suppression avec confirmation. Chaque création / modification recalcule l'embedding du film.
- Interface sombre avec animations (Tailwind CSS 4), responsive, respect de `prefers-reduced-motion`.

**Qualité**
- Script d'évaluation reproductible (précision, effet du profil, poids du scoring, clusters).

### Prévues (voir [feuille de route](#19-feuille-de-route))

- Connexion avec Google.
- Réinitialisation du mot de passe.
- Tableau de bord administrateur et gestion des utilisateurs.
- Livres et musiques, historique de conversations persistant, etc.

---

## 3. Aperçu visuel

> Les captures sont à placer dans `docs/screenshots/` avec les noms ci-dessous.

| Accueil | Catalogue |
|---|---|
| ![Accueil](docs/screenshots/01-accueil.png) | ![Catalogue](docs/screenshots/02-catalogue.png) |

| Assistant IA | Administration |
|---|---|
| ![Assistant](docs/screenshots/03-assistant.png) | ![Administration](docs/screenshots/04-admin.png) |

### Visualisation des embeddings (t-SNE)

![Clusters t-SNE](docs/figures/clusters_tsne.png)

---

## 4. Architecture

### Vue d'ensemble

```mermaid
flowchart LR
    U["Navigateur"] --> NG["Angular 22 + Tailwind CSS"]
    NG -- "HTTP + JWT" --> API["FastAPI"]
    API --> SQL[("SQLite : utilisateurs et feedbacks")]
    API --> CH[("ChromaDB : embeddings des films")]
    API --> ST["sentence-transformers (local)"]
    API --> GM["API Gemini (explications)"]
```

### Organisation du backend

La séparation est stricte entre le transport HTTP (`routers`) et la logique métier (`services`).

| Couche | Rôle |
|---|---|
| `routers/` | Endpoints HTTP, validation, dépendances d'authentification |
| `services/retriever.py` | Recherche sémantique ChromaDB et filtres |
| `services/profile.py` | Vecteur de goût et scoring |
| `services/recommender.py` | Orchestration : film nommé, recommandation, liens factuels, explication |
| `services/llm.py` | Prompt, appel Gemini, explication de repli |
| `services/catalog.py` | CRUD des films dans ChromaDB (avec recalcul d'embedding) |
| `services/security.py` | Hachage des mots de passe (bcrypt) et JWT |
| `models/` | Modèles SQLAlchemy (tables) et schémas Pydantic (API) |
| `db/` | Connexion SQLite |

Le modèle d'embedding est chargé **une seule fois** au démarrage de l'API (événement `lifespan`) et partagé entre les requêtes.

---

## 5. Pipeline RAG en détail

```mermaid
flowchart TD
    Q["Demande de l'utilisateur"] --> N{"Film nommé dans la demande ?"}
    N -- oui --> A["Le film sert d'ancre de recherche"]
    N -- non --> E["Embedding de la requête (384 dimensions)"]
    A --> E
    E --> C1["Candidats issus de la requête (ChromaDB, filtre année)"]
    P[("Profil : likes et dislikes")] --> T["Vecteur de goût"]
    T --> C2["Candidats issus du profil"]
    C1 --> M["Fusion et retrait des films déjà notés"]
    C2 --> M
    M --> S["Scoring : 0.5 requête + 0.4 goût + 0.1 note"]
    S --> R["Liens factuels : genres communs, même réalisateur, proximité"]
    R --> L["LLM Gemini ou repli sans LLM"]
    L --> O["Recommandations et explications"]
```

### Étape 1 : préparation des données (`scripts/prepare_data.py`)

- Jointure des fichiers `tmdb_5000_movies.csv` et `tmdb_5000_credits.csv`.
- Suppression des films sans synopsis ou sans date de sortie.
- Les colonnes JSON stockées sous forme de texte (genres, mots-clés, pays, casting, équipe) sont converties en listes avec `ast.literal_eval`.
- Conservation de 10 mots-clés et 5 acteurs au maximum par film, extraction du réalisateur, de l'année.
- Résultat : `backend/data/movies_clean.csv` (4 798 films).

### Étape 2 : indexation (`scripts/build_index.py`)

Pour chaque film, un **document texte** unique est construit :

```
Title: Avatar. Genres: Action, Adventure, Fantasy, Science Fiction.
Keywords: culture clash, future, space war... Director: James Cameron.
Cast: Sam Worthington, Zoe Saldana... Overview: In the 22nd century...
```

Ce document est transformé en vecteur normalisé par `all-MiniLM-L6-v2` et stocké dans ChromaDB (distance cosinus, index HNSW) avec ses métadonnées : titre, année, genres (`|Action|Drama|`), pays, langue, réalisateur, note, popularité. ChromaDB n'accepte pas de listes dans les métadonnées : les genres sont donc stockés entre barres verticales, ce qui permet de distinguer deux genres proches.

### Étape 3 : recherche (`services/retriever.py`)

1. La requête est encodée avec **le même modèle** que les documents.
2. ChromaDB renvoie les plus proches voisins. Le filtre d'année est appliqué dans ChromaDB.
3. Les filtres de **genre** (tous les genres demandés) et de **pays** (au moins un) sont appliqués après coup, avec une technique de sur-récupération (`top_k × 5` résultats demandés puis filtrés).
4. La similarité est `1 − distance cosinus`.

### Étape 4 : profil et scoring (`services/profile.py`)

Vecteur de goût :

```
goût = normaliser( moyenne(embeddings des films aimés) − 0,5 × moyenne(embeddings des films non aimés) )
```

Génération de candidats **double** : les films proches de la requête **et** les films proches du goût. Sans cela, une requête vague ne remonte jamais les films qui plaisent à l'utilisateur et le profil n'a aucun effet.

Score final :

```
score = 0,5 × sim(requête) + 0,4 × sim(goût) + 0,1 × (note du film / meilleure note des candidats)
```

Sans historique (*cold start*), le score devient `0,9 × sim(requête) + 0,1 × note`. Les films déjà notés sont retirés des résultats.

### Étape 5 : film nommé (`services/recommender.py`)

Si la demande, une fois retirés les mots outils (« i want to watch », « movies like »...), est exactement le titre d'un film du catalogue, ce film devient l'**ancre** :

- sa fiche est utilisée comme requête (recherche de ses voisins) ;
- « i want to watch X » : X apparaît en tête comme « film demandé », même s'il est déjà dans les films aimés ;
- « movies like X » : X n'apparaît pas, seuls ses voisins sont proposés.

Règles volontairement strictes pour éviter les faux positifs : « a thrilling space adventure with aliens » n'est pas confondu avec le film *Aliens*, et les titres de moins de 5 caractères sont ignorés.

### Étape 6 : liens factuels et explication (`services/llm.py`)

Pour chaque film recommandé, le système **calcule** des liens vérifiables : genres communs avec un film aimé, même réalisateur qu'un film aimé, proximité avec le film demandé. Ces liens sont :

- transmis au LLM, dont le prompt système interdit d'inventer acteurs, intrigues ou ressemblances et impose de ne parler que des films fournis ;
- utilisés directement par le mode de repli, qui n'affirme rien qui ne soit calculé.

L'indicateur sous la réponse dans l'interface indique la source : *Gemini* ou *mode sans LLM*.

---

## 6. Choix techniques

| Composant | Choix | Justification |
|---|---|---|
| Embeddings | `all-MiniLM-L6-v2` | Léger (~90 Mo), rapide sur CPU, adapté aux textes courts, corpus anglophone. Comparé au modèle multilingue en [évaluation](#14-évaluation) |
| Base vectorielle | ChromaDB (persistante) | Locale, sans serveur, métadonnées filtrables, simple à reproduire |
| LLM | Gemini (API) | Palier gratuit, simple à intégrer ; le LLM explique mais ne choisit pas les films |
| Backend | FastAPI | Typage Pydantic, documentation Swagger automatique, OAuth2 / JWT |
| Base relationnelle | SQLite + SQLAlchemy | Utilisateurs et feedbacks, zéro configuration |
| Authentification | JWT (HS256, 120 min) + bcrypt | Standard, rôle contenu dans le jeton |
| Frontend | Angular 22 (composants standalone, signals) | Exigences du module Angular |
| Style | Tailwind CSS 4 | Rapidité de mise en forme, animations sans bibliothèque |
| Similarité | Cosinus sur vecteurs normalisés | Le produit scalaire équivaut au cosinus |

---

## 7. Prérequis

| Outil | Version | Remarque |
|---|---|---|
| Python | 3.10 ou plus | Testé avec Python 3.14 |
| Node.js | 20 ou plus | Testé avec Node.js 24 |
| Angular CLI | 22 | `npm install -g @angular/cli` |
| Git | récent | |
| Espace disque | ~3 Go | PyTorch, modèles et caches |
| Clé API Gemini | optionnelle | Sans clé, le mode de repli est utilisé |

Compte Kaggle gratuit nécessaire pour télécharger le dataset.

---

## 8. Installation

### 8.1 Cloner le dépôt

```powershell
git clone https://github.com/yassine10tn/culture-reco.git
cd culture-reco
```

### 8.2 Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Si PowerShell refuse d'exécuter le script d'activation :

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### 8.3 Dataset

1. Télécharger **TMDB 5000 Movie Dataset** sur Kaggle (`tmdb/tmdb-movie-metadata`).
2. Placer `tmdb_5000_movies.csv` et `tmdb_5000_credits.csv` dans `backend/data/`.

Ces fichiers ne sont pas versionnés (voir `.gitignore`).

### 8.4 Nettoyage et indexation

```powershell
python scripts\prepare_data.py
python scripts\build_index.py
```

- `prepare_data.py` produit `data/movies_clean.csv`.
- `build_index.py` télécharge le modèle d'embedding au premier lancement (~90 Mo) puis calcule 4 798 vecteurs : **2 à 5 minutes sur CPU**. Le script peut être relancé, il reconstruit la collection.

### 8.5 Lancer l'API

```powershell
uvicorn app.main:app --reload
```

Au premier démarrage, la base SQLite (`backend/app.sqlite`) est créée et deux comptes de démonstration sont ajoutés. Documentation interactive : <http://localhost:8000/docs>.

> L'API doit être lancée **depuis le dossier `backend`**, sinon Python ne trouve pas le module `app`.

### 8.6 Frontend (second terminal)

```powershell
cd frontend
npm install
ng serve
```

Application : <http://localhost:4200>.

### 8.7 Linux / macOS

Les commandes sont équivalentes (non testées sur ces systèmes) :

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python scripts/prepare_data.py
python scripts/build_index.py
uvicorn app.main:app --reload
```

### 8.8 Comptes de démonstration

| Utilisateur | Mot de passe | Rôle |
|---|---|---|
| `admin` | `admin123` | admin |
| `demo` | `demo123` | user |

> À changer (ou supprimer) avant tout déploiement.

---

## 9. Configuration

Fichier `backend/.env` (non versionné ; modèle : `backend/.env.example`).

| Variable | Description | Défaut |
|---|---|---|
| `GEMINI_API_KEY` | Clé de l'API Gemini ([Google AI Studio](https://aistudio.google.com/apikey)). Vide ou `PUT_YOUR_KEY_HERE` : mode de repli | vide |
| `GEMINI_MODEL` | Nom du modèle Gemini. Vérifier la valeur actuelle dans Google AI Studio | `gemini-3.5-flash` |
| `SECRET_KEY` | Clé de signature des JWT. **Définir une valeur longue et aléatoire** | `dev-secret-change-me` |

> Après toute modification de `.env`, **redémarrer uvicorn** : l'option `--reload` ne surveille que les fichiers Python.

Autres paramètres (dans `backend/app/config.py`) : modèle d'embedding, nom de la collection, durée de vie du jeton (120 minutes), chemin de la base SQLite.

CORS : l'API n'accepte que l'origine `http://localhost:4200` (voir `app/main.py`). L'URL de l'API côté Angular est dans `frontend/src/app/services/api-url.ts`.

---

## 10. Utilisation

### Parcours utilisateur

1. Ouvrir <http://localhost:4200> et parcourir le **catalogue** (accessible sans compte).
2. Se connecter (`demo` / `demo123`) ou créer un compte.
3. Noter quelques films avec **J'aime** / **Bof**, depuis le catalogue, la fiche d'un film ou l'assistant. Un second clic sur le même bouton retire la note.
4. Ouvrir **Assistant IA** et décrire une envie, ou cliquer sur une suggestion.
5. Les recommandations tiennent compte du profil de goût (panneau de droite) et des filtres.

### Exemples de demandes

| Demande | Comportement attendu |
|---|---|
| `a mind-bending sci-fi movie with a twist ending` | Films de science-fiction à intrigue complexe |
| `i want to watch interstellar` | *Interstellar* en tête (« film demandé »), puis des films voisins |
| `movies like inception` | Voisins d'*Inception*, sans *Inception* |
| `a heartwarming story` + filtre genre *Animation* + année min *2000* | Films d'animation postérieurs à 2000 |
| `movies by Christopher Nolan` | Majorité de films de Nolan (la recherche est sémantique, pas exacte) |

### Parcours administrateur

1. Se connecter avec `admin` / `admin123`.
2. Menu **Admin** : liste paginée avec recherche.
3. **Nouveau film** / **Modifier** : formulaire validé (titre, année, synopsis de 10 caractères minimum, au moins un genre...). L'embedding est recalculé à l'enregistrement.
4. **Supprimer** : confirmation obligatoire ; les feedbacks associés sont supprimés.

Un utilisateur non administrateur qui ouvre `/admin` est redirigé vers l'accueil, et l'API répond `403` à ses appels d'écriture.

---

## 11. Référence API

Base : `http://localhost:8000`. Documentation interactive : `/docs` (Swagger) et `/redoc`.

Dans Swagger, cliquer sur **Authorize**, saisir `username` et `password` et laisser `client_id` / `client_secret` vides.

| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/health` | public | Vérification de l'API |
| POST | `/auth/register` | public | Crée un compte (rôle `user`) |
| POST | `/auth/login` | public | Retourne un JWT, le rôle et le nom (formulaire `x-www-form-urlencoded`) |
| GET | `/auth/me` | connecté | Utilisateur courant |
| GET | `/films` | public | Liste. Paramètres : `q`, `genre`, `year_min`, `year_max`, `page`, `page_size` |
| GET | `/films/genres` | public | Liste des genres |
| GET | `/films/{id}` | public | Détail d'un film |
| POST | `/films` | admin | Crée un film (embedding calculé) |
| PUT | `/films/{id}` | admin | Modifie un film (embedding recalculé) |
| DELETE | `/films/{id}` | admin | Supprime un film et ses feedbacks |
| POST | `/feedback` | connecté | Like / dislike : `{ "movie_id": 27205, "value": "like" }` |
| GET | `/feedback` | connecté | Mes feedbacks |
| DELETE | `/feedback/{movie_id}` | connecté | Retire une note |
| POST | `/recommendations` | connecté | Recommandations et explication, profil issu de la base |

### Exemple : obtenir des recommandations

```bash
# 1. Connexion
curl -X POST http://localhost:8000/auth/login \
  -d "username=demo&password=demo123"

# 2. Recommandations (remplacer <TOKEN> par access_token)
curl -X POST http://localhost:8000/recommendations \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"query": "a mind-bending sci-fi movie", "genres": ["Science Fiction"], "year_min": 2000, "top_k": 5}'
```

Réponse (extrait) :

```json
{
  "recommendations": [
    { "id": 157336, "title": "Interstellar", "year": 2014, "genres": ["Adventure", "Drama", "Science Fiction"],
      "director": "Christopher Nolan", "vote_average": 8.1, "overview": "...", "score": 0.61 }
  ],
  "explanation": "**Interstellar (2014)** : ...",
  "source": "gemini"
}
```

`source` vaut `gemini` ou `fallback (...)` avec la raison du repli.

### Codes d'erreur courants

| Code | Signification |
|---|---|
| 401 | Jeton absent, invalide ou expiré |
| 403 | Rôle insuffisant (action réservée à l'admin) |
| 404 | Film introuvable |
| 409 | Nom d'utilisateur déjà pris |
| 422 | Données invalides (par exemple mot de passe de moins de 6 caractères) |

---

## 12. Frontend Angular

### Routes

| Route | Page | Protection |
|---|---|---|
| `/` | Accueil (statut de l'API, compteurs animés, genres) | public |
| `/films` | Catalogue : recherche, filtres, pagination | public |
| `/films/:id` | Détail d'un film | public |
| `/chat` | Assistant IA | `authGuard` |
| `/login`, `/register` | Authentification | public |
| `/profile` | Profil de l'utilisateur | `authGuard` |
| `/admin` | Liste des films (gestion) | `authGuard` + `roleGuard('admin')` |
| `/admin/films/new`, `/admin/films/:id/edit` | Formulaire de film | `authGuard` + `roleGuard('admin')` |
| `**` | Page 404 | public |

Toutes les pages sont chargées en **lazy loading** (`loadComponent`).

### Arborescence

```
frontend/src/app/
├── models/         interfaces, unions de littéraux, propriétés optionnelles
├── services/       auth, film, feedback, reco, chat, toast (état partagé en signals)
├── interceptors/   auth (ajoute le JWT), error (401 : déconnexion)
├── guards/         authGuard, roleGuard
├── validators/     passwordsMatch, atLeastOneItem
├── pipes/          truncate (pipe personnalisé)
├── utils/          poster (dégradé déterministe par film)
├── components/     navbar, film-card, reco-card, pagination, rich-text, spinner, toast-container
└── pages/          home, films, film-detail, chat, login, register, profile, admin, not-found
```

### Correspondance avec les exigences du module Angular

| Notion exigée | Où la trouver |
|---|---|
| Composants standalone, aucun `any`, mode strict | Tout le projet (`strict` activé par défaut) |
| `@if`, `@for` avec `track`, `@empty`, `@switch` | `films`, `admin-films`, `home` (`@switch` sur le statut de l'API) |
| Pipes natifs et pipe personnalisé | `number`, `uppercase`, `titlecase` ; `truncate` dans `film-card` |
| `input()` / `output()` | `film-card`, `reco-card` |
| `model()` | `pagination` (page courante, liaison bidirectionnelle) |
| `signal()`, `computed()`, `effect()` | Services et pages ; `effect()` : titre de l'onglet (catalogue), défilement du chat |
| Services avec `inject()`, état partagé | `AuthService`, `FeedbackService`, `ChatService` |
| Routes avec paramètre, `routerLink`, lazy loading, guards | `app.routes.ts` |
| `HttpClient` typé, `catchError`, interceptors | `services/`, `interceptors/` |
| `debounceTime` + `switchMap` | Recherche du catalogue et de l'administration |
| Formulaires réactifs, validateur personnalisé | Connexion, inscription (`passwordsMatch`), film (`atLeastOneItem`), filtres |
| Jeton JWT, guard selon le rôle | `AuthService`, `roleGuard` |
| Backend réel avec JWT (bonus) | FastAPI à la place de `json-server` |

---

## 13. Données et stockage

### SQLite (`backend/app.sqlite`)

| Table | Colonnes |
|---|---|
| `users` | `id`, `username` (unique), `hashed_password`, `role` (`admin` ou `user`) |
| `feedbacks` | `id`, `user_id` → `users.id`, `movie_id`, `value` (1 like, −1 dislike), unicité sur (`user_id`, `movie_id`) |

### ChromaDB (`backend/chroma_db/`, collection `movies`)

| Élément | Contenu |
|---|---|
| `id` | Identifiant TMDB du film |
| `embedding` | Vecteur normalisé de 384 dimensions |
| `document` | Texte indexé (titre, genres, mots-clés, réalisateur, casting, synopsis) |
| `metadata` | `title`, `year`, `genres` (`\|A\|B\|`), `countries`, `language`, `director`, `vote_average`, `popularity` |

Entités liées côté application : **Film** ↔ **Feedback** (via `movie_id`).

---

## 14. Évaluation

Script : `backend/scripts/evaluate.py` (résultats dans `docs/evaluation_results.md` et `docs/evaluation_results.json`, figures dans `docs/figures/`).

```powershell
python scripts\evaluate.py               # tout (10 à 15 minutes la première fois)
python scripts\evaluate.py --skip-multi  # sans le modèle multilingue
python scripts\evaluate.py --skip-tsne   # sans la visualisation
```

### Méthodologie

Il n'existe pas de vérité terrain. La **pertinence est jugée automatiquement** sur les métadonnées : une requête est satisfaite si le film a le bon genre, le bon réalisateur, ou si son document contient certains mots (par exemple « zombie »). Ce critère est une approximation (*proxy*).

- 19 requêtes, chacune en anglais et en français.
- Précision@5 : part des 5 premiers résultats pertinents. Hit@1 : le premier résultat est pertinent.

### 14.1 Modèles d'embedding

| Modèle | Langue | Précision@5 | Hit@1 |
|---|---|---|---|
| MiniLM-L6 (anglais) | EN | **0,779** | **0,842** |
| MiniLM-L6 (anglais) | FR | 0,400 | 0,316 |
| MiniLM-L12 (multilingue) | EN | 0,695 | 0,632 |
| MiniLM-L12 (multilingue) | FR | **0,632** | **0,842** |

Latence de recherche mesurée entre 7 et 22 ms selon le modèle et l'état du cache (deux exécutions) : valeurs indicatives.

![Comparaison des modèles](docs/figures/eval_models.png)

**Lecture :** le modèle anglais s'effondre en français (0,78 → 0,40). Le modèle multilingue limite la perte (0,63) au prix de 8 points en anglais. Le corpus et l'interface étant anglophones, **MiniLM-L6 est conservé par défaut**. Avec seulement 19 requêtes, une requête pèse 5 points de Hit@1 : se fier à la précision@5 plutôt qu'au Hit@1. Le comportement du modèle multilingue en arabe n'a **pas** été évalué.

### 14.2 Effet du profil utilisateur

Un persona « aime » les 5 films les plus populaires d'un genre. Trois requêtes volontairement neutres sont posées avec et sans profil ; l'alignement est la part des 10 recommandations ayant le genre du persona.

| Persona | Sans profil | Avec profil | Gain |
|---|---|---|---|
| Animation | 0,00 | 0,13 | +0,13 |
| Science Fiction | 0,17 | 0,70 | +0,53 |
| Horror | 0,00 | 0,43 | +0,43 |
| Romance | 0,33 | 0,73 | +0,40 |
| Comedy | 0,30 | 0,43 | +0,13 |
| War | 0,00 | 0,37 | +0,37 |

**Gain moyen : +0,33.** La diversité des recommandations (distance cosinus moyenne entre résultats) baisse de 0,62 à 0,51 – 0,59 : c'est le compromis classique de la personnalisation (bulle de filtre).

![Effet du profil](docs/figures/eval_profile.png)

### 14.3 Poids du scoring

| W requête | W goût | Alignement au goût | Fidélité à la requête |
|---|---|---|---|
| 0,9 | 0,0 | 0,13 | 0,75 |
| 0,7 | 0,2 | 0,23 | 0,69 |
| 0,6 | 0,3 | 0,31 | 0,64 |
| **0,5** | **0,4** | 0,47 | 0,56 |
| 0,3 | 0,6 | 0,64 | 0,18 |

Entre (0,5 ; 0,4) et (0,3 ; 0,6), l'alignement gagne 0,17 mais la fidélité perd 0,38 : la requête est alors largement ignorée. (0,5 ; 0,4) est le dernier point avant cet effondrement ; il est retenu. Le test est volontairement sévère (profil d'un genre, requête d'un autre) : les valeurs de fidélité sont donc un minimum.

### 14.4 Clusters

![t-SNE](docs/figures/clusters_tsne.png)

Projection t-SNE (après PCA à 50 dimensions) des 4 798 films, colorés par genre.

### Limites de l'évaluation

19 requêtes seulement ; pertinence automatique et non humaine ; personas fondés sur la popularité (genres qui se recoupent, par exemple Animation et Comedy) ; qualité des explications du LLM non mesurée.

---

## 15. Sécurité

| Mesure | Détail |
|---|---|
| Mots de passe | Hachés avec bcrypt, jamais stockés en clair |
| Jetons | JWT HS256, expiration à 120 minutes, rôle inclus |
| Contrôle du rôle | Revérifié **en base** à chaque appel d'écriture admin (le jeton seul ne suffit pas) |
| CORS | Limité à `http://localhost:4200` |
| Secrets | `.env` exclu de Git ; `.env.example` fourni |
| XSS | Le texte généré par le LLM est affiché par segments, sans `innerHTML` |
| Validation | Schémas Pydantic côté API, validateurs côté formulaires |

### Points d'attention

- Définir une `SECRET_KEY` aléatoire (la valeur par défaut est publique).
- Changer ou supprimer les comptes de démonstration.
- Le jeton est conservé dans `localStorage` : exposé en cas de faille XSS (alternative : cookie `HttpOnly`).
- Pas de limitation de débit (*rate limiting*) sur la connexion ni sur les recommandations.
- Pas de rafraîchissement de jeton : l'utilisateur est déconnecté à l'expiration.
- Une clé Gemini publiée par erreur doit être **révoquée** immédiatement.

---

## 16. Tests

Des scripts de vérification manuelle se trouvent dans `backend/scripts/` (pas encore de suite automatisée) :

| Script | Vérifie |
|---|---|
| `test_retriever.py` | Recherche sémantique, filtres, requête par réalisateur |
| `test_profile.py` | Effet du profil (3 scénarios) |
| `test_llm.py` | Chaîne complète recommandation + explication |
| `test_named.py` | Détection du film nommé et liens factuels |
| `test_api.py` | API de bout en bout (authentification, rôles, CRUD, feedback, recommandations) |

```powershell
cd backend
python scripts\test_api.py
```

> `test_api.py` modifie la vraie base : il ajoute des likes au compte `demo` et crée puis supprime un film de test.

La suite automatisée (pytest et tests Angular) est prévue dans la [feuille de route](#19-feuille-de-route).

---

## 17. Dépannage

| Symptôme | Cause et solution |
|---|---|
| `&&` non reconnu dans PowerShell | Windows PowerShell 5.1 : enchaîner avec `;` ou lancer les commandes une par une |
| Activation du venv refusée | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `No module named 'app'` | uvicorn lancé hors du dossier `backend`. Faire `cd backend` |
| `ImportError: cannot import name ...` | Fichier vide ou non enregistré : vérifier son contenu |
| `FileNotFoundError` dans `prepare_data.py` | Les CSV TMDB ne sont pas dans `backend/data/` ou sont mal nommés |
| `chroma_db` introuvable | Exécuter `python scripts\build_index.py` |
| Bandeau « API injoignable » ou erreur CORS | Vérifier uvicorn sur le port 8000 ; l'origine autorisée est `http://localhost:4200` |
| `ng` non reconnu | `npm install -g @angular/cli`, puis rouvrir le terminal |
| `/auth/me` renvoie 401 dans Swagger | Cliquer sur **Authorize** et se connecter |
| Badge « Mode sans LLM » | Clé absente ou erreur : survoler le badge pour voir la raison. Après modification de `.env`, redémarrer uvicorn |
| Erreur 404 « model not found » (Gemini) | Le nom du modèle a changé : mettre à jour `GEMINI_MODEL` |
| Erreur `passlib` / `bcrypt` | `pip install "bcrypt==4.0.1"` |
| Avertissement `symlinks` de huggingface_hub | Sans gravité (Windows) : le cache occupe simplement un peu plus d'espace |
| Port 8000 ou 4200 occupé | Arrêter l'autre processus, ou `uvicorn ... --port 8001` / `ng serve --port 4201` (adapter CORS et `api-url.ts`) |
| Le terminal affiche `>>` après un collage | Du contenu de fichier a été collé dans le terminal : il faut l'enregistrer dans un fichier |

---

## 18. Limites connues

**Recommandation**
- **Anglais seulement** en pratique : le modèle par défaut perd plus de la moitié de sa précision en français. L'arabe n'est pas évalué.
- **Pas de détection du hors périmètre** : toute demande (même « quel temps fait-il ? ») renvoie les films les plus proches, sans dire « je ne sais pas ». Un seuil de similarité est à ajouter.
- **Un seul vecteur de goût** (moyenne) : des likes très différents (par exemple *Interstellar* et *Deadpool*) produisent un goût « moyen » qui ne représente aucun des deux.
- **Bulle de filtre** : la personnalisation réduit la diversité (voir évaluation).
- **Film nommé** détecté par règles, pas par analyse linguistique : il échoue sur « le film avec le rêve dans le rêve ».
- Les embeddings captent la **proximité de synopsis**, pas l'ambiance (une comédie romantique sur la fin du monde peut sortir pour un film de science-fiction).
- Le nom d'un réalisateur est un signal faible : la recherche est sémantique, pas exacte.

**LLM**
- Le prompt et les liens calculés limitent les hallucinations mais ne les excluent pas ; la fidélité des explications n'est pas mesurée.
- Dépendance à une API externe (disponibilité, quotas, nom du modèle).

**Technique**
- `GET /films` relit toute la collection à chaque appel (acceptable à 4 798 films, pas au-delà).
- Genre et pays sont filtrés après la recherche (sur-récupération) : un filtre très restrictif peut renvoyer moins de résultats que demandé.
- La conversation de l'assistant est conservée en mémoire côté navigateur (perdue au rechargement).
- Pas de posters : le dataset ne contient pas d'images (dégradés générés à la place).
- SQLite et ChromaDB locaux : pas de déploiement multi-instances.
- Aucun test automatisé.

---

## 19. Feuille de route

### Déjà réalisé

- [x] Nettoyage du dataset, embeddings, indexation ChromaDB
- [x] Recherche sémantique avec filtres
- [x] Profil de goût et scoring personnalisé
- [x] Explications par LLM avec liens factuels et mode de repli
- [x] API FastAPI : JWT, rôles, CRUD films, feedback, recommandations
- [x] Application Angular : catalogue, détail, assistant, administration
- [x] Évaluation et visualisation des clusters
- [ ] Rapport PDF

### Fonctionnalités planifiées

#### A. Connexion avec Google

- **Principe :** bouton « Se connecter avec Google » (Google Identity Services) dans Angular, qui obtient un *ID token* ; le frontend l'envoie à `POST /auth/google` ; FastAPI le vérifie (bibliothèque `google-auth`, `verify_oauth2_token`) puis retrouve ou crée l'utilisateur par e-mail et renvoie **notre propre JWT**. Le reste de l'application ne change pas.
- **Base de données :** colonnes `email` (unique), `google_id`, `avatar_url` ; `hashed_password` devient optionnel (comptes Google sans mot de passe).
- **Prérequis :** projet Google Cloud, écran de consentement OAuth, identifiant client OAuth de type « Application Web » avec l'origine `http://localhost:4200` ; variable `GOOGLE_CLIENT_ID`.
- **Points d'attention :** ne jamais faire confiance au token côté client sans vérification serveur ; fusionner un compte local et un compte Google de même e-mail uniquement si l'e-mail est vérifié par Google.
- **Effort estimé :** moyen (1 à 2 jours).

#### B. Réinitialisation du mot de passe

- **Principe :** `POST /auth/forgot-password` (e-mail) puis `POST /auth/reset-password` (jeton + nouveau mot de passe).
- **Sécurité :** réponse identique que l'e-mail existe ou non (pas d'énumération de comptes) ; jeton aléatoire (`secrets.token_urlsafe`), **stocké sous forme hachée**, à usage unique, valable 30 minutes ; limitation du nombre de demandes.
- **Base de données :** colonne `email` (obligatoire à l'inscription) et table `password_reset_tokens` (`user_id`, `token_hash`, `expires_at`, `used_at`).
- **Envoi d'e-mail :** SMTP (par exemple un compte avec mot de passe d'application) ou service transactionnel ; en développement, afficher simplement le lien dans la console.
- **Frontend :** pages `/forgot-password` et `/reset-password` (réutiliser `passwordsMatch`).
- **Remarque :** les comptes Google n'en ont pas besoin (la réinitialisation se fait chez Google).
- **Effort estimé :** moyen (1 à 2 jours).

#### C. Tableau de bord administrateur et gestion des utilisateurs

- **Gestion des utilisateurs :** liste paginée avec recherche, changement de rôle, activation / désactivation (`is_active`), suppression, réinitialisation du mot de passe. Garde-fous : un administrateur ne peut ni se rétrograder, ni se supprimer, et le dernier administrateur est protégé.
- **Endpoints envisagés :** `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/{id}`, `DELETE /admin/users/{id}`.
- **Statistiques :** nombre d'utilisateurs, de films, de feedbacks, ratio likes / dislikes, films les plus aimés, répartition des genres, nombre de recommandations par jour, **taux de repli sans LLM**, latence moyenne. Nécessite une table `reco_logs` (`user_id`, requête, filtres, source, latence, date).
- **Traçabilité :** journal d'audit des actions administrateur (qui, quoi, quand).
- **Frontend :** page `/admin/dashboard` avec cartes de chiffres et graphiques (Chart.js ou SVG), onglets Utilisateurs / Films / Statistiques.
- **Effort estimé :** élevé (3 à 5 jours).

---

## 20. Idées d'amélioration

La priorité tient compte de la valeur pour le projet NLP (qualité du pipeline, évaluation, originalité) et de l'effort.

| Idée | Pourquoi | Effort | Priorité |
|---|---|---|---|
| **Détection du hors périmètre** (seuil de similarité, réponse « je ne trouve rien de pertinent ») | Corrige une limite mesurable ; demandée dans d'autres projets du cahier des charges | Faible | Haute |
| **Diversification MMR** (*maximal marginal relevance*) | Réduit la bulle de filtre observée dans l'évaluation (ILD) | Faible | Haute |
| **Profil multi-intérêts** (regrouper les likes en k centroïdes) | Corrige le goût « moyen » (*Interstellar* + *Deadpool*) | Moyen | Haute |
| **Historique de conversations persistant** (table `conversations`) | Conversation conservée au rechargement et entre appareils | Moyen | Haute |
| **Livres et musiques** (Goodreads, Last.fm) | Couvre tout le périmètre du cahier des charges ; originalité | Élevé | Moyenne |
| **Recherche hybride** (BM25 + embeddings) et **re-ranking** par cross-encoder | Meilleure précision sur les noms propres (réalisateurs) | Moyen | Moyenne |
| **Posters** via l'API TMDB | Interface plus attrayante | Faible | Moyenne |
| **Sélection de langue / modèle multilingue** | Utilise le résultat de l'évaluation, ouvre au français | Moyen | Moyenne |
| **Évaluation de la fidélité des explications** (LLM juge ou relecture humaine) | Quantifie les hallucinations | Moyen | Moyenne |
| **Page `/clusters` interactive** (t-SNE avec survol) | Visualisation originale dans l'application | Moyen | Moyenne |
| **Tests automatisés** (pytest, tests Angular) et **CI GitHub Actions** | Qualité du dépôt, reproductibilité | Moyen | Moyenne |
| **Docker Compose** (API + frontend) | Installation en une commande | Moyen | Moyenne |
| **Liste « à voir plus tard »** et notes 1 à 5 étoiles | Signal de feedback plus riche | Faible | Basse |
| **Réponses en streaming** (SSE) | Affichage progressif des explications | Moyen | Basse |
| **Internationalisation** (FR / EN / AR avec écriture de droite à gauche) | Accessibilité | Moyen | Basse |
| **Suppression de compte et export des données** | Bonne pratique de protection des données | Faible | Basse |
| **Sécurité renforcée** : *rate limiting*, jetons de rafraîchissement, cookies `HttpOnly` | Durcissement avant déploiement | Moyen | Basse |
| **Déploiement** (API et frontend hébergés) | Démonstration en ligne | Moyen | Basse |

---

## 21. Structure du dépôt

```
culture-reco/
├── README.md
├── .gitignore
├── backend/
│   ├── app/
│   │   ├── main.py                  point d'entrée FastAPI (lifespan, CORS, routers)
│   │   ├── config.py                chemins, modèle, clés, JWT
│   │   ├── db/database.py           moteur SQLite et session
│   │   ├── models/
│   │   │   ├── db_models.py         tables User, Feedback
│   │   │   └── schemas.py           schémas Pydantic
│   │   ├── routers/                 auth, films, feedback, reco, deps
│   │   └── services/                retriever, profile, recommender, llm, catalog, security
│   ├── scripts/                     prepare_data, build_index, evaluate, scripts de test
│   ├── data/                        CSV (non versionnés)
│   ├── chroma_db/                   base vectorielle (non versionnée)
│   ├── requirements.txt
│   └── .env.example
├── frontend/                        application Angular + Tailwind (voir section 12)
└── docs/
    ├── evaluation_results.md        tableaux d'évaluation
    ├── evaluation_results.json
    ├── figures/                     eval_models, eval_profile, clusters_tsne
    └── screenshots/                 captures d'écran pour ce README
```

---

## 22. Conventions de contribution

- Branche principale : `main`.
- Messages de commit préfixés :

| Préfixe | Usage |
|---|---|
| `feat:` | nouvelle fonctionnalité |
| `fix:` | correction de bug |
| `style:` | interface, mise en forme |
| `docs:` | documentation |
| `refactor:` | réorganisation sans changement de comportement |
| `test:` | tests |
| `chore:` | maintenance, dépendances |

Exemple : `feat(reco): détection du film nommé`.

- Ne jamais versionner `.env`, `app.sqlite`, `chroma_db/`, les CSV, `node_modules/` ni `.venv/` (déjà dans `.gitignore`).
- Avant de pousser : vérifier avec `git status` qu'aucun fichier sensible n'est suivi.

---

## 23. Crédits et licence

### Auteurs

| Nom | Rôle |
|---|---|
| À COMPLÉTER | Développement |
| À COMPLÉTER (si binôme) | Développement |

Encadrement : Dr Riadh Bouslimi (NLP, Master DSSD) et Oumaima Hammami (Programmation Web Avancée 2).

### Données et technologies

- Données : [TMDB 5000 Movie Dataset](https://www.kaggle.com/datasets/tmdb/tmdb-movie-metadata) (Kaggle). Ce produit n'est ni approuvé ni certifié par TMDB.
- [sentence-transformers](https://www.sbert.net/), [ChromaDB](https://www.trychroma.com/), [FastAPI](https://fastapi.tiangolo.com/), [Angular](https://angular.dev/), [Tailwind CSS](https://tailwindcss.com/), [Google Gemini](https://ai.google.dev/).

### Licence

À définir (la licence MIT est un choix courant pour un projet académique). Les données TMDB restent soumises à leurs propres conditions d'utilisation.