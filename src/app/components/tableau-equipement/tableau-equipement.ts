import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { RouterLink } from '@angular/router';

type SortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type SortDirection = 'asc' | 'desc' | '';

export type EquipmentTableItem = {
    id: string;
    name: string;
    imageUrl?: string | null;
    attaque?: number | null;
    esquive?: number | null;
    pv?: number | null;
    degats?: number | null;
};

@Component({
    selector: 'app-tableau-equipement',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './tableau-equipement.html',
    styleUrl: './tableau-equipement.css',
})
export class TableauEquipement implements OnChanges {
    @Input({ required: true }) items: EquipmentTableItem[] | null = [];
    @Input({ required: true }) detailRoute = '';
    @Input() fallbackImage = '';
    @Input() searchPlaceholder = $localize`:@@equipment.table.searchPlaceholder:Rechercher un équipement...`;
    @Input() emptyMessage = $localize`:@@equipment.table.empty:Aucun équipement à afficher pour le moment.`;

    searchTerm = '';
    sortColumn: SortColumn = 'name';
    sortDirection: SortDirection = 'desc';
    filteredItems: EquipmentTableItem[] = [];
    sortedItems: EquipmentTableItem[] = [];

    ngOnChanges(): void {
        this.applyFiltersAndSort();
    }

    onSearch(event: Event): void {
        this.searchTerm = (event.target as HTMLInputElement)?.value ?? '';
        this.applyFiltersAndSort();
    }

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

    getSortState(column: SortColumn): SortDirection {
        return this.sortColumn === column ? this.sortDirection : '';
    }

    getDetailLink(id: string): string[] {
        if (!this.detailRoute) {
            return ['/'];
        }

        return this.detailRoute.startsWith('/')
            ? [this.detailRoute, id]
            : ['/', this.detailRoute, id];
    }

    resolveImage(item: EquipmentTableItem): string {
        return item.imageUrl?.trim() || this.fallbackImage;
    }

    private applyFiltersAndSort(): void {
        const baseItems = this.items ?? [];
        const normalizedTerm = this.searchTerm.trim().toLowerCase();

        this.filteredItems = normalizedTerm
            ? baseItems.filter((item) => item.name?.toLowerCase().includes(normalizedTerm))
            : [...baseItems];

        if (!this.sortColumn || !this.sortDirection) {
            this.sortedItems = [...this.filteredItems];
            return;
        }

        this.sortedItems = [...this.filteredItems].sort((a, b) => {
            const aVal = (a as Record<string, unknown>)[this.sortColumn];
            const bVal = (b as Record<string, unknown>)[this.sortColumn];

            if (aVal == null) return 1;
            if (bVal == null) return -1;

            if (typeof aVal === 'string' && typeof bVal === 'string') {
                return this.sortDirection === 'asc'
                    ? aVal.localeCompare(bVal)
                    : bVal.localeCompare(aVal);
            }

            const numericA = Number(aVal ?? 0);
            const numericB = Number(bVal ?? 0);
            return this.sortDirection === 'asc' ? numericA - numericB : numericB - numericA;
        });
    }
}
