import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CasqueInterface } from '../../data/casqueInterface';
import { CasqueService } from '../../services/casque-service';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';

@Component({
    selector: 'app-casques',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './casques.html',
    styleUrl: './casques.css',
})
export class Casques implements OnInit {
    casques: CasqueInterface[] = [];
    filteredCasques: CasqueInterface[] = [];
    sortedCasques: CasqueInterface[] = [];

    private casqueService = inject(CasqueService);

    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';
    searchName = '';

    ngOnInit(): void {
        this.loadCasques();
    }

    loadCasques(): void {
        this.casqueService.getCasques().subscribe({
            next: (casques) => {
                this.casques = casques;
                this.applyFiltersAndSort();
            },
            error: (err) => console.error('Erreur chargement casques:', err),
        });
    }

    applyFiltersAndSort(): void {
        this.filteredCasques = this.casques.filter((casque) =>
            casque.name.toLowerCase().includes(this.searchName.toLowerCase().trim())
        );

        if (!this.sortColumn || !this.sortDirection) {
            this.sortedCasques = [...this.filteredCasques];
            return;
        }

        this.sortedCasques = [...this.filteredCasques].sort((a, b) => {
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
