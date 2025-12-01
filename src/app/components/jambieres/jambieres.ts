import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { JambiereInterface } from '../../data/jambiereInterface';
import { JambiereService } from '../../services/jambiere-service';
import { TableauEquipement } from '../tableau-equipement/tableau-equipement';

@Component({
    selector: 'app-jambieres',
    standalone: true,
    imports: [CommonModule, RouterLink, TableauEquipement],
    templateUrl: './jambieres.html',
    styleUrl: './jambieres.css',
})
export class Jambieres implements OnInit {
    jambieres: JambiereInterface[] = [];
    readonly searchPlaceholder = $localize`:@@greaves.searchPlaceholder:Rechercher une jambière...`;
    readonly emptyMessage = $localize`:@@greaves.table.empty:Aucune jambière à afficher pour le moment.`;

    private jambiereService = inject(JambiereService);

    ngOnInit(): void {
        this.loadJambieres();
    }

    loadJambieres(): void {
        this.jambiereService.getJambieres().subscribe({
            next: (jambieres) => {
                this.jambieres = jambieres;
            },
            error: (err) => console.error('Erreur chargement jambières:', err),
        });
    }
}
