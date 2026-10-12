# Inventaire des interfaces et navigation V1

**Statut : architecture d'information retenue, maquettes NON réalisées.**  
La liste correspond aux fonctionnalités validées. Une « interface » peut être un écran, une feuille, un état de parcours ou un dialogue accessible selon contexte. Le même parcours est adapté sur web/PWA/iOS/Android, sans copier automatiquement les composants visuels.

## Navigation publique et cliente

Navigation principale mobile proposée (maximum cinq destinations) :
`Accueil` · `Catalogue` · `Services` · `Messages` · `Compte`.

Le panier reste un raccourci contextuel accessible depuis l'en-tête/produit ; demandes et commandes depuis le compte. La recherche est visible sur l'accueil et le catalogue.

### 01 — Découverte / achat

| ID | Vue | Scénarios |
|---|---|---|
| C01 | Splash / démarrage natif | Chargement, erreurs réseau, mise à jour obligatoire éventuelle |
| C02 | Accueil | Promotions, catégories, mises en avant MMC |
| C03 | Catalogue | Catégories, recherche, tri, filtres, états vides |
| C04 | Résultats recherche | Requêtes, suggestions, aucun résultat |
| C05 | Liste par catégorie | Téléphones, tablettes, ordinateurs, accessoires, pièces |
| C06 | Fiche produit | Galerie, état, variantes, garanties, USD/CDF, achat selon mode |
| C07 | Sélecteur variante | Capacité, couleur, état, prix, validation de disponibilité commerciale |
| C08 | Panier | Quantités commandées, retrait, recalcul |
| C09 | Vérification panier | Produit désactivé, changement de prix, action corrective |
| C10 | Adresse et coordonnées | Sélection/ajout pour livraison |
| C11 | Mode de réception | Retrait, livraison, expédition suivant zone |
| C12 | Récapitulatif | Montants, devise, conditions, consentement |
| C13 | Choix paiement | En ligne ou à la remise selon admissibilité |
| C14 | Statut paiement | En attente, confirmé, échec, relance sûre |
| C15 | Commande soumise à MMC | Confirmation attendue, détail, suivi |
| C16 | Offre MMC | Détails, version, échéance, acceptation/refus |
| C17 | Demande de devis produit | Modèle, besoin, fichiers, soumission |
| C18 | Commande confirmée | Référence, actions et suivi |
| C19 | Mes commandes | Liste, filtres et états |
| C20 | Détail commande | Facture/reçu, paiement, événements, SAV |
| C21 | Suivi livraison/retrait | Statut, référence et éventuelle preuve de remise |
| C22 | Avis client | Note, texte et modération |

### 02 — Services

| ID | Vue | Scénarios |
|---|---|---|
| S01 | Accueil services | Réparation, maintenance, déverrouillage, autres prestations |
| S02 | Détail service | Modalités, conditions et limites |
| S03 | Nouvelle demande service | Appareil, panne, informations utiles |
| S04 | Téléversement photos et documents | État de l'appareil, documents autorisés |
| S05 | Mes dossiers | Réparations et autres services |
| S06 | Dossier technique | Statuts, diagnostic, technicien si pertinent |
| S07 | Devis réparation | Accepter/refuser, montant, historique |
| S08 | Suivi intervention | Étapes et notifications |
| S09 | Restitution | Réception, preuve de remise |
| S10 | SAV et garanties | Conditions, demandes, suivi |
| S11 | Nouvelle réclamation | Motif, preuves, référence commande/dossier |
| S12 | Reprise / échange | Description de l'appareil et demande d'évaluation |
| S13 | Offre de reprise | Acceptation/refus, conditions et justificatifs |
| S14 | Vérification déverrouillage | Propriété/autorisation et conditions légales |

### 03 — Compte et relation client

| ID | Vue |
|---|---|
| A01 | Connexion email et mot de passe |
| A02 | Inscription email + téléphone |
| A03 | Vérification coordonnées |
| A04 | Connexion via OTP téléphone (si fournisseur validé) |
| A05 | Mot de passe oublié / réinitialisation |
| A06 | Profil et informations personnelles |
| A07 | Coordonnées/adresses et préférences |
| A08 | Messagerie unique MMC |
| A09 | Consultation image/PDF/audio dans la conversation |
| A10 | Centre de notifications |
| A11 | Préférences de notifications |
| A12 | Mes devis et réponses |
| A13 | Aide, conditions, confidentialité, retours |
| A14 | Sécurité du compte / sessions |
| A15 | Demande de suppression de compte et confirmation |
| A16 | État hors ligne / erreur d'autorisation / session expirée |

## Administration web MMC

Navigation recommandée par responsabilité :
`Vue d'ensemble`, `Catalogue`, `Ventes`, `Services`, `Messages`, `Logistique`, `Clients`, `Administration`.

| Domaine | Interfaces administratives |
|---|---|
| Pilotage | Tableau de bord, tâches, actions urgentes, journal opérationnel |
| Catalogue | Liste, édition produits, variantes, images, prix USD/CDF, disponibilité et mode de vente, catégories, promos |
| Commandes | Liste, détail, validation demandes, offres, paiement/reçu, annulations, retours |
| Devis | Demandes reçues, édition versionnée, acceptations/expirations |
| Technique | Boîte services, diagnostic, affectation, devis, interventions, contrôle qualité, restitutions |
| SAV | Réclamations, pièces, éligibilité garantie, résolution |
| Reprises | Évaluation appareil, proposition, acceptation, preuve de transfert |
| Support | Boîte conversations, détail fil, pièces jointes, attribution, notes internes |
| Logistique | Répartition missions, statut, preuve de remise, incidents |
| Clients | Recherche privée restreinte, historique commercial autorisé, demandes de suppression |
| Paramètres | Zones de livraison, monnaies/prix, paiements, notifications, horaires, avis |
| Sécurité | Personnel, rôles, sessions, MFA, audit, protection des exports |
| Exploitation | Alertes, tâches en échec, rapprochement paiements, état des intégrations |

## États d'interface à traiter pour TOUT écran

`loading`, `empty`, `error`, `forbidden`, `offline`, `expired_session`, `saving`, `success`, `validation_error`, `stale_data`.

Spécifiquement catalogue : `inactive_variant`, `product_hidden`, `requires_confirmation`, `quote_only`. Paiement : `pending` ≠ `paid`.

## Design et accessibilité

- Blanc dominant, violet secondaire et accent magenta ; typographie lisible, contrastes vérifiés ; interfaces sobres sans surcharge de cards ni ombres.
- Mise en page mobile en premier ; desktop exploite largeur avec tables adaptées.
- Composants natifs pour iOS et Android, cohérence de marque mais navigation respectant les conventions de chaque OS.
- Labels accessibles, tailles de zone tactile, lecteurs d'écran, clavier, validation, retour, animations réduites.
- L'audio doit proposer lecture/pause et progrès sans masquer les messages texte.
- Éviter de promettre des produits physiquement en « stock MMC ».

## Statut de production

Liste d'écrans **identifiée uniquement**. Aucun prototype ni test ergonomique n'existe encore. La phase UX doit produire les parcours et états liés avant la construction des applications.
