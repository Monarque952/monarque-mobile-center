# ADR-001 — Medusa v2 pour le commerce, MMC Core pour le métier spécifique

- **Date :** 12 octobre 2026
- **Statut :** acceptée sur le principe ; détails d'intégration à éprouver
- **Portée :** toutes les applications MMC V1

## Contexte

MMC vend des téléphones, accessoires et équipements tout en assurant réparations, déverrouillage, reprises, SAV, devis et assistance. L'entreprise ne souhaite **aucun inventaire/stock à gérer** et ne possède pas de portail fournisseur. Le client communique seulement avec l'équipe MMC, jamais avec les autres clients.

Deux options ont été évaluées : (A) réécrire intégralement un moteur commercial propriétaire ; (B) employer Medusa pour le commerce et concentrer le développement propriétaire sur les particularités MMC.

## Décision

**Retenir l'option B : Medusa v2 + MMC Core propriétaire.**

- Medusa reste responsable des concepts commerciaux standards (produits/variantes, paniers, prix, promotions, commandes, coordination de paiements et livraison lorsque les modules conviennent).
- MMC Core pilote les règles de disponibilité, modes de commande, réparations, devis spécialisés, reprises, garanties, SAV, messagerie et leurs autorisations spécifiques.
- Les clients web/PWA/iOS/Android partagent les mêmes API et données métier, avec des interfaces propres à chaque plateforme.
- **Le code source amont de Medusa est intouchable.** Ne pas forker, patcher `node_modules`, éditer le source de la dépendance, ni recopier ses fonctionnalités standards à des fins de personnalisation.
- Si une adaptation de Medusa est nécessaire, utiliser les **extensions officielles** (modules, workflows, hooks, plugins, routes) dans des fichiers **propriétaires identifiables** ; ou un service MMC Core distinct relié par API/événements. Le mécanisme exact sera tranché après un PoC.
- Les bibliothèques tierces restent sous leurs licences d'origine ; « MMC Core propriétaire » désigne le code métier écrit par MMC, pas l'ensemble des dépendances.

## Frontières d'autorité des données

| Domaine | Source d'autorité envisagée | Remarque |
|---|---|---|
| Produit, variantes, paniers, commandes, promotions | Medusa | Ne pas recréer les tables métiers sans justification |
| Disponibilité commerciale par variante | MMC Core | Vérifiée aussi côté serveur à la commande |
| Devis métier / réparations / reprises / SAV | MMC Core | Références vers les commandes Medusa |
| Messages, pièces jointes, conversations | MMC Core | Conversation unique par client, ACL strictes |
| Paiement commercial | Medusa + prestataire | La vérité du paiement vient de la confirmation fiable du prestataire |
| Identité et sessions inter-plateformes | **À arbitrer** | Éviter comptes divergents Medusa/MMC ; définir un schéma de liaison |
| Notifications et journal d'audit | **À architecturer** | Événements normalisés et gestion d'accès |

Aucune écriture directe depuis MMC Core dans les tables internes Medusa ; privilégier API/points d'extension officiels. Les bases physiques, la stratégie d'authentification et l'orchestration des transactions inter-modules sont à préciser.

## Politique explicite : pas d'inventaire

- Désactiver la gestion du stock dans les variantes concernées.
- Ne créer aucune table/écran/processus d'inventaire MMC.
- Associer à chaque variante un **état de commercialisation** (active/inactive) géré par MMC, sans assimiler cet état à une quantité.
- Contrôler cet état aux frontières critiques : lecture publique, ajout/mise à jour panier et surtout **validation avant paiement/commande**. Un PoC doit démontrer qu'aucun client ne peut contourner cette règle via l'API Medusa non personnalisée.
- Les quantités commandées reflètent l'acte d'achat, pas une donnée de stock.
- Les produits rendus invisibles restent référencés dans l'historique transactionnel.

## Sécurité et cohérence

- Autorisation côté serveur et séparation par identité client sur toutes les APIs/événements WebSocket/fichiers.
- Opérations monétaires idempotentes ; vérifier les signatures des notifications du prestataire ; réconcilier les états.
- Journaux d'audit sur les changements de prix, statut commercial, devis, commandes, remboursements, messages sensibles et permissions.
- Ne jamais exposer les secrets ou les informations fournisseur à l'interface publique.
- Pour le premier lancement, utiliser un cycle de production contrôlée avec sauvegardes et exercice de restauration avant ouverture publique ; après ouverture, séparer obligatoirement développement, préproduction et production pour toute mise à jour.
- Réduire le couplage entre MMC Core et les représentations internes de Medusa par des contrats API stables, des événements documentés et des tests de compatibilité.

## Solutions envisagées, non encore validées

- Web/PWA : Next.js + TypeScript ;
- iOS : Swift + SwiftUI ;
- Android : Kotlin + Jetpack Compose ;
- MMC Core : TypeScript, potentiellement NestJS ;
- PostgreSQL ; Redis lorsque nécessaire ; stockage privé de médias ;
- Documentation d'interfaces : OpenAPI, schémas d'événements versionnés.

Les choix d'outils, versions, licences exactes et topologie d'hébergement feront l'objet d'une revue technique.

## Risques et preuves attendues avant code généralisé

1. **Blocage disponibilité** : PoC produit/variante désactivé(e), ajouté(e) au panier puis refusé(e) côté checkout, sans modifier Medusa.
2. **Identité fédérée** : le même utilisateur retrouve ses commandes Medusa et sa conversation MMC, sans perte d'ACL.
3. **Commerce hybride** : flux confirmation MMC avant encaissement testé de bout en bout.
4. **Paiements locaux** : prestataire RDC réellement contractualisable et prenant en charge les devises/moyens choisis.
5. **Migrations Medusa** : upgrade d'une version mineure compatible sans édition du code source ni rupture de contrat.

Si un PoC échoue, documenter l'écart et proposer un arbitrage. **Ne pas contourner par un fork silencieux.**

## Sources officielles

- https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules
- https://docs.medusajs.com/learn/fundamentals/modules
- https://docs.medusajs.com/learn/fundamentals/plugins
- https://docs.medusajs.com/learn/fundamentals/workflows
