export interface HeroInterface {
    id: string;
    name: string;
    attaque: number;
    esquive: number;
    pv: number;
    degats: number;
    arme: string | null;
    imageUrl?: string;
    score?: number;
}
