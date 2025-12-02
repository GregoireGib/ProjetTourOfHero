import { Injectable } from '@angular/core';
import { ArmeInterface } from '../data/armeInterface';
import { addDoc, deleteDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class ArmeService {
    private static url = 'armes';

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

    getArmes(): Observable<ArmeInterface[]> {
        const armesCollection = collection(this.firestore, ArmeService.url);
        const armesQuery = query(armesCollection, where('userId', '==', this.requireUserId()));
        return collectionData(armesQuery, { idField: 'id' }) as Observable<ArmeInterface[]>;
    }

    getArme(id: string): Observable<ArmeInterface> {
        const armeDocRef = doc(this.firestore, ArmeService.url + "/" + id);
        return docData(armeDocRef, { idField: 'id' }).pipe(
            map((arme) => this.enforceOwnership(arme as ArmeInterface))
        ) as Observable<ArmeInterface>;
    }

    async updateArme(arme: ArmeInterface): Promise<void> {
        if (!arme.id) throw new Error('L\'arme doit avoir un ID pour être mise à jour.');
        this.enforceOwnership(arme);
        const { id, ...data } = arme;

        const docRef = doc(this.firestore, `${ArmeService.url}/${arme.id}`);
        await updateDoc(docRef, data);
    }

    addArme(arme: Omit<ArmeInterface, 'id' | 'userId'>): Promise<void> {
        const armeCollection = collection(this.firestore, ArmeService.url);
        const payload: Omit<ArmeInterface, 'id'> = {
            ...arme,
            userId: this.requireUserId(),
        };
        return addDoc(armeCollection, payload).then(() => {});
    }

    async deleteArme(arme: ArmeInterface): Promise<void> {
        if (!arme.id) {
            throw new Error("L'arme doit avoir un identifiant pour être supprimée.");
        }
        this.enforceOwnership(arme);
        const docRef = doc(this.firestore, `${ArmeService.url}/${arme.id}`);
        await deleteDoc(docRef);
    }
}
