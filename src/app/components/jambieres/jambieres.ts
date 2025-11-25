import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { JambiereInterface } from '../../data/jambiereInterface';
import { JambiereService } from '../../services/jambiere-service';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';

@Component({
    selector: 'app-jambieres',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './jambieres.html',
    styleUrl: './jambieres.css',
})
export class Jambieres implements OnInit {
    jambieres: JambiereInterface[] = [];
    filteredJambieres: JambiereInterface[] = [];
    sortedJambieres: JambiereInterface[] = [];

    private jambiereService = inject(JambiereService);

    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';
    searchName = '';

    ngOnInit(): void {
        this.loadJambieres();
    }

    loadJambieres(): void {
        this.jambiereService.getJambieres().subscribe({
            next: (jambieres) => {
                this.jambieres = jambieres;
                this.applyFiltersAndSort();
            },
            error: (err) => console.error('Erreur chargement jambières:', err),
        });
    }

    applyFiltersAndSort(): void {
        this.filteredJambieres = this.jambieres.filter((jambiere) =>
            jambiere.name.toLowerCase().includes(this.searchName.toLowerCase().trim())
        );

        if (!this.sortColumn || !this.sortDirection) {
            this.sortedJambieres = [...this.filteredJambieres];
            return;
        }

        this.sortedJambieres = [...this.filteredJambieres].sort((a, b) => {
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

    onSearchName(event: Event): void {
        this.searchName = (event.target as HTMLInputElement).value;
        this.applyFiltersAndSort();
    }
}
