import {Component, inject, OnInit} from '@angular/core';
import {HeroInterface} from "../../data/heroInterface";
import {UpperCasePipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {HeroDetail} from '../hero-detail/hero-detail';
import {RouterLink} from '@angular/router';
import {HerointerfaceService} from '../../services/herointerface-service';

@Component({
    selector: 'app-heroes',
    imports: [
        UpperCasePipe,
        FormsModule,
        HeroDetail,
        RouterLink,
    ],
    standalone: true,
    templateUrl: './heroes.html',
    styleUrl: './heroes.css'
})
export class Heroes implements OnInit{
    heroes: HeroInterface[] = [];
    selectedHero?: HeroInterface;

    private heroService = inject(HerointerfaceService);

    onSelect(hero: HeroInterface): void {
        this.selectedHero = hero;
    }


    ngOnInit(): void {
        this.getHeroes();
    }

    getHeroes(): void {
        this.heroService.getHeroes()
            .subscribe(heroes => this.heroes = heroes);
    }

}
