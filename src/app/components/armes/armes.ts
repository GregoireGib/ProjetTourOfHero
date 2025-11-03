import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ArmeInterface } from '../../data/armeInterface';
import { ArmeService } from '../../services/arme-service';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';

@Component({
    selector: 'app-armes',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './armes.html',
    styleUrl: './armes.css',
})
export class Armes implements OnInit {
    armes: ArmeInterface[] = [];
    filteredArmes: ArmeInterface[] = [];
    sortedArmes: ArmeInterface[] = [];

    private armeService = inject(ArmeService);

    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';
    searchName = '';

    ngOnInit(): void {
        this.loadArmes();
    }

    loadArmes(): void {
        this.armeService.getArmes().subscribe({
            next: (armes) => {
                this.armes = armes;
                this.applyFiltersAndSort();
            },
            error: (err) => console.error('Erreur chargement armes:', err),
        });
    }

    /** Filtrage + tri */
    applyFiltersAndSort(): void {
        // Filtrage par nom
        this.filteredArmes = this.armes.filter((arme) =>
            arme.name.toLowerCase().includes(this.searchName.toLowerCase().trim())
        );

        // Tri
        if (!this.sortColumn || !this.sortDirection) {
            this.sortedArmes = [...this.filteredArmes];
            return;
        }

        this.sortedArmes = [...this.filteredArmes].sort((a, b) => {
            const aVal = (a as any)[this.sortColumn];
            const bVal = (b as any)[this.sortColumn];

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

    /** Tri colonne */
    onSort(column: SortColumn): void {
        if (this.sortColumn === column) {
            if (this.sortDirection === 'desc') this.sortDirection = 'asc';
            else if (this.sortDirection === 'asc') {
                this.sortDirection = '';
                this.sortColumn = '';
            } else this.sortDirection = 'desc';
        } else {
            this.sortColumn = column;
            this.sortDirection = 'desc';
        }
        this.applyFiltersAndSort();
    }

    getSortState(column: SortColumn): SortDirection {
        return this.sortColumn === column ? this.sortDirection : '';
    }

    /** Recherche nom */
    onSearchName(event: Event): void {
        this.searchName = (event.target as HTMLInputElement).value;
        this.applyFiltersAndSort();
    }
}
