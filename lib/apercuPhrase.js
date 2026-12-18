// Phrase jouée par le bouton « Écouter » d'un conteur : la première bienvenue, qui a sa brique MP3 sur R2.
import { P } from "./briques.js";
import { ACCUEIL } from "./accueilTextes.js";

export function phraseApercu() { return P(ACCUEIL.bienvenues[0]); }
