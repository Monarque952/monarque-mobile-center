# F7 — Compte, relation client et sécurité UX

**Statut : livrée côté code et CI ; qualification navigateur de production non revendiquée.**

## Objectif

Fermer le cycle compte sans déplacer une décision de sécurité dans le navigateur :
coordonnées persistantes, préférences de notification, sessions actives, clôture
explicitement confirmée, aide et restitution transparente des limites juridiques.

## Livré

- `GET/PATCH /v1/me/profile` persiste désormais ville et adresse en plus des
  coordonnées existantes ;
- `GET/PATCH /v1/me/preferences` fournit des préférences server-backed pour
  l’in-app, l’email et WhatsApp ; WhatsApp reste désactivé par défaut tant que
  le canal n’est pas officiellement ouvert ;
- `GET/DELETE /v1/me/sessions` expose uniquement les sessions actives du compte
  et permet leur révocation ACL côté serveur ;
- `DELETE /v1/me/account` exige la confirmation serveur `CLOTURER` avant la
  clôture et la conservation historique ;
- `/profile` regroupe coordonnées, préférences, sessions, déconnexion, aide,
  confidentialité et conditions ;
- `/admin/security` permet à un rôle autorisé de consulter les comptes et de
  suspendre un compte via l’API ;
- les routes `/help`, `/privacy` et `/terms` explicitent l’aide, les limites
  techniques et les validations encore nécessaires avant ouverture publique.

## Règles de sécurité

- aucun mot de passe, token ou cookie n’est stocké par le navigateur ;
- aucun statut, rôle ou droit n’est calculé par l’interface ;
- les sessions révoquées ou expirées ne sont pas retournées dans la liste active ;
- une suspension ou clôture passe par le serveur et reste auditée par les
  contrôleurs existants ;
- les textes confidentialité/conditions sont une base UX et ne sont pas
  présentés comme une validation juridique finale.

## Migration et vérification

La migration `0018_f7_account_security.sql` ajoute les coordonnées de compte et
la table des préférences. Les tests d’intégration couvrent le profil, les
préférences, la confirmation de clôture et la révocation de session. Le gate
`frontend:f7:check` vérifie la présence des écrans, adaptateurs, endpoints et
la règle d’absence de secrets côté navigateur.

## Limites restantes

La qualification navigateur authentifiée, les tests d’accessibilité/responsive
transverses et la validation juridique des textes appartiennent à F8/F9 et au
go/no-go production. WhatsApp n’est pas activé dans F7.
