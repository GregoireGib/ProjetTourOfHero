import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HeroInterface } from '../../data/heroInterface';
import { HerointerfaceService } from '../../services/herointerface-service';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';
import { CasqueInterface } from '../../data/casqueInterface';
import { PlastronInterface } from '../../data/plastronInterface';
import { JambiereInterface } from '../../data/jambiereInterface';
import { CasqueService } from '../../services/casque-service';
import { PlastronService } from '../../services/plastron-service';
import { JambiereService } from '../../services/jambiere-service';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';
type StatKey = 'attaque' | 'esquive' | 'pv' | 'degats';
type EquipmentSlotKey = 'arme' | 'casque' | 'plastron' | 'jambiere';
type HeroWithEquipment = HeroInterface & {
    armeData?: ArmeInterface | null;
    casqueData?: CasqueInterface | null;
    plastronData?: PlastronInterface | null;
    jambiereData?: JambiereInterface | null;
};

const EQUIPMENT_DETAIL_ROUTES: Record<EquipmentSlotKey, string> = {
    arme: '/arme-detail',
    casque: '/casque-detail',
    plastron: '/plastron-detail',
    jambiere: '/jambiere-detail',
};

@Component({
    selector: 'app-heroes',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './heroes.html',
    styleUrl: './heroes.css',
})
export class Heroes implements OnInit {
    heroes: HeroWithEquipment[] = [];
    filteredHeroes: HeroWithEquipment[] = [];
    sortedHeroes: HeroWithEquipment[] = [];

    private heroService = inject(HerointerfaceService);
    private armeService = inject(ArmeService);
    private casqueService = inject(CasqueService);
    private plastronService = inject(PlastronService);
    private jambiereService = inject(JambiereService);

    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';

    private readonly statColumns: ReadonlyArray<StatKey> = ['attaque', 'esquive', 'pv', 'degats'];

    searchName = '';
    selectedArme = '';
    selectedCasque = '';
    selectedPlastron = '';
    selectedJambiere = '';

