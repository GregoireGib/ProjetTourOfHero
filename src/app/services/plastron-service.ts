import { Injectable } from '@angular/core';
import { PlastronInterface } from '../data/plastronInterface';
import { addDoc, deleteDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class PlastronService {
    private static url = 'plastrons';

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

    getPlastrons(): Observable<PlastronInterface[]> {
        const collectionRef = collection(this.firestore, PlastronService.url);
        const userQuery = query(collectionRef, where('userId', '==', this.requireUserId()));
        return collectionData(userQuery, { idField: 'id' }) as Observable<PlastronInterface[]>;
    }

    getPlastron(id: string): Observable<PlastronInterface> {
        const docRef = doc(this.firestore, `${PlastronService.url}/${id}`);
        return docData(docRef, { idField: 'id' }).pipe(
            map((plastron) => this.enforceOwnership(plastron as PlastronInterface))
        ) as Observable<PlastronInterface>;
    }

    async updatePlastron(plastron: PlastronInterface): Promise<void> {
        if (!plastron.id) throw new Error('Le plastron doit avoir un identifiant.');
        this.enforceOwnership(plastron);
        const { id, ...data } = plastron;
        const docRef = doc(this.firestore, `${PlastronService.url}/${id}`);
        await updateDoc(docRef, data);
    }

    addPlastron(plastron: Omit<PlastronInterface, 'id' | 'userId'>): Promise<void> {
        const collectionRef = collection(this.firestore, PlastronService.url);
        const payload: Omit<PlastronInterface, 'id'> = {
            ...plastron,
            userId: this.requireUserId(),
        };
        return addDoc(collectionRef, payload).then(() => {});
    }

    async deletePlastron(plastron: PlastronInterface): Promise<void> {
        if (!plastron.id) {
            throw new Error('Le plastron doit avoir un identifiant.');
        }
        this.enforceOwnership(plastron);
        const docRef = doc(this.firestore, `${PlastronService.url}/${plastron.id}`);
        await deleteDoc(docRef);
    }
}
