import { Injectable } from '@angular/core';
import { JambiereInterface } from '../data/jambiereInterface';
import { addDoc, deleteDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class JambiereService {
    private static url = 'jambieres';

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

    getJambieres(): Observable<JambiereInterface[]> {
        const collectionRef = collection(this.firestore, JambiereService.url);
        const userQuery = query(collectionRef, where('userId', '==', this.requireUserId()));
        return collectionData(userQuery, { idField: 'id' }) as Observable<JambiereInterface[]>;
    }

    getJambiere(id: string): Observable<JambiereInterface> {
        const docRef = doc(this.firestore, `${JambiereService.url}/${id}`);
        return docData(docRef, { idField: 'id' }).pipe(
            map((jambiere) => this.enforceOwnership(jambiere as JambiereInterface))
        ) as Observable<JambiereInterface>;
    }

    async updateJambiere(jambiere: JambiereInterface): Promise<void> {
        if (!jambiere.id) throw new Error('La jambière doit avoir un identifiant.');
        this.enforceOwnership(jambiere);
        const { id, ...data } = jambiere;
        const docRef = doc(this.firestore, `${JambiereService.url}/${id}`);
        await updateDoc(docRef, data);
    }

    addJambiere(jambiere: Omit<JambiereInterface, 'id' | 'userId'>): Promise<void> {
        const collectionRef = collection(this.firestore, JambiereService.url);
        const payload: Omit<JambiereInterface, 'id'> = {
            ...jambiere,
            userId: this.requireUserId(),
        };
        return addDoc(collectionRef, payload).then(() => {});
    }

    async deleteJambiere(jambiere: JambiereInterface): Promise<void> {
        if (!jambiere.id) {
            throw new Error('La jambière doit avoir un identifiant.');
        }
        this.enforceOwnership(jambiere);
        const docRef = doc(this.firestore, `${JambiereService.url}/${jambiere.id}`);
        await deleteDoc(docRef);
    }
}
