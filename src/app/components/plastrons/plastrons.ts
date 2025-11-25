import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PlastronInterface } from '../../data/plastronInterface';
import { PlastronService } from '../../services/plastron-service';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';

@Component({
    selector: 'app-plastrons',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './plastrons.html',
    styleUrl: './plastrons.css',
})
export class Plastrons implements OnInit {
    plastrons: PlastronInterface[] = [];
    filteredPlastrons: PlastronInterface[] = [];
    sortedPlastrons: PlastronInterface[] = [];

    private plastronService = inject(PlastronService);

    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';
    searchName = '';

    ngOnInit(): void {
        this.loadPlastrons();
    }

    loadPlastrons(): void {
        this.plastronService.getPlastrons().subscribe({
            next: (plastrons) => {
                this.plastrons = plastrons;
                this.applyFiltersAndSort();
            },
            error: (err) => console.error('Erreur chargement plastrons:', err),
        });
    }

    applyFiltersAndSort(): void {
        this.filteredPlastrons = this.plastrons.filter((plastron) =>
            plastron.name.toLowerCase().includes(this.searchName.toLowerCase().trim())
        );

        if (!this.sortColumn || !this.sortDirection) {
            this.sortedPlastrons = [...this.filteredPlastrons];
            return;
        }

        this.sortedPlastrons = [...this.filteredPlastrons].sort((a, b) => {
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
