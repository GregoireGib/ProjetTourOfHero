import { Injectable } from '@angular/core';
import {ArmeInterface} from '../data/armeInterface';
import {addDoc, docData, Firestore, updateDoc} from '@angular/fire/firestore';
import { collection, collectionData, doc } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import {HeroInterface} from '../data/heroInterface';

@Injectable({
  providedIn: 'root'
})
export class ArmeService {
    private static url = 'armes';

    constructor(private firestore: Firestore) {
    }

    getArmes(): Observable<ArmeInterface[]> {
        const armesCollection = collection(this.firestore, ArmeService.url);
        return collectionData(armesCollection, { idField: 'id' }) as Observable<ArmeInterface[]>;
    }

    getArme(id: string): Observable<ArmeInterface> {
        const armeDocRef = doc(this.firestore, ArmeService.url + "/" + id);
        return docData(armeDocRef, { idField: 'id' }) as Observable<ArmeInterface>;
    }

    async updateArme(arme: ArmeInterface): Promise<void> {
        if (!arme.id) throw new Error('L\'arme doit avoir un ID pour être mise à jour.');
        const { id, ...data } = arme;

        const docRef = doc(this.firestore, `${ArmeService.url}/${arme.id}`);
        await updateDoc(docRef, data);
    }

    addArme(arme: ArmeInterface): Promise<void> {
        const armeCollection = collection(this.firestore, 'armes');
        return addDoc(armeCollection, arme).then(() => {});
    }
}
