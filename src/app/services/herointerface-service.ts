import { Injectable } from '@angular/core';
import { HeroInterface } from '../data/heroInterface';
import { addDoc, deleteDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class HerointerfaceService {
    // URL d'accès aux documents sur Firebase
    private static url = 'heroes';
    constructor(private firestore: Firestore, private auth: AuthService) {}

    private requireUserId(): string {
        const userId = this.auth.currentUserId;
        if (!userId) {
            throw new Error('Utilisateur non authentifié.');
        }
        return userId;
    }

    private enforceOwnership<T extends { userId: string }>(entity: T): T {
        const userId = this.requireUserId();
        if (entity.userId !== userId) {
            throw new Error('Accès non autorisé à cette ressource.');
        }
        return entity;
    }
    getHeroes(): Observable<HeroInterface[]> {
        // get a reference to the hero collection
        const heroCollection = collection(this.firestore, HerointerfaceService.url);
        const userHeroesQuery = query(heroCollection, where('userId', '==', this.requireUserId()));
        return collectionData(userHeroesQuery, { idField: 'id' }) as Observable<HeroInterface[]>;
    }

    getHero(id: string): Observable<HeroInterface> {
        const heroDocRef = doc(this.firestore, HerointerfaceService.url + "/" + id);
        return docData(heroDocRef, { idField: 'id' }).pipe(
            map((hero) => this.enforceOwnership(hero as HeroInterface))
        ) as Observable<HeroInterface>;
    }

    async updateHero(hero: HeroInterface): Promise<void> {
        if (!hero.id) throw new Error('Le héros doit avoir un ID pour être mis à jour.');
        this.enforceOwnership(hero);
        const { id, ...data } = hero;

        const docRef = doc(this.firestore, `${HerointerfaceService.url}/${hero.id}`);
        await updateDoc(docRef, data);
    }

    addHero(hero: Omit<HeroInterface, 'id' | 'userId'>): Promise<void> {
        const heroCollection = collection(this.firestore, HerointerfaceService.url);
        const payload: Omit<HeroInterface, 'id'> = {
            ...hero,
            userId: this.requireUserId(),
        };
        return addDoc(heroCollection, payload).then(() => {});
    }

    async deleteHero(hero: HeroInterface): Promise<void> {
        if (!hero.id) {
            throw new Error('Le héros doit avoir un ID pour être supprimé.');
        }
        this.enforceOwnership(hero);
        const docRef = doc(this.firestore, `${HerointerfaceService.url}/${hero.id}`);
        await deleteDoc(docRef);
    }
}
