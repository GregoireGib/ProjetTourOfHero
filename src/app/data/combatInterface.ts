import { CombatPlayerInterface } from "./combatPlayerInterface";

export interface CombatInterface {
    id: string;
    nomCombat: string;
    dateCreation: string;
    statut: 1 | 2 | 3; // 1: en attente d'un joueur, 2: en cours, 3: terminé
    joueur1: CombatPlayerInterface;
    joueur2?: CombatPlayerInterface | null;
    nextTurnUserId?: string | null;
}
