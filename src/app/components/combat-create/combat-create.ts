import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { CombatCreation } from '../combat-creation/combat-creation';
import { HeroInterface } from '../../data/heroInterface';
import { ArmeInterface } from '../../data/armeInterface';
import { CasqueInterface } from '../../data/casqueInterface';
import { PlastronInterface } from '../../data/plastronInterface';
import { JambiereInterface } from '../../data/jambiereInterface';
import { CombatService } from '../../services/combat-service';
import { AuthService } from '../../services/auth.service';
import { HerointerfaceService } from '../../services/herointerface-service';
import { ArmeService } from '../../services/arme-service';
import { CasqueService } from '../../services/casque-service';
import { PlastronService } from '../../services/plastron-service';
import { JambiereService } from '../../services/jambiere-service';
import { CombatInterface } from '../../data/combatInterface';
import { CombatPlayerInterface } from '../../data/combatPlayerInterface';
import { HeroCombatInterface } from '../../data/heroCombatInterface';

export type StatKey = 'attaque' | 'esquive' | 'pv' | 'degats';
export type HeroStatDefinition = { key: StatKey; icon: string; label: string };
export type HeroWithEquipment = HeroInterface & {
    armeData?: ArmeInterface | null;
    casqueData?: CasqueInterface | null;
    plastronData?: PlastronInterface | null;
    jambiereData?: JambiereInterface | null;
    armureComplete?: 0 | 1;
};

@Component({
    selector: 'app-combat-create',
    standalone: true,
    imports: [CommonModule, RouterModule, CombatCreation],
    templateUrl: './combat-create.html',
    styleUrl: './combat-create.css'
})
export class CombatCreate implements OnInit, OnDestroy {
    private readonly fb = inject(FormBuilder);
    private readonly router = inject(Router);
    private readonly combatService = inject(CombatService);
    private readonly authService = inject(AuthService);
    private readonly heroService = inject(HerointerfaceService);
    private readonly armeService = inject(ArmeService);
    private readonly casqueService = inject(CasqueService);
    private readonly plastronService = inject(PlastronService);
    private readonly jambiereService = inject(JambiereService);
    private readonly destroy$ = new Subject<void>();

    readonly heroStatDefinitions: HeroStatDefinition[] = [
        { key: 'attaque', icon: '⚔️', label: 'Attaque' },
        { key: 'esquive', icon: '🛡️', label: 'Esquive' },
        { key: 'pv', icon: '❤️', label: 'PV' },
        { key: 'degats', icon: '💥', label: 'Dégâts' }
    ];

    readonly combatForm = this.fb.nonNullable.group({
        nomCombat: ['', [Validators.required, Validators.minLength(3)]]
    });

    readonly heroStatValueFn = (hero: HeroWithEquipment | null, stat: StatKey): number =>
        this.getHeroStatValue(hero, stat);
    readonly heroStatBonusFn = (hero: HeroWithEquipment | null, stat: StatKey): number =>
        this.getHeroStatBonus(hero, stat);
    readonly formatBonusFn = (value: number): string => this.formatBonus(value);
    readonly isHeroSelectedFn = (heroId: string): boolean => this.isHeroSelected(heroId);

    availableHeroes: HeroWithEquipment[] = [];
    selectedHeroIds: string[] = [];
    isSavingCombat = false;
    creationError: string | null = null;
    loadingHeroes = true;

    private readonly boardCols = Array.from({ length: 5 }, (_, index) => index);

