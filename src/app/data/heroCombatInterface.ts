export interface HeroCombatInterface {
    id: string;
    userId: string;
    name: string;
    attaque: number;
    esquive: number;
    pv: number;
    pvInitial: number;
    degats: number;
    arme: string | null;
    casque: string | null;
    plastron: string | null;
    jambiere: string | null;
    imageUrl?: string | null;
    positionX: number;
    positionY: number;
    aDejaJoue: 0 | 1;
    armureComplete: 0 | 1;
}
