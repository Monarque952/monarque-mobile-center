# AGENTS.md — Règles de contribution pour Codex et collaborateurs

Ces règles s'appliquent à la racine du dépôt **MonarQue Mobile Center**.

## Lecture obligatoire avant tout développement

1. `README.md`
2. `docs/00-cadrage/perimetre-v1.md`
3. `docs/00-cadrage/exigences-v1.md`
4. `docs/00-cadrage/decisions-ouvertes.md`
5. `docs/01-architecture/ADR-001-medusa-mmc-core.md`
6. `docs/01-architecture/ADR-002-bff-securite-et-identite.md`
7. `docs/01-architecture/ADR-003-disponibilite-commandes.md`
8. `docs/01-architecture/ADR-004-prix-paiement-et-monnaies.md`
9. `docs/02-execution/poc-socle-technique-v1.md`

## Contraintes impératives

- **Aucun stock MMC** : aucune quantité disponible, inventaire, dépôt, réservation ni mouvement. `purchase_quantity` sur commande autorisé. Variantes Medusa `manage_inventory: false`.
- **Masquage et blocage** : une variante commerciale inactive ne peut être achetée ou servie comme disponible par API, y compris depuis un panier sauvegardé ; les historiques restent.
- **Messagerie client ↔ personnel MMC exclusivement**, une conversation par client ; aucun contact entre clients. ACL côté serveur pour messages, WebSocket, documents et médias.
- **Medusa v2 officiel, source jamais modifié** : aucune édition directe de dépendance, aucun fork, aucun patch package ; extensions officielles et code propriétaire séparé.
- **MMC API est l'unique interface publique** des données métiers. Aucune API Medusa interne ni route admin ne doit être accessible aux clients Internet.
- **Même logique métier** pour site web, PWA, iOS natif et Android natif. Interdiction de prendre une UI comme source de vérité sur les droits, paiements ou prix.
- Prix USD et CDF explicitement saisis, pas de conversion automatique cachée ; snapshot de devise/montant sur chaque transaction.
- Paiements réels non déployés avant prestataire dûment validé ; aucune fausse confirmation d'encaissement.
- Pas de fournisseur en base, compte fournisseur ou portail fournisseur en V1.

## Méthode de travail

1. Lire l'issue et la documentation du domaine avant modification.
2. Si une décision est réellement ouverte, documenter l'hypothèse/test et ne pas déployer silencieusement un comportement financier, légal ou lié à la confidentialité.
3. Implémenter un changement minimal vérifiable, avec tests positifs ET négatifs ; ne pas ajouter de frameworks ou services sans justification.
4. Pinner et vérifier les dépendances ; garder tous les secrets et vraies données client hors du dépôt.
5. Ne pas déclarer un test « passé » sans l'avoir exécuté. Inclure commandes, résultats et limites.
6. Ne pas modifier la documentation du périmètre validé pour faire paraître la feature terminée.
7. Ne pas ignorer les tests de checkout, paiements, identité et messagerie, même pour une démonstration.
8. Pour les changements API, mettre à jour contrats, migrations et tests associés.
9. Préférer PR petites et explicites ; faire une revue de sécurité avant fusion du code critique.

## Conditions de fin de tâche

Une tâche est terminée seulement si :
- le code correspondant existe, compile, passe les tests annoncés ;
- les exigences métier et sécurité concernées ont des preuves ;
- l'intégration Medusa n'altère pas son code source ;
- les migrations / contrats / documentation ont été actualisés ;
- les limitations subsistantes sont énoncées sans maquillage.

Si un critère n'est pas atteint, conserver la tâche ouverte et décrire précisément le blocage.

Ce dépôt démarre par de la documentation. Aucun code applicatif n'est implicitement existant ou validé.
