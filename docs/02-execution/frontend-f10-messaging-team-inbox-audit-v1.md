# F10 — Audit de la messagerie équipe et boîte de réception support

## Conclusion

L'interface actuelle de `/admin/messages` n'est pas encore optimale pour une
équipe qui reçoit les messages de plusieurs clients.

Elle fonctionne comme une **vue détaillée d'une conversation client** : un
sélecteur choisit un client, puis un seul fil est affiché. C'est cohérent avec
la règle métier « une conversation générale par client », mais ce n'est pas une
boîte de réception opérationnelle.

La distinction est importante :

- le client doit parler à l'équipe MMC dans un fil privé unique ;
- plusieurs membres de l'équipe doivent pouvoir traiter plusieurs fils clients
  en parallèle ;
- les membres de l'équipe ne doivent pas être modélisés comme des clients d'un
  groupe de discussion ;
- les notes internes éventuelles doivent rester invisibles au client.

## Preuve de l'état actuel

Audit visuel effectué dans Edge sur `https://mmc.monarquegrp.com/admin/messages`
après le déploiement de la correction de messagerie.

### Parcours observé

1. La page affiche le titre « Messagerie support » et un sélecteur unique
   « Client de la conversation ».
2. Le sélecteur contient la liste des clients, y compris des noms identiques
   et des comptes synthétiques clôturés.
3. Après sélection, un seul panneau « Conversation privée — Client MMC » est
   rendu.
4. L'état vide, la zone de rédaction et la pièce jointe sont accessibles.
5. Aucun panneau de conversations entrantes, compteur non lu, recherche,
   filtre, attribution, priorité, statut opérationnel ou contexte de dossier
   n'est visible.

## Diagnostic UX

### Ce qui est correct

- La séparation client/équipe est claire.
- Le fil unique par client respecte la confidentialité et le modèle métier.
- L'état vide est compréhensible et propose une action d'écriture.
- Les pièces jointes sont présentées comme placées en quarantaine avant scan.
- Le correctif récent permet d'initialiser un fil vide sans erreur 404.

### Limites bloquantes pour l'exploitation par une équipe

1. **Pas de boîte de réception** : l'équipe ne voit pas quels clients ont écrit,
   lesquels attendent une réponse, ni quel fil est prioritaire.
2. **Sélection par liste complète** : le sélecteur ne passe pas à l'échelle et
   ne fournit ni recherche, ni pagination, ni tri par activité.
3. **Pas d'attribution** : malgré `assigned_agent_id` dans le modèle, l'équipe
   ne peut pas attribuer un fil à un agent, à une file ou à un responsable.
4. **Pas de cycle de traitement** : aucun contrôle visible pour ouvrir,
   attendre le client, attendre MMC, résoudre ou archiver.
5. **Pas de contexte client** : le fil n'expose pas le dossier, l'intervention,
   le devis, le SAV, la localisation ou le prochain rendez-vous liés.
6. **Pas de collaboration interne** : aucune note interne, mention, reprise ou
   historique de prise en charge n'aide plusieurs membres à collaborer.
7. **Pas de temps réel opérationnel** : l'équipe doit recharger ou changer de
   sélection pour découvrir une nouvelle activité.
8. **Lisibilité des identités insuffisante** : les doublons de nom rendent la
   sélection ambiguë ; il faut afficher un identifiant court, l'email masqué ou
   le téléphone masqué, le dernier événement et l'état du compte.
9. **Périmètre de rôle incomplet** : le support/admin est couvert, mais l'accès
   d'un technicien doit être défini par attribution ou dossier autorisé, pas
   simplement refusé globalement si le métier exige sa participation.

## Cible recommandée

Construire une **boîte de réception d'équipe à trois zones** :

