# Programme de preuve de faisabilité — Medusa v2 + MMC Core

**Statut : prêt à être confié à l'implémentation, non exécuté.**
Objectif : démontrer les risques d'intégration majeurs AVANT la construction massive des écrans.

## POC-01 — Commerce sans stock, disponibilité réelle MMC

**Démonstration :**
1. Installer Medusa v2 à partir d'une dépendance verrouillée, sans changer son source.
2. Créer deux produits, chacun avec variantes `manage_inventory: false`.
3. Associer les politiques MMC `ACTIVE` / `INACTIVE`, `CONFIRMATION` par défaut.
4. Exposer les produits **uniquement via MMC API**. Tester liste, recherche, fiche, ancien lien.
5. Intercepter les ajouts et finalisations via workflow/hook officiel, avec fail-closed.
6. Bloquer toute requête client directe vers Medusa (réseau/firewall/proxy).
7. Tester deux navigateurs/clients, changement d'état au milieu d'un checkout, requêtes parallèles, panne MMC.
8. Conserver l'historique des commandes déjà validées après masquage.

**Succès :** aucune finalisation de nouvel achat d'une variante désactivée via UI ou API, aucune « quantité en stock MMC » stockée ni manipulée.

**Échec :** si un chemin public peut contourner le contrôle, ne pas déclarer le PoC concluant, revoir l'architecture BFF/hook au lieu de patcher Medusa.

## POC-02 — Identité et autorisations inter-applications

1. Un compte MMC et un customer Medusa liés sans collision.
2. Connexion web/PWA et un client de test HTTP simulant le mobile.
3. Ownership sur commandes, conversation, devis ; rôles/support.
4. Tentatives d'accès croisé par IDs et URLs signées ; révocation en cours de session.
5. Impossibilité de créer une seconde conversation par client.
6. Authentification agent sécurisée ; preuve d'absence de partage de secrets client dans Medusa.

**Succès :** droits serveur prouvés avec tests positifs et négatifs ; une identité canonique sans doublons.

## POC-03 — Modes de vente / paiement

1. CONFIRMATION : soumission → vérification MMC → offre v1 → acceptation → commande.
2. DIRECT : choix explicite produit → panier → contrôle statut/prix → commande.
3. QUOTE_ONLY : devis → offre versionnée → acceptation → commande.
4. Simulation fiable de paiement : `PENDING` ≠ `PAID`, webhook dupliqué ignoré.
5. Paiement à la remise : en attente jusqu'à confirmation de l'agent.
6. Prix USD et CDF par saisie explicite, devis dans une seule devise de règlement.

**Succès :** impossibilité d'encaisser une ancienne offre ou de générer deux écritures sur événements répétés.

**Limite :** la validation du **paiement réel en ligne** ne peut pas être attestée sans prestataire contracté et accès sandbox/production.

## POC-04 — Conversation client–MMC

1. Client A et B, agent support S, technicien T.
2. A envoie texte, image, PDF et vocal dans un seul fil ; S répond.
3. B tente API/WS/fichiers de A : refus.
4. T essaie lire le fil : refus, sauf délégation validée explicitement.
5. Reconnexion et rejouage de message sans duplication ; upload non scanné inaccessible.

**Succès :** une conversation par client, accès transversal impossible, médias privés.

## POC-05 — Test de compatibilité / upgrade Medusa

1. Toute personnalisation MMC réside dans notre code.
2. Version officielle Medusa épinglée, fichier lock et licence contrôlés.
3. Tester compilation, workflows, hooks, API et migrations sur version ciblée.
4. Préparer une procédure de mise à niveau dans un environnement isolé.
5. Ne jamais éditer ni contourner le code source du package.

## Exigences transversales pour les PoC

- Docker/Compose local reproductible si possible, secrets simulés hors Git.
- Tests automatisés exécutables sans vrai PSP et sans données personnelles.
- Une PR par PoC avec description, commandes, sorties réelles, limites, critères atteints/manqués.
- Aucune conclusion « validé » sans logs, tests, captures d'API ou preuve reproductible.
- Corriger les documents si un comportement réel de Medusa contredit une hypothèse de conception.

## Conditions de passage à la construction des fonctionnalités

Les PoC 01–04 réussissent, la stratégie d'identité et d'exposition des API est revue, et les décisions bloquantes pour les paiements/communications sont prises. L'absence d'un PSP réel n'interdit pas les prototypes, mais interdit toute déclaration de paiement en ligne V1 prêt à lancer.

Documentation :
- https://docs.medusajs.com/resources/recipes/erp
- https://docs.medusajs.com/resources/commerce-modules/product/variant-inventory
- https://docs.medusajs.com/resources/references/payment/provider
