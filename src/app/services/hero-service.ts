
/*
import {inject, Injectable} from '@angular/core';
import {HeroInterface} from "../data/heroInterface";
import {HEROES} from "../data/mock-heroes";
import {Observable, of} from "rxjs";
import { MessageService } from './messageService';
import {Heroes} from '../components/heroes/heroes';

@Injectable({
    providedIn: 'root'
})
export class HeroService {

    private messageService = inject(MessageService);



    getHeroes(): Observable<HeroInterface[]> {
        //const heroes = of(HEROES);
        // Simulation d'une arrivée en retard des données
        const heroes: Observable<HeroInterface[]> = new Observable(observer => {
            observer.next(HEROES.slice(0,2)); // 2 éléments envoyés
            this.messageService.add('HeroService: fetched heroes');

            setTimeout(() => {
                observer.next(HEROES); observer.complete();
                this.messageService.add('HeroService: fetched heroes');

            }, 3000); });
        return heroes;
    }

    getHero(id: number): Observable<HeroInterface> {
        // For now, assume that a hero with the specified `id` always exists.
        // Error handling will be added in the next step of the tutorial.
        const hero = HEROES.find(h => h.id === id)!;
        this.messageService.add(`HeroService: fetched hero id=${id}`);
        return of(hero);
    }
}


 */
