export interface HeroInterface {
    id: string;
    userId: string;
    name: string;
    attaque: number;
    esquive: number;
    pv: number;
    degats: number;
    arme: string | null;
    casque: string | null;
    plastron: string | null;
    jambiere: string | null;
    imageUrl?: string;
}
