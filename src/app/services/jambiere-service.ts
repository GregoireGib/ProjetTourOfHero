import { Injectable } from '@angular/core';
import { JambiereInterface } from '../data/jambiereInterface';
import { addDoc, docData, Firestore, updateDoc } from '@angular/fire/firestore';
import { collection, collectionData, doc } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class JambiereService {
    private static url = 'jambieres';

    constructor(private firestore: Firestore) {}

    getJambieres(): Observable<JambiereInterface[]> {
        const collectionRef = collection(this.firestore, JambiereService.url);
        return collectionData(collectionRef, { idField: 'id' }) as Observable<JambiereInterface[]>;
    }

    getJambiere(id: string): Observable<JambiereInterface> {
        const docRef = doc(this.firestore, `${JambiereService.url}/${id}`);
        return docData(docRef, { idField: 'id' }) as Observable<JambiereInterface>;
    }

    async updateJambiere(jambiere: JambiereInterface): Promise<void> {
        if (!jambiere.id) throw new Error('La jambière doit avoir un identifiant.');
        const { id, ...data } = jambiere;
        const docRef = doc(this.firestore, `${JambiereService.url}/${id}`);
        await updateDoc(docRef, data);
    }

    addJambiere(jambiere: Omit<JambiereInterface, 'id'>): Promise<void> {
        const collectionRef = collection(this.firestore, JambiereService.url);
        return addDoc(collectionRef, jambiere).then(() => {});
    }
}
