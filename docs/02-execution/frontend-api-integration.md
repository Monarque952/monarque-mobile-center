# Intégration frontend/API — état de référence

## Décision

Le frontend consomme exclusivement les routes publiques MMC `/v1`. Les réponses de l'API sont converties dans `apps/mmc-web/lib/api/normalizers.ts` vers les modèles d'affichage historiques afin que les composants ne deviennent pas une seconde source de vérité métier.

Le frontend ne déduit jamais une permission, un prix, une éligibilité, une transition possible ou un état de paiement. Une donnée absente de l'API est affichée comme absente et non reconstruite par heuristique métier.

## Correspondances corrigées

| Domaine | Contrat réel | Adaptation |
| --- | --- | --- |
| Session | `GET /v1/me`, `GET /v1/me/permissions` | profil de présentation normalisé |
| Appareils | `/v1/devices` | `serialNumber`/`imei` regroupés pour l'ancien formulaire |
| Dossiers | `/v1/service-cases` | `caseType` et `state` convertis pour l'affichage legacy |
| Transitions | `POST .../transitions` avec `toState` | l'action serveur est envoyée telle quelle |
| Devis | `/v1/service-cases/:id/quotes` et accept/decline | montants minor units convertis en USD d'affichage |
| Messagerie | `/v1/me/conversation` | messages et pièces jointes normalisés |
| Notifications | `/v1/notifications` | statut `READ`/`UNREAD` normalisé |
| Garantie | `/v1/warranty-cases` | `serviceCaseId` et `description` utilisés |
| Opérations | `/v1/staff/accounts`, `/v1/staff/outbox/status` | comptes et agrégats convertis sans inventer de lignes |

## Blocages assumés

Le backend MMC possède maintenant son propre module d'identité : inscription, vérification email, récupération de mot de passe, connexion, cookie de session HttpOnly, révocation et logout. Aucun token bearer ni fournisseur d'identité externe n'est requis par le frontend. Le rate limiting distribué protège les routes d'authentification ; le MFA reste à livrer.

Les réponses de dossiers n'exposent pas encore la timeline, les actions autorisées ni les diagnostics dans la même vue. Le frontend ne les invente pas. Les devis et diagnostics sont chargés par routes dédiées lorsque l'écran le demande.

## Vérification obligatoire

```text
pnpm frontend:contract:check
pnpm frontend:typecheck
pnpm frontend:lint
pnpm frontend:build
```

La PR d'intégration doit rester ouverte si l'authentification serveur n'est pas fournie ; une CI verte prouve la cohérence du code et du contrat, pas l'authentification d'un compte réel.