```text
┌──────────────────────┬─────────────────────────────┬─────────────────────┐
│ Boîte de réception   │ Fil client                  │ Contexte opérationnel│
│ recherche + filtres  │ messages + réponse          │ client + dossiers    │
│ non lus + priorité   │ statut + attribution        │ devis + SAV + lieu   │
└──────────────────────┴─────────────────────────────┴─────────────────────┘
```

### Zone 1 — Boîte de réception

- conversations récentes et non lues en premier ;
- recherche par nom, email masqué, téléphone masqué ou référence client ;
- filtres : non lu, assigné à moi, non attribué, en attente client, en attente
   MMC, résolu, archivé ;
- pagination par curseur ;
- aperçu du dernier message, heure, compteur non lu, statut et responsable ;
- indicateur de priorité/SLA lorsque cette règle métier sera validée.

### Zone 2 — Fil client

- historique paginé ;
- identité de l'auteur et rôle (« Client », « Ameno — Support », etc.) ;
- réponse, pièce jointe et reprise sur erreur ;
- statut de conversation et attribution visibles ;
- séparation visuelle stricte entre message client et note interne ;
- aucune note interne ni donnée d'équipe exposée dans `/messages` côté client.

### Zone 3 — Contexte opérationnel

- fiche client minimale ;
- dossiers et demandes associés ;
- rendez-vous, domicile/boutique et position autorisée ;
- devis, garantie/SAV et dernières notifications ;
- liens directs vers les écrans métier, sans dupliquer leur source de vérité.

## Contrat API à construire avant l'interface

Le contrat actuel permet de lire ou écrire le fil en fournissant un
`customerAccountId`, mais ne fournit pas de collection de conversations pour
l'équipe. La cible API-first est :

```text
GET  /v1/staff/conversations?status=&assignedTo=&unread=&q=&cursor=
GET  /v1/staff/conversations/{conversationId}
POST /v1/staff/conversations/{conversationId}/messages
POST /v1/staff/conversations/{conversationId}/assign
POST /v1/staff/conversations/{conversationId}/status
POST /v1/staff/conversations/{conversationId}/notes
```

Ces routes doivent appliquer l'ACL côté serveur, vérifier le périmètre du rôle,
auditer l'attribution et ne jamais accepter un destinataire client fourni par
le navigateur comme autorité.

## Plan de construction

### F10.1 — Décisions et contrat

- valider les statuts opérationnels et les règles de SLA ;
- définir les rôles pouvant lire, répondre, attribuer, résoudre et scanner ;
- définir la note interne et sa conservation ;
- ajouter les DTO, routes, OpenAPI et tests négatifs.

### F10.2 — Read model de boîte de réception

- requête paginée et indexée par activité/statut/attribution ;
- compteurs non lus ;
- recherche et filtres ;
- tests d'isolation client et de périmètre agent.

### F10.3 — Workflow d'équipe

- attribution à un membre ou une file ;
- transitions de statut ;
- reprise, résolution et réouverture ;
- audit des changements et prévention des courses concurrentes.

### F10.4 — Interface trois zones

- remplacer le sélecteur unique par l'inbox responsive ;
- conserver la vue fil client comme composant réutilisable ;
- ajouter le contexte opérationnel sans exposer de données inutiles ;
- états loading, vide, erreur, offline, non autorisé et conflit.

### F10.5 — Temps réel et qualification

- notifications de nouvelle conversation et de nouveau message ;
- WebSocket/SSE autorisé par conversation et par rôle, avec revalidation ACL ;
- fallback polling contrôlé ;
- tests navigateur desktop/tablette/mobile, clavier, lecteur d'écran et
  contraste ;
- smoke multi-clients avec plusieurs membres synthétiques de l'équipe.

## Décision

La messagerie actuelle est **correcte pour un MVP de consultation d'un fil
client**, mais **non optimale et insuffisante pour l'exploitation quotidienne
par une équipe**. La prochaine évolution prioritaire doit être F10 :
boîte de réception d'équipe, attribution, statuts, contexte opérationnel et
temps réel, tout en conservant exactement une conversation privée par client.
