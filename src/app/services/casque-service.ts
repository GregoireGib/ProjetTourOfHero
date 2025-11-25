import { Injectable } from '@angular/core';
import { CasqueInterface } from '../data/casqueInterface';
import { addDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class CasqueService {
    private static url = 'casques';

    constructor(private firestore: Firestore) {}

    getCasques(): Observable<CasqueInterface[]> {
        const collectionRef = collection(this.firestore, CasqueService.url);
        return collectionData(collectionRef, { idField: 'id' }) as Observable<CasqueInterface[]>;
    }

    getCasque(id: string): Observable<CasqueInterface> {
        const docRef = doc(this.firestore, `${CasqueService.url}/${id}`);
        return docData(docRef, { idField: 'id' }) as Observable<CasqueInterface>;
    }

    async updateCasque(casque: CasqueInterface): Promise<void> {
        if (!casque.id) throw new Error('Le casque doit avoir un identifiant.');
        const { id, ...data } = casque;
        const docRef = doc(this.firestore, `${CasqueService.url}/${id}`);
        await updateDoc(docRef, data);
    }

    addCasque(casque: Omit<CasqueInterface, 'id'>): Promise<void> {
        const collectionRef = collection(this.firestore, CasqueService.url);
        return addDoc(collectionRef, casque).then(() => {});
    }
}
