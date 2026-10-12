# ADR-002 — API MMC, identité et frontières de confiance

**Statut : retenue pour la conception ; validité technique à confirmer par PoC.**  
**Date : 12 octobre 2026.**

## Choix d'architecture

- Un **monorepo**, un **MMC Core modulaire** (TypeScript, NestJS comme framework proposé), une application Medusa v2 non modifiée en amont, et un **point d'entrée public contrôlé (MMC API/BFF)**.
- Les applications web/PWA/iOS/Android parlent à **MMC API** ; elles ne connaissent aucun jeton secret Medusa ni les endpoints d'administration.
- **Medusa Store et Admin ne sont pas directement accessibles depuis Internet**. Medusa est accessible seulement au travers des processus/backend MMC autorisés et des réseaux privés. Si une extension Medusa publie des routes HTTP, sécuriser aussi ces routes.
- L'API publique est le **seul plan d'exposition** du catalogue filtré et des commandes. Ne jamais considérer que la simple dissimulation en UI suffit.
- L'administration MMC utilise les mêmes services et un système RBAC/ABAC explicite ; Medusa Admin natif réservé aux opérations techniques exceptionnelles et accès restreint.
- Périmètre initial d'exploitation : un déploiement modulaire, pas une constellation de microservices. Pas de communication directe client ↔ Medusa.

## Source d'autorité

| Information | Autorité | Références |
|---|---|---|
| Identité et droits client/personnel | Service Identity MMC | mapping sécurisé vers customer/account Medusa |
| Produits, variantes, prix, panier et commandes | Medusa | IDs stockés par MMC dans ses propres dossiers |
| Publication **commerciale** de variante | MMC Availability | décision active/inactive et mode de vente |
| Devis opérationnel, réparations, SAV, reprises | MMC Core | clés métiers MMC et éventuels IDs de commande Medusa |
| Messages et pièces jointes | MMC Messaging | conversation unique liée au sujet client |
| Statut d'encaissement | Medusa + confirmation prestataire/agent habilité | ledger d'événements, rapprochement et idempotence |

**Interdit :** écrire depuis MMC Core dans les tables internes de Medusa ; la liaison utilise des API, des workflows et des extensions officielles documentées.

## Identité et connexion V1

1. Un compte client MMC canonique ; champs email et téléphone conservés séparément avec états de vérification.
2. Deux accès prévus : **email avec mot de passe sécurisé + récupération par email** ; **connexion par code SMS pour numéro vérifié**. Le prestataire SMS doit être validé avant lancement. L'authentification par code email peut être ajoutée si elle améliore l'expérience.
3. Vérification de possession des coordonnées avant leur activation ; normalisation du téléphone au format E.164.
4. Session web via cookie Secure/HttpOnly/SameSite adapté et protection CSRF ; natif via authentification sécurisée adaptée, jetons courts et renouvellement révoquable, stockage dans keystore/keychain.
5. Personnel : authentification renforcée (MFA obligatoire pour rôles sensibles) ; rôles et périmètres attribués côté serveur ; journal d'audit.
6. Liaison univoque identity MMC ↔ customer Medusa : opérations idempotentes, contraintes d'unicité, synchronisation testée. Les capacités exactes du module Medusa Auth restent à valider en PoC.
7. Suppression de compte demandable depuis iOS/Android et depuis le site ; effacer les données non nécessaires et documenter les conservations légitimes.

## Protection des frontières

- Autorisation du propriétaire de chaque commande, réparation, devis, avis, fichier, message ; protection contre IDOR.
- La clé Medusa « publishable » n'est **pas une autorisation** d'accès aux données privées et ne doit pas contourner nos règles commerciales. Renvoyer au client uniquement les champs utiles.
- Authentifier WebSocket à la connexion **et à chaque événement métier**, avec revérification des droits au téléchargement.
- URL de médias courte durée et liée à l'utilisateur autorisé ; jamais de pièces jointes en accès anonyme permanent.
- Rate-limits, quotas, vérification MIME et taille, analyse antivirus lors de l'upload, journalisation, supervision, sauvegardes.
- Fail-closed pour création de commande, vérification des droits et validation d'achat si MMC Core indisponible ; ne pas bloquer l'affichage des historiques déjà sécurisés sans raison.
- Traçage par correlation_id, sans loguer secrets, OTP, documents privés ou texte complet des messages.

## Contrats et validations

- Contrats OpenAPI versionnés pour HTTP, schémas versionnés pour événements.
- Test direct-vers-Medusa : aucun client externe ne doit pouvoir contourner l'API MMC, même avec une clé publique.
- Test accès croisé : Client A ne peut ni lire, ni deviner, ni envoyer, ni télécharger une ressource du client B.
- Test mapping : un seul compte client sur web, PWA, iOS et Android ; une seule conversation générale.
- Test révocation : changement de rôle/personnel ou fermeture de compte invalide les accès concernés.

## Sources d'ingénierie

- Medusa Store API et clé publiée : https://docs.medusajs.com/api/store
- Clés API / sales channels : https://docs.medusajs.com/resources/storefront-development/publishable-api-keys
- OWASP ASVS : https://owasp.org/www-project-application-security-verification-standard/
- Google Play, suppression du compte : https://support.google.com/googleplay/android-developer/answer/18258653

**PoC critique :** démontrer la faisabilité du BFF privé, des hooks de validation Medusa et du mapping d'identité AVANT d'industrialiser.
