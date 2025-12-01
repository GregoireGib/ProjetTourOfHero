import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ArmeInterface } from '../../data/armeInterface';
import { ArmeService } from '../../services/arme-service';
import { TableauEquipement } from '../tableau-equipement/tableau-equipement';

@Component({
    selector: 'app-armes',
    standalone: true,
    imports: [CommonModule, RouterLink, TableauEquipement],
    templateUrl: './armes.html',
    styleUrl: './armes.css',
})
export class Armes implements OnInit {
    armes: ArmeInterface[] = [];
    readonly searchPlaceholder = $localize`:@@weapons.searchPlaceholder:Rechercher une arme...`;
    readonly emptyMessage = $localize`:@@weapons.table.empty:Aucune arme à afficher pour le moment.`;

    private armeService = inject(ArmeService);

    ngOnInit(): void {
        this.loadArmes();
    }

    loadArmes(): void {
        this.armeService.getArmes().subscribe({
            next: (armes) => {
                this.armes = armes;
            },
            error: (err) => console.error('Erreur chargement armes:', err),
        });
    }
}
