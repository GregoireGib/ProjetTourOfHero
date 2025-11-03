import { Component, inject, OnInit } from '@angular/core';
import {CommonModule, NgClass} from '@angular/common';
import { RouterLink } from '@angular/router';
import { HeroInterface } from '../../data/heroInterface';
import { HerointerfaceService } from '../../services/herointerface-service';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.html',
    imports: [
        RouterLink,
        NgClass
    ],
    styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit {
    heroes: (HeroInterface & { armeData?: ArmeInterface })[] = [];
    private heroService = inject(HerointerfaceService);
    private armeService = inject(ArmeService);

    ngOnInit(): void {
        this.loadHeroes();
    }

    loadHeroes(): void {
        this.heroService.getHeroes().subscribe({
            next: (heroes) => {
                this.heroes = heroes.slice(0, 5);
                this.heroes.forEach((hero, i) => {
                    if (hero.arme) {
                        this.armeService.getArme(hero.arme).subscribe({
                            next: (arme) => (this.heroes[i].armeData = arme),
                            error: (err) => console.error(`Erreur arme du héros ${hero.name}:`, err),
                        });
                    }
                });
            },
            error: (err) => console.error('Erreur chargement héros:', err),
        });
    }
}
