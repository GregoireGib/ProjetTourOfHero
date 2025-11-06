import { Injectable } from '@angular/core';
import {HeroInterface} from '../data/heroInterface';
import {addDoc, deleteDoc, docData, Firestore, updateDoc} from '@angular/fire/firestore';
import { collection, collectionData, doc } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class HerointerfaceService {
    // URL d'accès aux documents sur Firebase
    private static url = 'heroes';
    constructor(private firestore: Firestore) {
    }
    getHeroes(): Observable<HeroInterface[]> {
        // get a reference to the hero collection
        const heroCollection = collection(this.firestore, HerointerfaceService.url);
        ///////////
        // Solution 1 : Transformation en une liste d'objets "prototype" de type Hero
        // get documents (data) from the collection using collectionData
        return collectionData(heroCollection, { idField: 'id' }) as Observable<HeroInterface[]>;
    }

    getHero(id: string): Observable<HeroInterface> {
        const heroDocRef = doc(this.firestore, HerointerfaceService.url + "/" + id);
        return docData(heroDocRef, { idField: 'id' }) as Observable<HeroInterface>;
    }

    async updateHero(hero: HeroInterface): Promise<void> {
        if (!hero.id) throw new Error('Le héros doit avoir un ID pour être mis à jour.');
        const { id, ...data } = hero;

        const docRef = doc(this.firestore, `${HerointerfaceService.url}/${hero.id}`);
        await updateDoc(docRef, data);
    }

    addHero(hero: Omit<HeroInterface, 'id'>): Promise<void> {
        const heroCollection = collection(this.firestore, HerointerfaceService.url);
        return addDoc(heroCollection, hero).then(() => {});
    }
}
