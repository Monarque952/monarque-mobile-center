# Gouvernance GitHub et CI

**Statut : règle de travail active pour le dépôt.**

## Baseline actuelle

Les décisions stratégiques les plus récentes priment sur le cadrage historique : le premier lancement vise les services techniques à Lubumbashi. Le commerce, Kolwezi et les applications natives iOS/Android restent dans la trajectoire globale mais ne doivent pas bloquer le socle initial sans décision nouvelle.

## Règles de branche

- `main` est une branche de livraison protégée ; aucune poussée directe ni force-push.
- Toute modification passe par une PR liée à une issue.
- Branches courtes : `docs/`, `feature/`, `poc/`, `fix/` ou `security/`, suivies de l'identifiant d'issue.
- Une PR doit rester petite, vérifiable et couvrir un seul objectif.
- Une branche fusionnée est supprimée automatiquement ; une branche historique ne l'est qu'après vérification explicite de sa valeur.
- Une PR ne peut être fusionnée qu'avec le check obligatoire `CI / gate` au vert et toutes les conversations résolues. Une revue externe n'est pas obligatoire pour ce dépôt individuel ; l'auteur reste responsable de sa propre revue de sécurité et de ses preuves.

## CI obligatoire

La CI doit toujours publier un check stable, même pour une modification documentaire. Elle commence par la validation des fichiers obligatoires, des liens locaux et des erreurs d'espacement. Dès que du code existe, elle sera étendue au formatage, lint, typecheck, tests unitaires, intégration, contrats, build, migrations et tests négatifs de sécurité.

Les actions tierces sont épinglées sur des SHA. Les permissions sont minimales. Les secrets ne sont jamais écrits dans le dépôt ni dans les logs.

## Gates avant fusion

Une PR qui touche l'authentification, les autorisations, les paiements, les fichiers, les migrations, les contrats ou les frontières Medusa exige une preuve positive et négative correspondante. Une CI verte ne transforme pas une décision ouverte en décision validée.

La production aura des environnements GitHub protégés, des approbations explicites et des déploiements séparés du workflow de validation.
