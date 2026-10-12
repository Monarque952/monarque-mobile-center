# Périmètre fonctionnel — V1

**Statut : cadrage validé par le porteur du projet ; détails opérationnels restant à spécifier.**  
Date : 12 octobre 2026.

## 1. Mission

MonarQue Mobile Center (MMC) commercialise des équipements électroniques et rend des services techniques. La plateforme n'est **ni une marketplace entre clients**, ni un outil de gestion d'entrepôt.

Le service démarre à **Kolwezi et Lubumbashi (RDC)** et doit être disponible sur : (1) site web responsive, (2) PWA installable, (3) iOS natif, (4) Android natif. Une administration web sert l'équipe MMC.

Identité UI déjà retenue : blanc dominant, violet et accent magenta ; minimalisme et interfaces sobres, sans effets superflus.

## 2. Principes obligatoires

### 2.1 Aucun stock

- MMC ne comptabilise **aucun stock**, aucune quantité disponible, aucune entrée/sortie d'inventaire, aucun dépôt, aucun réapprovisionnement, aucune réservation de stock.
- Les quantités des *lignes de commande* sont permises pour facturer plusieurs unités. **Cela n'est pas de la gestion de stock.**
- Les fournisseurs ne disposent d'aucun compte ni d'un fichier de gestion fournisseur en V1. L'équipe vérifie les disponibilités auprès des partenaires hors système.
- La variante peut être **commercialement active ou inactive**. L'état inactif exclut l'article du catalogue public et empêche toute nouvelle commande ; il ne détruit pas son historique.
- À la publication et à chaque tentative d'achat, tenir compte du statut de commercialisation. La disponibilité n'est pas une garantie automatique de disponibilité physique chez le partenaire.

### 2.2 Messagerie strictement privée

- **Une conversation générale par client** avec l'équipe MMC.
- Aucun client ne peut contacter, rechercher ou lire un autre client via cette fonction.
- Seuls les agents internes autorisés peuvent lire/répondre selon les permissions définies.
- Formats prévus : texte, images, documents, notes vocales. Pièces jointes contrôlées (type, taille, sécurité, accès privé).
- Possibilité de faire référence à une commande, réparation, devis ou réclamation dans la conversation, sans en créer une deuxième.

### 2.3 Contrôle du code et des dépendances

- **Medusa v2** fournit les fonctions commerciales standard ; son code source amont reste inchangé.
- **MMC Core** porte exclusivement la logique métier et les modules spécifiques, développés par MMC.
- Les personnalisations Medusa doivent passer par des points d'extension supportés (modules, workflows, plugins, routes, hooks) ou par une API externe ; pas de fork ni de patch dans les dépendances.
- Le recours à des bibliothèques open source ne signifie pas que leurs codes deviennent la propriété de MMC ; conserver les licences et notices nécessaires.

## 3. Catalogue et vente

Catégories incluses :
- smartphones neufs ;
- smartphones d'occasion / reconditionnés ;
- tablettes et ordinateurs ;
- accessoires ;
- pièces détachées.

Fonctions incluses :
- fiches détaillées, images et variantes (modèle, capacité, couleur, état selon catégorie) ;
- recherche, filtres et présentation responsive ;
- prix et affichages **USD et CDF** ; politique de conversion à définir ;
- promotions et codes de réduction ;
- avis et évaluations (politique de vérification/modération à définir) ;
- parcours hybrides selon le produit/service : commande directe, confirmation MMC, devis ;
- suivi des commandes, justificatifs, paiement en ligne et à la remise ;
- retrait, livraison et expédition selon région (tarifs et zones détaillées à définir) ;
- notifications de changement d'état.

**Produit désactivé** : il n'apparaît pas dans les résultats publics ni les listes ; un ancien lien ne permet pas d'achat. Son historique reste accessible aux acteurs habilités.

## 4. Prestations techniques

Services inclus : réparation, maintenance, déverrouillage légal et autorisé, autres prestations techniques.

Dossier de réparation : demande, appareil concerné, diagnostic, devis, décision du client, intervention, contrôle, restitution, historique, notifications et documents associés.

Autres cas métiers :
- demande de devis personnalisé ;
- garantie et SAV ;
- reprise / échange d'ancien appareil sur dossier individuel, **sans réintroduire de suivi d'inventaire** ;
- réclamations et échanges avec l'équipe MMC.

Les données de propriété/légitimité nécessaires au déverrouillage ainsi que les politiques de conservation des documents restent à formaliser.

## 5. Identité, équipe et confidentialité

L'accès client doit couvrir email et téléphone, avec plusieurs modes de connexion ; les mécanismes précis (OTP, mot de passe, passkey éventuelle) sont à décider.

Rôles fonctionnels : super administrateur, administrateur, support, ventes, technicien, livreur.

Permissions : moindre privilège, contrôle côté serveur sur chaque ressource et chaque action, traçabilité des changements sensibles. Un livreur ne reçoit que les données nécessaires à sa livraison ; un technicien n'accède pas automatiquement aux informations financières.

## 6. Notifications et plateformes

- Site web et PWA : mêmes données métier, expérience responsive et installation PWA adaptée aux navigateurs compatibles.
- iOS natif : expérience SwiftUI proposée, avec navigation et notifications adaptées.
- Android natif : expérience Kotlin / Jetpack Compose proposée.
- Notifications push, quand la plateforme et le consentement le permettent, avec solution de repli dans le centre de notifications interne ou par un canal autorisé.

## 7. Explicitement hors périmètre V1

- Gestion physique ou comptable d'un stock.
- Portail, compte ou annuaire opérationnel de fournisseurs.
- Messagerie entre clients.
- Marketplace de vendeurs tiers.
- Comptabilité/ERP généraliste non indispensable à la vente MMC.
- Modifications du code source de Medusa.

## 8. Règles encore ouvertes

Voir [Décisions ouvertes](decisions-ouvertes.md). Aucun prestataire de paiement, taux de conversion, tarif de livraison, politique de retour ou méthode exacte d'authentification n'est considéré choisi à ce stade.
