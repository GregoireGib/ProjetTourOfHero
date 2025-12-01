import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PlastronInterface } from '../../data/plastronInterface';
import { PlastronService } from '../../services/plastron-service';
import { TableauEquipement } from '../tableau-equipement/tableau-equipement';

@Component({
    selector: 'app-plastrons',
    standalone: true,
    imports: [CommonModule, RouterLink, TableauEquipement],
    templateUrl: './plastrons.html',
    styleUrl: './plastrons.css',
})
export class Plastrons implements OnInit {
    plastrons: PlastronInterface[] = [];
    readonly searchPlaceholder = $localize`:@@chestplates.searchPlaceholder:Rechercher un plastron...`;
    readonly emptyMessage = $localize`:@@chestplates.table.empty:Aucun plastron à afficher pour le moment.`;

    private plastronService = inject(PlastronService);

    ngOnInit(): void {
        this.loadPlastrons();
    }

    loadPlastrons(): void {
        this.plastronService.getPlastrons().subscribe({
            next: (plastrons) => {
                this.plastrons = plastrons;
            },
            error: (err) => console.error('Erreur chargement plastrons:', err),
        });
    }
}