    availableArmes: ArmeInterface[] = [];
    availableCasques: CasqueInterface[] = [];
    availablePlastrons: PlastronInterface[] = [];
    availableJambieres: JambiereInterface[] = [];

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
        },
    ];

    private readonly slotPropMap: Record<EquipmentSlotKey, keyof HeroWithEquipment> = {
        arme: 'armeData',
        casque: 'casqueData',
        plastron: 'plastronData',
        jambiere: 'jambiereData',
    };

    ngOnInit(): void {
        this.loadHeroes();
        this.loadArmes();
        this.loadCasques();
        this.loadPlastrons();
        this.loadJambieres();
    }

    loadHeroes(): void {
        this.heroService.getHeroes().subscribe({
            next: (heroes) => {
                this.heroes = heroes;
                this.applyFiltersAndSort();

                this.heroes.forEach((hero, i) => {
                    this.loadHeroEquipment(hero, i);
                });
            },
            error: (err) => console.error('Erreur chargement héros:', err),
        });
    }

    private loadHeroEquipment(hero: HeroInterface, index: number): void {
        if (hero.arme) {
            this.armeService.getArme(hero.arme).subscribe({
                next: (arme) => {
                    this.heroes[index].armeData = arme;
                    this.applyFiltersAndSort();
                },
                error: (err) => console.error(`Erreur arme du héros ${hero.name}:`, err),
            });
        }

        if (hero.casque) {
            this.casqueService.getCasque(hero.casque).subscribe({
                next: (casque) => {
                    this.heroes[index].casqueData = casque;
                    this.applyFiltersAndSort();
                },
                error: (err) => console.error(`Erreur casque du héros ${hero.name}:`, err),
            });
        }

        if (hero.plastron) {
            this.plastronService.getPlastron(hero.plastron).subscribe({
                next: (plastron) => {
                    this.heroes[index].plastronData = plastron;
                    this.applyFiltersAndSort();
                },
                error: (err) => console.error(`Erreur plastron du héros ${hero.name}:`, err),
            });
        }

        if (hero.jambiere) {
            this.jambiereService.getJambiere(hero.jambiere).subscribe({
                next: (jambiere) => {
                    this.heroes[index].jambiereData = jambiere;
                    this.applyFiltersAndSort();
                },
                error: (err) => console.error(`Erreur jambière du héros ${hero.name}:`, err),
            });
        }
    }

    loadArmes(): void {
        this.armeService.getArmes().subscribe({
            next: (armes) => (this.availableArmes = armes),
            error: (err) => console.error('Erreur chargement armes:', err),
        });
    }

    loadCasques(): void {
        this.casqueService.getCasques().subscribe({
            next: (casques) => (this.availableCasques = casques),
            error: (err) => console.error('Erreur chargement casques:', err),
        });
    }

    loadPlastrons(): void {
        this.plastronService.getPlastrons().subscribe({
            next: (plastrons) => (this.availablePlastrons = plastrons),
            error: (err) => console.error('Erreur chargement plastrons:', err),
        });
    }

    loadJambieres(): void {
        this.jambiereService.getJambieres().subscribe({
            next: (jambieres) => (this.availableJambieres = jambieres),
            error: (err) => console.error('Erreur chargement jambières:', err),
        });
    }

    /** Applique filtres et tri */
    applyFiltersAndSort(): void {
        //  Filtrage
        this.filteredHeroes = this.heroes.filter((hero) => {
            const matchesName = hero.name
                .toLowerCase()
                .includes(this.searchName.toLowerCase().trim());
            const matchesArme = this.matchesEquipmentSelection(hero, 'arme', this.selectedArme);
            const matchesCasque = this.matchesEquipmentSelection(hero, 'casque', this.selectedCasque);
            const matchesPlastron = this.matchesEquipmentSelection(hero, 'plastron', this.selectedPlastron);
            const matchesJambiere = this.matchesEquipmentSelection(hero, 'jambiere', this.selectedJambiere);

            return matchesName && matchesArme && matchesCasque && matchesPlastron && matchesJambiere;
        });

        // Tri
        if (!this.sortColumn || !this.sortDirection) {
            this.sortedHeroes = [...this.filteredHeroes];
            return;
        }

        this.sortedHeroes = [...this.filteredHeroes].sort((a, b) => {
            const column = this.sortColumn;
            const isStatColumn = this.isStatColumn(column);
            const aVal = isStatColumn
                ? this.getTotalStat(a, column)
                : (a as any)[column];
            const bVal = isStatColumn
                ? this.getTotalStat(b, column)
                : (b as any)[column];

            if (aVal == null) return 1;
            if (bVal == null) return -1;

            if (typeof aVal === 'string') {
                return this.sortDirection === 'asc'
                    ? aVal.localeCompare(bVal)
                    : bVal.localeCompare(aVal);
            } else {
                return this.sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
            }
        });
    }

    /** Gestion du tri */
    onSort(column: SortColumn): void {
        if (this.sortColumn === column) {
            if (this.sortDirection === 'desc') {
                this.sortDirection = 'asc';
            } else if (this.sortDirection === 'asc') {
                this.sortDirection = '';
                this.sortColumn = '';
            } else {
                this.sortDirection = 'desc';
            }
        } else {
            this.sortColumn = column;
            this.sortDirection = 'desc';
        }
        this.applyFiltersAndSort();
    }

    /** Récupère l’état du tri pour les icônes */
    getSortState(column: SortColumn): SortDirection {
        return this.sortColumn === column ? this.sortDirection : '';
    }

    /** Recherche nom */
    onSearchName(event: Event): void {
        this.searchName = (event.target as HTMLInputElement).value;
        this.applyFiltersAndSort();
    }

    /** Filtre arme */
    onSelectArme(event: Event): void {
        this.selectedArme = (event.target as HTMLSelectElement).value;
        this.applyFiltersAndSort();
    }

    onSelectCasque(event: Event): void {
        this.selectedCasque = (event.target as HTMLSelectElement).value;
        this.applyFiltersAndSort();
    }

    onSelectPlastron(event: Event): void {
        this.selectedPlastron = (event.target as HTMLSelectElement).value;
        this.applyFiltersAndSort();
    }

    onSelectJambiere(event: Event): void {
        this.selectedJambiere = (event.target as HTMLSelectElement).value;
        this.applyFiltersAndSort();
    }

    getTotalStat(hero: HeroWithEquipment, stat: StatKey): number {
        const baseValue = Number(hero[stat] ?? 0);
        const equipmentBonus = this.getEquipmentList(hero).reduce(
            (total, equipment) => total + Number(equipment?.[stat] ?? 0),
            0
        );
        return baseValue + equipmentBonus;
    }

    getEquipmentDisplay(hero: HeroWithEquipment): Array<{
        key: EquipmentSlotKey;
        label: string;
        fallback: string;
        emptyLabel: string;
        data?: ArmeInterface | CasqueInterface | PlastronInterface | JambiereInterface | null;
    }> {
        return this.equipmentSlots.map((slot) => ({
            ...slot,
            data: this.getEquipmentData(hero, slot.key),
        }));
    }

    private isStatColumn(column: SortColumn): column is StatKey {
        return this.statColumns.includes(column as StatKey);
    }

    private matchesEquipmentSelection(hero: HeroWithEquipment, slot: EquipmentSlotKey, selectedId: string): boolean {
        if (!selectedId) {
            return true;
        }
        const heroSlotId = (hero as HeroInterface)[slot];
        if (heroSlotId === selectedId) {
            return true;
        }
        const data = this.getEquipmentData(hero, slot);
        return data?.id === selectedId;
    }

    private getEquipmentList(hero: HeroWithEquipment): Array<ArmeInterface | CasqueInterface | PlastronInterface | JambiereInterface | null | undefined> {
        return [hero.armeData, hero.casqueData, hero.plastronData, hero.jambiereData];
    }

    private getEquipmentData(
        hero: HeroWithEquipment,
        slot: EquipmentSlotKey
    ): ArmeInterface | CasqueInterface | PlastronInterface | JambiereInterface | null | undefined {
        const prop = this.slotPropMap[slot];
        return hero[prop] as
            | ArmeInterface
            | CasqueInterface
            | PlastronInterface
            | JambiereInterface
            | null
            | undefined;
    }

    getEquipmentLink(slot: EquipmentSlotKey, id?: string | null): string[] | null {
        if (!id) {
            return null;
        }
        const route = EQUIPMENT_DETAIL_ROUTES[slot];
        return [route, id];
    }
}
