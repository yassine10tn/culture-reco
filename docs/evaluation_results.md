# Resultats d'evaluation

Genere le 2026-12-12 18:30

## 1. Comparaison des modeles d'embedding

19 requetes, pertinence jugee automatiquement sur les metadonnees. Precision@5 = part des 5 premiers resultats pertinents ; Hit@1 = le premier resultat est pertinent.

| Modele | Langue | Precision@5 | Hit@1 | Latence (ms) |
|---|---|---|---|---|
| MiniLM-L6 (EN) | EN | 0.779 | 0.842 | 7 |
| MiniLM-L6 (EN) | FR | 0.400 | 0.316 | 8 |
| MiniLM-L12 (multilingue) | EN | 0.695 | 0.632 | 12 |
| MiniLM-L12 (multilingue) | FR | 0.632 | 0.842 | 11 |

### Detail par requete (Precision@5)

| Id | Requete (EN) | Critere | MiniLM-L6 (EN) EN | MiniLM-L6 (EN) FR | MiniLM-L12 (multilingue) EN | MiniLM-L12 (multilingue) FR |
|---|---|---|---|---|---|---|
| Q01 | a mind-bending sci-fi movie with a twist ending | genre Science Fiction | 0.8 | 0.2 | 0.8 | 0.8 |
| Q02 | a feel-good comedy to watch with friends | genre Comedy | 1.0 | 0.6 | 1.0 | 0.8 |
| Q03 | movies by Christopher Nolan | realisateur Christopher Nolan | 0.6 | 0.4 | 0.0 | 0.0 |
| Q04 | a dark psychological thriller | genre Thriller | 0.8 | 0.8 | 1.0 | 1.0 |
| Q05 | an animated adventure for the whole family | genre Animation | 0.8 | 0.0 | 0.8 | 0.2 |
| Q06 | a war movie about World War II | genre War | 0.6 | 0.6 | 0.8 | 0.8 |
| Q07 | a romantic love story | genre Romance | 1.0 | 0.6 | 0.8 | 0.8 |
| Q08 | zombie apocalypse survival | texte contient zombie | 1.0 | 0.8 | 1.0 | 1.0 |
| Q09 | a heist movie with a clever crew of thieves | texte contient heist/robbery | 1.0 | 0.0 | 0.6 | 0.8 |
| Q10 | space exploration and astronauts | texte contient space/astronaut | 1.0 | 0.8 | 0.8 | 0.8 |
| Q11 | a western with gunfighters in the old west | genre Western | 1.0 | 0.2 | 1.0 | 1.0 |
| Q12 | a horror movie with ghosts and a haunted house | genre Horror | 0.6 | 0.0 | 1.0 | 1.0 |
| Q13 | a superhero team saves the world | texte contient superhero/super hero | 1.0 | 0.2 | 1.0 | 0.8 |
| Q14 | a documentary about music | genre Documentary | 0.4 | 0.0 | 0.2 | 0.2 |
| Q15 | a historical drama about a king | genre History | 0.4 | 0.4 | 0.4 | 0.4 |
| Q16 | a musical with singing and dancing | genre Music | 0.8 | 0.6 | 0.8 | 0.4 |
| Q17 | a crime story about the mafia | texte contient mafia/mobster | 1.0 | 0.6 | 0.8 | 0.8 |
| Q18 | movies directed by Quentin Tarantino | realisateur Quentin Tarantino | 0.2 | 0.2 | 0.2 | 0.2 |
| Q19 | movies directed by Steven Spielberg | realisateur Steven Spielberg | 0.8 | 0.6 | 0.2 | 0.2 |

## 2. Effet du profil utilisateur

Persona = 5 films les plus populaires d'un genre, simules comme 'aimes'. Requetes volontairement neutres : ['a great movie to watch tonight', 'something exciting and memorable', 'a story that will stay with me']. Alignement = part des 10 recommandations ayant le genre du persona. ILD = diversite (distance cosinus moyenne entre recommandations).

| Persona | Films aimes | Alignement sans profil | Alignement avec profil | Gain | ILD sans | ILD avec |
|---|---|---|---|---|---|---|
| Animation | Minions, Big Hero 6, Frozen... | 0.00 | 0.13 | +0.13 | 0.62 | 0.58 |
| Science Fiction | Interstellar, Guardians of the Galaxy, Mad Max: Fury Road... | 0.17 | 0.70 | +0.53 | 0.62 | 0.57 |
| Horror | It Follows, Alien, Psycho... | 0.00 | 0.43 | +0.43 | 0.62 | 0.51 |
| Romance | Forrest Gump, Twilight, Maleficent... | 0.33 | 0.73 | +0.40 | 0.62 | 0.56 |
| Comedy | Minions, Deadpool, Big Hero 6... | 0.30 | 0.43 | +0.13 | 0.62 | 0.58 |
| War | The Imitation Game, Fury, Schindler's List... | 0.00 | 0.37 | +0.37 | 0.62 | 0.59 |

**Gain moyen d'alignement : +0.33**

## 3. Choix des poids du scoring

Score = W_QUERY x sim(requete) + W_TASTE x sim(gout) + 0.1 x popularite. Alignement au gout (requetes neutres) contre fidelite a la requete (Precision@5 sur des requetes specifiques, avec un profil d'un autre genre).

| W_QUERY | W_TASTE | Alignement au gout | Fidelite a la requete |
|---|---|---|---|
| 0.9 | 0.0 | 0.13 | 0.75 |
| 0.7 | 0.2 | 0.23 | 0.69 |
| 0.6 | 0.3 | 0.31 | 0.64 |
| 0.5 | 0.4 | 0.47 | 0.56 |
| 0.3 | 0.6 | 0.64 | 0.18 |

Choix retenu : W_QUERY = 0.5, W_TASTE = 0.4 (compromis).
