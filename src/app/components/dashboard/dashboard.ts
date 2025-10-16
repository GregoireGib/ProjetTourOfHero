import {Component, inject, OnInit} from '@angular/core';
import { HeroInterface } from '../../data/heroInterface';
import {RouterLink, RouterOutlet} from '@angular/router';
import {HerointerfaceService} from '../../services/herointerface-service';

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.html',
    imports: [
        RouterLink
    ],
    styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit {
    heroes: HeroInterface[] = [];

    private heroService = inject(HerointerfaceService);

    ngOnInit(): void {
        this.getHeroes();
    }

    getHeroes(): void {
        this.heroService.getHeroes()
            .subscribe(heroes => this.heroes = heroes.slice(0, 5));
    }
}
