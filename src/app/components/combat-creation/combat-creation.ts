import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HeroInterface } from '../../data/heroInterface';
import { ArmeInterface } from '../../data/armeInterface';
import { CasqueInterface } from '../../data/casqueInterface';
import { PlastronInterface } from '../../data/plastronInterface';
import { JambiereInterface } from '../../data/jambiereInterface';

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
    selector: 'app-combat-creation',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './combat-creation.html',
    styleUrl: './combat-creation.css'
})
export class CombatCreation {
    @Input({ required: true }) combatForm!: FormGroup;
    @Input({ required: true }) heroStatDefinitions: HeroStatDefinition[] = [];
    @Input({ required: true }) availableHeroes: HeroWithEquipment[] = [];
    @Input({ required: true }) selectedHeroSlots: Array<HeroWithEquipment | null> = [];
    @Input({ required: true }) selectedHeroesCount = 0;
    @Input({ required: true }) hasReachedSelectionLimit = false;
    @Input({ required: true }) insufficientHeroes = false;
    @Input({ required: true }) canSubmitCombat = false;
    @Input({ required: true }) isSavingCombat = false;
    @Input() creationError: string | null = null;
    @Input({ required: true }) isHeroSelected!: (heroId: string) => boolean;
    @Input({ required: true }) heroStatValueFn!: (hero: HeroWithEquipment | null, stat: StatKey) => number;
    @Input({ required: true }) heroStatBonusFn!: (hero: HeroWithEquipment | null, stat: StatKey) => number;
    @Input({ required: true }) formatBonusFn!: (value: number) => string;

    @Output() heroToggle = new EventEmitter<string>();
    @Output() submitCombat = new EventEmitter<void>();

    readonly maxHeroes = 3;

    get progressPercentage(): number {
        return Math.min(100, (this.selectedHeroesCount / this.maxHeroes) * 100);
    }

    onHeroToggle(heroId: string): void {
        this.heroToggle.emit(heroId);
    }

    onSubmit(): void {
        this.submitCombat.emit();
    }

    trackHero(_: number, hero: HeroWithEquipment): string {
        return hero.id;
    }

    hasCompleteArmor(hero: HeroWithEquipment | null): boolean {
        if (!hero) {
            return false;
        }
        return Boolean(hero.casque && hero.plastron && hero.jambiere);
    }

    hasWeaponEquipped(hero: HeroWithEquipment | null): boolean {
        return Boolean(hero?.arme);
    }
}