    ngOnInit(): void {
        this.combatForm.reset({ nomCombat: this.generateDefaultCombatName() });
        this.loadAvailableHeroes();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    get selectedHeroSlots(): Array<HeroWithEquipment | null> {
        const heroes = this.resolveSelectedHeroes();
        const slots: Array<HeroWithEquipment | null> = [...heroes];
        while (slots.length < 3) {
            slots.push(null);
        }
        return slots.slice(0, 3);
    }

    get selectedHeroesCount(): number {
        return this.selectedHeroIds.length;
    }

    get hasReachedSelectionLimit(): boolean {
        return this.selectedHeroesCount >= 3;
    }

    get insufficientHeroes(): boolean {
        return this.availableHeroes.length < 3;
    }

    get canSubmitCombat(): boolean {
        return (
            !this.isSavingCombat &&
            !this.insufficientHeroes &&
            this.combatForm.valid &&
            this.selectedHeroesCount === 3
        );
    }

    onHeroToggle(heroId: string): void {
        if (this.isHeroSelected(heroId)) {
            this.selectedHeroIds = this.selectedHeroIds.filter((id) => id !== heroId);
            return;
        }
        if (this.hasReachedSelectionLimit) {
            return;
        }
        this.selectedHeroIds = [...this.selectedHeroIds, heroId];
    }

    isHeroSelected(heroId: string): boolean {
        return this.selectedHeroIds.includes(heroId);
    }

    async submitCombat(): Promise<void> {
        if (this.isSavingCombat) {
            return;
        }
        this.creationError = null;

        if (this.combatForm.invalid) {
            this.combatForm.markAllAsTouched();
            this.creationError = 'Le nom du combat est obligatoire.';
            return;
        }

        if (this.selectedHeroesCount !== 3) {
            this.creationError = 'Veuillez sélectionner exactement 3 héros.';
            return;
        }

        if (this.insufficientHeroes) {
            this.creationError = 'Vous devez disposer d’au moins 3 héros pour créer un combat.';
            return;
        }

        const userId = this.authService.currentUserId;
        if (!userId) {
            this.creationError = 'Utilisateur non authentifié.';
            return;
        }

        const heroPayload = this.buildHeroCombatPayload();
        if (!heroPayload.length) {
            this.creationError = 'Impossible de récupérer les héros sélectionnés.';
            return;
        }

        const nomCombat = this.combatForm.getRawValue().nomCombat.trim();
        if (!nomCombat) {
            this.creationError = 'Le nom du combat ne peut pas être vide.';
            return;
        }

        const payload: Omit<CombatInterface, 'id'> = {
            nomCombat,
            dateCreation: new Date().toISOString(),
            statut: 1,
            joueur1: this.buildPlayerPayload(userId, heroPayload),
            joueur2: null,
            nextTurnUserId: userId
        };

        this.isSavingCombat = true;
        try {
            const newCombatId = await this.combatService.createCombat(payload);
            await this.router.navigate(['/combats', newCombatId]);
        } catch (error) {
            console.error('Erreur lors de la création du combat:', error);
            this.creationError = 'Impossible de créer le combat. Merci de réessayer.';
        } finally {
            this.isSavingCombat = false;
        }
    }

    private buildHeroCombatPayload(): HeroCombatInterface[] {
        const heroes = this.resolveSelectedHeroes();
        const startingRow = 0;
        const randomColumns = this.generateRandomColumns(heroes.length);
        return heroes.map((hero, index) => ({
            id: hero.id,
            userId: hero.userId,
            name: hero.name,
            attaque: this.getHeroStatValue(hero, 'attaque'),
            esquive: this.getHeroStatValue(hero, 'esquive'),
            pv: this.getHeroStatValue(hero, 'pv'),
            pvInitial: this.getHeroStatValue(hero, 'pv'),
            degats: this.getHeroStatValue(hero, 'degats'),
            arme: hero.arme ?? null,
            casque: hero.casque ?? null,
            plastron: hero.plastron ?? null,
            jambiere: hero.jambiere ?? null,
            imageUrl: hero.imageUrl ?? null,
            positionX: randomColumns[index],
            positionY: startingRow,
            aDejaJoue: 0 as 0,
            armureComplete: this.hasCompleteArmor(hero) ? 1 : 0
        }));
    }

    private generateRandomColumns(heroCount: number): number[] {
        const columns = [...this.boardCols];
        for (let i = columns.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [columns[i], columns[j]] = [columns[j], columns[i]];
        }
        return columns.slice(0, heroCount);
    }

    private resolveSelectedHeroes(): HeroWithEquipment[] {
        return this.selectedHeroIds
            .map((id) => this.availableHeroes.find((hero) => hero.id === id))
            .filter((hero): hero is HeroWithEquipment => Boolean(hero));
    }

    private loadAvailableHeroes(): void {
        this.loadingHeroes = true;
        this.heroService
            .getHeroes()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (heroes) => {
                    this.availableHeroes = heroes.map((hero) => ({
                        ...hero,
                        armureComplete: this.hasCompleteArmor(hero) ? 1 : 0
                    }));
                    this.selectedHeroIds = [];
                    this.loadingHeroes = false;
                    this.availableHeroes.forEach((hero) => this.loadHeroEquipments(hero));
                },
                error: (error) => {
                    console.error('Erreur chargement héros disponibles:', error);
                    this.availableHeroes = [];
                    this.selectedHeroIds = [];
                    this.loadingHeroes = false;
                    this.creationError = 'Impossible de charger vos héros.';
                }
            });
    }

    private loadHeroEquipments(hero: HeroWithEquipment): void {
        if (hero.arme) {
            this.armeService
                .getArme(hero.arme)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (arme) => (hero.armeData = arme ?? null),
                    error: () => (hero.armeData = null)
                });
        }
        if (hero.casque) {
            this.casqueService
                .getCasque(hero.casque)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (casque) => (hero.casqueData = casque ?? null),
                    error: () => (hero.casqueData = null)
                });
        }
        if (hero.plastron) {
            this.plastronService
                .getPlastron(hero.plastron)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (plastron) => (hero.plastronData = plastron ?? null),
                    error: () => (hero.plastronData = null)
                });
        }
        if (hero.jambiere) {
            this.jambiereService
                .getJambiere(hero.jambiere)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (jambiere) => (hero.jambiereData = jambiere ?? null),
                    error: () => (hero.jambiereData = null)
                });
        }
    }

    private buildPlayerPayload(userId: string, heroes: HeroCombatInterface[]): CombatPlayerInterface {
        return {
            userId,
            userEmail: this.authService.currentUser?.email ?? null,
            hero: heroes
        };
    }

    private generateDefaultCombatName(): string {
        const formatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
        return `Combat du ${formatter.format(new Date())}`;
    }

    private hasCompleteArmor(hero: HeroWithEquipment | null): boolean {
        if (!hero) {
            return false;
        }
        return Boolean(hero.casque && hero.plastron && hero.jambiere);
    }

    private getHeroStatValue(hero: HeroWithEquipment | null, stat: StatKey): number {
        if (!hero) {
            return 0;
        }
        const baseValue = Number(hero[stat] ?? 0);
        if (!this.hasEquipmentData(hero)) {
            return baseValue;
        }
        return baseValue + this.getHeroStatBonus(hero, stat);
    }

    private getHeroStatBonus(hero: HeroWithEquipment | null, stat: StatKey): number {
        if (!hero || !this.hasEquipmentData(hero)) {
            return 0;
        }
        const equipments = [hero.armeData, hero.casqueData, hero.plastronData, hero.jambiereData];
        return equipments.reduce((total, equipment) => total + Number(equipment?.[stat] ?? 0), 0);
    }

    private formatBonus(value: number): string {
        return value > 0 ? `+${value}` : value.toString();
    }

    private hasEquipmentData(hero: unknown): hero is HeroWithEquipment {
        if (!hero) {
            return false;
        }
        const candidate = hero as HeroWithEquipment;
        return (
            'armeData' in candidate ||
            'casqueData' in candidate ||
            'plastronData' in candidate ||
            'jambiereData' in candidate
        );
    }
}
