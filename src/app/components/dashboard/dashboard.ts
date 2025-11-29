import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HeroInterface } from '../../data/heroInterface';
import { HerointerfaceService } from '../../services/herointerface-service';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';
import { CasqueService } from '../../services/casque-service';
import { PlastronService } from '../../services/plastron-service';
import { JambiereService } from '../../services/jambiere-service';
import { CasqueInterface } from '../../data/casqueInterface';
import { PlastronInterface } from '../../data/plastronInterface';
import { JambiereInterface } from '../../data/jambiereInterface';

type StatKey = 'attaque' | 'esquive' | 'pv' | 'degats';
type EquipmentSlotKey = 'arme' | 'casque' | 'plastron' | 'jambiere';
type AnyEquipment = ArmeInterface | CasqueInterface | PlastronInterface | JambiereInterface;
type DashboardHero = HeroInterface & {
    armeData?: ArmeInterface;
    casqueData?: CasqueInterface;
    plastronData?: PlastronInterface;
    jambiereData?: JambiereInterface;
};

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.html',
    imports: [
        CommonModule,
        RouterLink,
        NgClass
    ],
    styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit {
    heroes: DashboardHero[] = [];
    readonly equipmentSlots: Array<{
        key: EquipmentSlotKey;
        label: string;
        fallback: string;
        emptyLabel: string;
    }> = [
        {
            key: 'arme',
            label: $localize`:@@equipment.slot.weapon:Arme`,
            fallback: '/armes/epee.jpeg',
            emptyLabel: $localize`:@@equipment.slot.notEquipped:Non équipé`
        },
        {
            key: 'casque',
            label: $localize`:@@equipment.slot.helmet:Casque`,
            fallback: '/casques/1.jpeg',
            emptyLabel: $localize`:@@equipment.slot.notEquipped:Non équipé`
        },
        {
            key: 'plastron',
            label: $localize`:@@equipment.slot.chestplate:Plastron`,
            fallback: '/plastrons/1.jpeg',
            emptyLabel: $localize`:@@equipment.slot.notEquipped:Non équipé`
        },
        {
            key: 'jambiere',
            label: $localize`:@@equipment.slot.greaves:Jambière`,
            fallback: '/jambieres/1.jpeg',
            emptyLabel: $localize`:@@equipment.slot.notEquipped:Non équipé`
        }
    ];

    private readonly slotPropMap: Record<EquipmentSlotKey, keyof DashboardHero> = {
        arme: 'armeData',
        casque: 'casqueData',
        plastron: 'plastronData',
        jambiere: 'jambiereData'
    };

    private heroService = inject(HerointerfaceService);
    private armeService = inject(ArmeService);
    private casqueService = inject(CasqueService);
    private plastronService = inject(PlastronService);
    private jambiereService = inject(JambiereService);

    ngOnInit(): void {
        this.loadHeroes();
    }

    loadHeroes(): void {
        this.heroService.getHeroes().subscribe({
            next: (heroes) => {
                this.heroes = heroes.slice(0, 5);
                this.heroes.forEach((hero, i) => {
                    this.loadHeroEquipments(hero, i);
                });
            },
            error: (err) => console.error('Erreur chargement héros:', err),
        });
    }

    private loadHeroEquipments(hero: HeroInterface, index: number): void {
        if (hero.arme) {
            this.armeService.getArme(hero.arme).subscribe({
                next: (arme) => (this.heroes[index].armeData = arme),
                error: (err) => console.error(`Erreur arme du héros ${hero.name}:`, err),
            });
        }

        if (hero.casque) {
            this.casqueService.getCasque(hero.casque).subscribe({
                next: (casque) => (this.heroes[index].casqueData = casque),
                error: (err) => console.error(`Erreur casque du héros ${hero.name}:`, err),
            });
        }

        if (hero.plastron) {
            this.plastronService.getPlastron(hero.plastron).subscribe({
                next: (plastron) => (this.heroes[index].plastronData = plastron),
                error: (err) => console.error(`Erreur plastron du héros ${hero.name}:`, err),
            });
        }

        if (hero.jambiere) {
            this.jambiereService.getJambiere(hero.jambiere).subscribe({
                next: (jambiere) => (this.heroes[index].jambiereData = jambiere),
                error: (err) => console.error(`Erreur jambière du héros ${hero.name}:`, err),
            });
        }
    }

    hasAnyEquipment(hero: DashboardHero): boolean {
        return Boolean(hero.armeData || hero.casqueData || hero.plastronData || hero.jambiereData);
    }

    getStatBonus(hero: DashboardHero, stat: StatKey): number {
        const equipments = [
            hero.armeData,
            hero.casqueData,
            hero.plastronData,
            hero.jambiereData
        ];
        return equipments.reduce((total, item) => total + Number(item?.[stat] ?? 0), 0);
    }

    formatBonus(value: number): string {
        if (value > 0) {
            return `+${value}`;
        }
        return value.toString();
    }

    getBonusClassFromValue(value: number): 'positive' | 'negative' | 'zero' {
        if (value > 0) return 'positive';
        if (value < 0) return 'negative';
        return 'zero';
    }

    getEquipmentDisplay(hero: DashboardHero): Array<{
        key: EquipmentSlotKey;
        label: string;
        fallback: string;
        emptyLabel: string;
        data?: AnyEquipment;
    }> {
        return this.equipmentSlots.map((slot) => ({
            ...slot,
            data: this.getEquipmentData(hero, slot.key)
        }));
    }

    private getEquipmentData(hero: DashboardHero, slot: EquipmentSlotKey): AnyEquipment | undefined {
        const prop = this.slotPropMap[slot];
        return hero[prop] as AnyEquipment | undefined;
    }
}
