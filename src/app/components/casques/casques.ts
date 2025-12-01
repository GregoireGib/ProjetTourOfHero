import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CasqueInterface } from '../../data/casqueInterface';
import { CasqueService } from '../../services/casque-service';
import { TableauEquipement } from '../tableau-equipement/tableau-equipement';

@Component({
    selector: 'app-casques',
    standalone: true,
    imports: [CommonModule, RouterLink, TableauEquipement],
    templateUrl: './casques.html',
    styleUrl: './casques.css',
})
export class Casques implements OnInit {
    casques: CasqueInterface[] = [];
    readonly searchPlaceholder = $localize`:@@helmets.searchPlaceholder:Rechercher un casque...`;
    readonly emptyMessage = $localize`:@@helmets.table.empty:Aucun casque à afficher pour le moment.`;

    private casqueService = inject(CasqueService);

    ngOnInit(): void {
        this.loadCasques();
    }

    loadCasques(): void {
        this.casqueService.getCasques().subscribe({
            next: (casques) => {
                this.casques = casques;
            },
            error: (err) => console.error('Erreur chargement casques:', err),
        });
    }
}
