import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HeroInterface } from '../../data/heroInterface';
import { HerointerfaceService } from '../../services/herointerface-service';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';
type StatKey = 'attaque' | 'esquive' | 'pv' | 'degats';
type HeroWithArme = HeroInterface & { armeData?: ArmeInterface | null };

@Component({
    selector: 'app-heroes',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './heroes.html',
    styleUrl: './heroes.css',
})
export class Heroes implements OnInit {
    heroes: HeroWithArme[] = [];
    filteredHeroes: HeroWithArme[] = [];
    sortedHeroes: HeroWithArme[] = [];

    private heroService = inject(HerointerfaceService);
    private armeService = inject(ArmeService);

    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';

    private readonly statColumns: ReadonlyArray<StatKey> = ['attaque', 'esquive', 'pv', 'degats'];

    searchName = '';
    selectedArme = '';

    availableArmes: ArmeInterface[] = [];

    ngOnInit(): void {
        this.loadHeroes();
        this.loadArmes();
    }

    loadHeroes(): void {
        this.heroService.getHeroes().subscribe({
            next: (heroes) => {
                this.heroes = heroes;
                this.applyFiltersAndSort();

                this.heroes.forEach((hero, i) => {
                    if (hero.arme) {
                        this.armeService.getArme(hero.arme).subscribe({
                            next: (arme) => {
                                this.heroes[i].armeData = arme;
                                this.applyFiltersAndSort();
                            },
                            error: (err) => console.error(`Erreur arme du héros ${hero.name}:`, err),
                        });
                    }
                });
            },
            error: (err) => console.error('Erreur chargement héros:', err),
        });
    }

    loadArmes(): void {
        this.armeService.getArmes().subscribe({
            next: (armes) => (this.availableArmes = armes),
            error: (err) => console.error('Erreur chargement armes:', err),
        });
    }

    /** Applique filtres et tri */
    applyFiltersAndSort(): void {
        //  Filtrage
        this.filteredHeroes = this.heroes.filter((hero) => {
            const matchesName = hero.name
                .toLowerCase()
                .includes(this.searchName.toLowerCase().trim());
            const matchesArme =
                !this.selectedArme ||
                (hero.armeData && hero.armeData.name === this.selectedArme);
            return matchesName && matchesArme;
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

    getTotalStat(hero: HeroWithArme, stat: StatKey): number {
        return (hero[stat] ?? 0) + (hero.armeData?.[stat] ?? 0);
    }

    private isStatColumn(column: SortColumn): column is StatKey {
        return this.statColumns.includes(column as StatKey);
    }
}
