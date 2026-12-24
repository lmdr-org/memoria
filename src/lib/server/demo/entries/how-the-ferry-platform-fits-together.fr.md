---
kind: article
lang: fr
slug: how-the-ferry-platform-fits-together
title: Comment tient la plateforme des bacs
summary: Ce qui se passe entre un billet acheté sur un téléphone et un passager qui monte à bord, et pourquoi les bateaux en décident autant. À lire en premier quand on arrive.
---

Saltmarsh Ferries fait naviguer quatre bateaux entre six embarcadères. Presque tout ce que nos logiciels ont d'étrange vient d'un seul fait : les bateaux perdent le réseau quelques minutes après le départ.

## Du téléphone à la passerelle

Un passager choisit une traversée sur le site. La [[booking-api]] garde la place dix minutes pendant qu'il paie : voir [[booking-api-seat-holds]]. Une demi-heure avant le départ, la [[boarding-app]] des téléphones de l'équipage télécharge le manifeste. À partir de là, elle est seule.

À l'embarcadère, les [[departure-boards]] montrent les prochaines traversées et leur remplissage.

## Pourquoi rien n'est supprimé

Le manifeste est un document légal. Si un bateau a un problème, les garde-côtes demandent qui était attendu à bord, et qui est monté. Une réservation annulée reste donc, avec sa date et sa raison. Tout le monde s'en étonne une fois.

## Pourquoi l'équipage a toujours raison

Quand le téléphone et l'équipage ne sont pas d'accord, l'équipage l'emporte. Un passager scanné deux fois monte à bord, et quelqu'un règle la question à terre. Nous avons essayé l'inverse un été : la file de Morrow Pier est arrivée jusqu'au parking.

## Où aller ensuite

- Construire ou changer une API : [[http-api-conventions]].
- Toucher à une table : [[postgres-migrations]].
- Ce sur quoi nous travaillons : le plan [[booking-api-2-4-0]].
