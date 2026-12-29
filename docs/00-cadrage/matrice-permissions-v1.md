# Matrice d'autorisations V1 — rôle et propriété

**État : politique de départ retenue.** Le fonctionnement réel devra être couvert par des tests serveur. Un rôle peut être limité à sa propre affectation.

Légende : **G** = gestion complète du domaine ; **L** = lecture restreinte ; **T** = traitement métier autorisé ; **P** = uniquement ressources propres ; **—** = accès refusé. Aucune simple présence d'un bouton UI ne vaut permission.

| Ressource / action | Client | Super admin | Admin | Support | Ventes | Technicien | Coordinateur terrain | Livreur |
|---|---|---|---|---|---|---|---|---|
| Catalogue public / disponibilités visibles | L | G | G | L | T | L | — | L |
| Éditer catalogue et prix | — | G | G | — | T¹ | — | — | — |
| Modifier statut disponible / masqué | — | G | G | — | T¹ | — | — | — |
| Lire commandes | P | G | G | L² | T | L³ | — | L⁴ |
| Créer devis commercial | P⁵ | G | G | — | T | — | — | — |
| Confirmer paiement à la remise | — | G | G | — | T¹ | — | — | — |
| Rembourser / annuler paiement | — | G | G | — | — | — | — | — |
| Voir conversation client | P | G | G | T² | T² | — | — | — |
| Envoyer messages à la conversation | P | G | G | T² | T² | — | — | — |
| Consulter dossier réparation | P | G | G | L² | L² | T³ | — | — |
| Diagnostic / intervention | — | G | G | — | — | T³ | — | — |
| Lire dossier SAV | P | G | G | T² | L² | T³ | — | — |
| Gérer reprise/échange | P⁵ | G | G | — | T | T³ (évaluation) | — | — |
| Voir mission de livraison | P⁶ | G | G | L² | T | — | — | T⁴ |
| Modifier statut livraison | — | G | G | — | L | — | — | T⁴ |
| Lire zones et créneaux opérationnels | — | G | G | L² | — | L³ | T | L⁴ |
| Qualifier une demande de service | P | G | G | T² | T² | — | T | — |
| Affecter / replanifier une intervention | — | G | G | — | — | — | T | — |
| Lire la localisation d'une intervention | — | G | G | L² | — | T³ | T | L⁴ |
| Gérer une zone ou une disponibilité | — | G | G | — | — | — | T | — |
| Gestion du personnel et des rôles | — | G | G⁷ | — | — | — | — | — |
| Exporter données clients en masse | — | G⁸ | — | — | — | — | — | — |
| Lire journaux d'audit | — | G | L⁷ | — | — | — | — | — |
| Paramètres paiements et accès secrets | — | G⁸ | — | — | — | — | — | — |

Notes :
1. Ventes : action limitée aux produits, devis ou encaissements faisant partie de ses responsabilités, avec audit.
2. Support/Ventes : seulement les conversations, commandes et SAV relevant du périmètre assigné ou de la boîte commune autorisée ; règles d'attribution et escalade explicites.
3. Technicien : interventions **attribuées**, lecture de données minimales nécessaires, jamais les détails bancaires.
4. Livreur : missions **attribuées**, seules les coordonnées de contact et informations de destination indispensables, aucune messagerie client ni autres commandes.
5. Client dépose une **demande**, pas un devis ou une valorisation approuvés par MMC.
6. Client consulte uniquement le suivi de ses propres livraisons.
7. Admin ne peut ni s'élever lui-même super admin ni manipuler la sécurité fondamentale ; gestion opérationnelle bornée et auditée.
8. Export/sécurité : action exceptionnelle, autorisation renforcée et journalisation ; minimisation des données.
9. Le coordinateur terrain ne voit que les localisations, créneaux et affectations nécessaires à la planification. Il ne reçoit aucun droit implicite sur les secrets, paiements, documents non nécessaires ou conversations privées.

## Contrôles obligatoires (pas seulement RBAC)

- **Ownership** : utilisateur propriétaire d'une commande/conversation/dossier.
- **Assignment** : technicien/livreur affecté au dossier/tâche.
- **Context** : interdiction de changer un état incompatible et double confirmation sur actions risquées.
- **Least privilege** : chaque endpoint, mutation, abonnement WebSocket et téléchargement vérifie les droits.
- **Audit** : identity, action, cible, avant/après limité aux champs non sensibles, horodatage.
- **Cross-client** : toute tentative client A → données client B retourne une erreur sans divulguer le contenu.
- **Separation of duties** : remboursements et sécurité sensibles réservés à l'administration autorisée.

## Contraintes de messagerie

- `conversation.client_id` est unique ; pas de `recipient_customer_id`.
- Les membres de la conversation sont le **client propriétaire** et les **agents MMC autorisés**.
- Ne pas créer une route `POST /conversations/:clientId` utilisable par un client pour sélectionner une autre personne.
- Un agent technique ou un livreur n'accède à aucun message privé sans délégation exceptionnelle, formalisée et auditée.
- La fermeture/désactivation d'un compte ou changement de rôle révoque l'accès aux événements et aux médias.

## Vérification

Générer tests paramétrés « chaque rôle × chaque opération × ressources propres/d'autrui », avec checks 403/404 selon politique de confidentialité, plus tests au niveau des données et URLs signées.

Référence : OWASP API1 Broken Object Level Authorization https://api-security.owasp.org/editions/2023/fr/0xa1-broken-object-level-authorization/
