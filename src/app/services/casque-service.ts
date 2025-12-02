import { Injectable } from '@angular/core';
import { CasqueInterface } from '../data/casqueInterface';
import { addDoc, deleteDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc, query, where } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class CasqueService {
    private static url = 'casques';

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

    getCasques(): Observable<CasqueInterface[]> {
        const collectionRef = collection(this.firestore, CasqueService.url);
        const casquesQuery = query(collectionRef, where('userId', '==', this.requireUserId()));
        return collectionData(casquesQuery, { idField: 'id' }) as Observable<CasqueInterface[]>;
    }

    getCasque(id: string): Observable<CasqueInterface> {
        const docRef = doc(this.firestore, `${CasqueService.url}/${id}`);
        return docData(docRef, { idField: 'id' }).pipe(
            map((casque) => this.enforceOwnership(casque as CasqueInterface))
        ) as Observable<CasqueInterface>;
    }

    async updateCasque(casque: CasqueInterface): Promise<void> {
        if (!casque.id) throw new Error('Le casque doit avoir un identifiant.');
        this.enforceOwnership(casque);
        const { id, ...data } = casque;
        const docRef = doc(this.firestore, `${CasqueService.url}/${id}`);
        await updateDoc(docRef, data);
    }

    addCasque(casque: Omit<CasqueInterface, 'id' | 'userId'>): Promise<void> {
        const collectionRef = collection(this.firestore, CasqueService.url);
        const payload: Omit<CasqueInterface, 'id'> = {
            ...casque,
            userId: this.requireUserId(),
        };
        return addDoc(collectionRef, payload).then(() => {});
    }

    async deleteCasque(casque: CasqueInterface): Promise<void> {
        if (!casque.id) {
            throw new Error('Le casque doit avoir un identifiant.');
        }
        this.enforceOwnership(casque);
        const docRef = doc(this.firestore, `${CasqueService.url}/${casque.id}`);
        await deleteDoc(docRef);
    }
}
