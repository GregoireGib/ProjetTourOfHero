import { HeroCombatInterface } from "./heroCombatInterface";

export interface CombatPlayerInterface {
    userId: string;
    userEmail?: string | null;
    hero: HeroCombatInterface | HeroCombatInterface[] | null;
}
