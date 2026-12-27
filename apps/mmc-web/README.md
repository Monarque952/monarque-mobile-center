# MonarQue Mobile Center — Frontend (Next.js 15 App Router)

Frontend web responsive, mobile-first et exportable pour **MonarQue Mobile Center** (services techniques smartphones en RDC : réparations, déblocages légalement autorisés, mises à jour système, diagnostics, devis en USD, messagerie privée, notifications et garantie/SAV).

> **Important :** Ce dépôt ne contient **aucun backend**, aucune base de données, aucun secret et aucun paiement en ligne. Toutes les règles métier (droits, prix, transitions autorisées, archivage, éligibilité SAV) proviennent du contrat REST `/v1`.

---

## Démarrage rapide

```bash
pnpm install
pnpm --filter @mmc/mmc-web dev
```

L'application démarre sur `http://localhost:3000` et s'ouvre par défaut sur le **dashboard client pré-connecté en mode démonstration**, avec accès direct à :
- **Connexion / Session** : `/login`
- **Console interne** : `/admin`
- **Centre de démonstration des états** : `/demo` (ainsi qu'un tiroir discret accessible en bas à gauche sur chaque écran)

Autres scripts disponibles :
```bash
pnpm --filter @mmc/mmc-web build
pnpm --filter @mmc/mmc-web start
pnpm --filter @mmc/mmc-web lint
pnpm --filter @mmc/mmc-web typecheck
```

---

## Variables d'environnement (`.env.example`)

Copiez `.env.example` vers `.env.local` pour configurer l'accès à l'API `/v1` :

| Variable | Défaut | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | `""` | Base URL de l'API REST `/v1` (ex. `https://api.monarque.cd`). Si vide, les mocks isolés sont actifs. |
| `NEXT_PUBLIC_USE_MOCKS` | `"true"` | `"false"` pour désactiver les mocks dès que `NEXT_PUBLIC_API_BASE_URL` est renseigné. |
| `NEXT_PUBLIC_API_TIMEOUT_MS` | `12000` | Délai maximal avant affichage de l'état connexion lente + retry. |

Aucun token, mot de passe ou clé API ne doit être placé côté navigateur. Le client HTTP est prêt pour des cookies `HttpOnly`, mais le backend actuel n'émet pas encore de session navigateur et exige un bearer token. Le mode réel reste donc volontairement bloqué tant qu'un fournisseur d'identité et un échange serveur sécurisé ne sont pas raccordés.

---

## Devise & règles d'affichage

- **USD uniquement (`$`)** pour l'ensemble des devis, totaux et données fictives.
- Aucune conversion automatique USD/CDF et aucun équivalent CDF inventé.
- Logo textuel temporaire **`MONARQUE MOBILE CENTER`** isolé dans `lib/design-tokens.ts` (`LOGO_CONFIG.assetUrl`) pour remplacement immédiat par l'actif officiel.

---

## Mode démonstration (`/demo` et tiroir discret)

Sans backend connecté, vous pouvez basculer entre :
- **Rôles** : `client`, `technician`, `support`, `admin` (le rôle `technician` déclenche un `403` réel côté adaptateur sur `/admin/messages`).
- **Scénarios HTTP / UI** : `nominal`, `loading`, `slow_retry`, `empty`, `401`, `403`, `404`, `409` (conflit de révision avec rechargement), `422` (validation), `500`, `suspended`, `closed`.

---

## Architecture exportable

- `app/` — Routes App Router (portail client, `/admin/*`, `/login`, `/demo`)
- `components/shell/` — Shell dual-mode (`AppShell`) et `DemoDrawer`
- `components/ui/` — Design system (`primitives.tsx`, `state-views.tsx`)
- `components/features/` — `DossierTimeline`, `QuoteCard` (USD + 409), `MessageThread` (idempotence + quarantaine)
- `lib/design-tokens.ts` — Tokens exportables, `LOGO_CONFIG`, formateurs USD et dates françaises
- `lib/types/openapi-v1.ts` — modèles de présentation et registre d'URLs aligné sur l'API
- `lib/types/api-contract.ts` — raccord compile-time vers `@mmc/api-contract` généré depuis OpenAPI
- `lib/api/` — Configuration, client HTTP typé et façades par domaine (zéro `fetch` dans les composants UI)
- `lib/mocks/` — Jeu de données RDC fictif isolé et adaptateur mock désactivable
- `lib/state/app-provider.tsx` — Contexte session, rôle, scénario démo et région `aria-live`

---

## État de l'intégration API

La couche `lib/api/normalizers.ts` adapte maintenant les DTO réels `/v1` vers les modèles de présentation sans fabriquer de droits, prix ou transitions. Le contrôle `pnpm frontend:contract:check` vérifie la présence des routes principales dans l'OpenAPI et interdit les anciennes routes fictives.

Limites explicitement restantes avant production :

1. **Authentification réelle** : l'API expose `/v1/me`, mais aucun endpoint de login ni cookie de session n'existe encore. Il faut raccorder l'IdP et l'échange serveur avant de désactiver les mocks.
2. **Historique et actions de dossier** : les routes actuelles renvoient le dossier brut. Les timelines et transitions autorisées restent donc vides jusqu'à l'exposition d'une vue enrichie serveur.
3. **Pièces jointes** : l'upload et le scan existent côté API, mais il n'existe pas encore de route client de listing/téléchargement. Aucun fichier n'est simulé en mode réel.
4. **Résolution SAV** : l'API exige `resolutionId`; l'écran legacy ne l'expose pas encore et ne prétend pas résoudre une demande réelle.
5. **Actif logo officiel** et composition avancée des devis admin restent des tâches de finition produit.
