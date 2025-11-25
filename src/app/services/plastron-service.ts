import { Injectable } from '@angular/core';
import { PlastronInterface } from '../data/plastronInterface';
import { addDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class PlastronService {
    private static url = 'plastrons';

    constructor(private firestore: Firestore) {}

    getPlastrons(): Observable<PlastronInterface[]> {
        const collectionRef = collection(this.firestore, PlastronService.url);
        return collectionData(collectionRef, { idField: 'id' }) as Observable<PlastronInterface[]>;
    }

    getPlastron(id: string): Observable<PlastronInterface> {
        const docRef = doc(this.firestore, `${PlastronService.url}/${id}`);
        return docData(docRef, { idField: 'id' }) as Observable<PlastronInterface>;
    }

    async updatePlastron(plastron: PlastronInterface): Promise<void> {
        if (!plastron.id) throw new Error('Le plastron doit avoir un identifiant.');
        const { id, ...data } = plastron;
        const docRef = doc(this.firestore, `${PlastronService.url}/${id}`);
        await updateDoc(docRef, data);
    }

    addPlastron(plastron: Omit<PlastronInterface, 'id'>): Promise<void> {
        const collectionRef = collection(this.firestore, PlastronService.url);
        return addDoc(collectionRef, plastron).then(() => {});
    }
}
