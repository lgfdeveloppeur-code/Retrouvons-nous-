# RETROUVONS-NOUS ❤️ — version 2 téléphones

Cette version utilise :
- un hébergement web statique ;
- Supabase Realtime pour synchroniser les deux téléphones ;
- un code de partie privé de 6 caractères ;
- aucune inscription obligatoire.

## 1. Créer le service gratuit

Créer un projet Supabase sur https://supabase.com/ puis récupérer :
- Project URL
- Publishable key / anon key

Les offres gratuites de Supabase incluent actuellement Realtime, avec 2 millions de messages/mois et 200 connexions simultanées, ce qui est largement suffisant pour un jeu privé à deux.

## 2. Configurer l'application

Ouvre `config.js` et remplace :

VOTRE_SUPABASE_URL
VOTRE_SUPABASE_ANON_OU_PUBLISHABLE_KEY

Ne mets jamais une clé `service_role`.

## 3. Héberger gratuitement

Option recommandée : Netlify.
- https://www.netlify.com/
- Crée un compte
- Add new project / déploiement manuel
- Glisse le dossier du projet
- Netlify fournit une adresse HTTPS publique.

Tu peux aussi utiliser Cloudflare Pages pour le fichier statique.

## 4. Jouer

Téléphone 1 :
Créer une partie -> entrer son nom -> obtenir le code.

Téléphone 2 :
Rejoindre -> entrer le code -> entrer son nom.

Le créateur lance ensuite la partie.

## Sécurité / confidentialité

Cette version est conçue pour un usage privé entre deux personnes, mais elle n'utilise pas encore de compte utilisateur ni de chiffrement de bout en bout. Le code de partie doit donc rester privé.

Les réponses sont transmises via Supabase Realtime et la partie est temporaire : cette première version privilégie la simplicité et le fonctionnement à deux.

## Évolution possible

Version suivante :
- lien d'invitation directement partageable ;
- comptes privés ;
- sauvegarde des parties ;
- historique des réponses ;
- verrouillage strict à deux participants ;
- chiffrement renforcé ;
- photos de couple ;
- bilan de reconnexion ;
- notifications ;
- installation comme application PWA sur Android.
