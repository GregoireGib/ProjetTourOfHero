import { Injectable } from '@angular/core';
import {
    Firestore,
    addDoc,
    collection,
    collectionData,
    deleteDoc,
    doc,
    docData,
    getDocs,
    orderBy,
    query,
    updateDoc,
    where
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { CombatInterface } from '../data/combatInterface';
import { MessageCombatInterface } from '../data/messageCombatInterface';

@Injectable({
    providedIn: 'root'
})
export class CombatService {
    private static readonly collectionPath = 'combats';
    private static readonly messagesCollectionPath = 'messagesCombats';

    constructor(private readonly firestore: Firestore) {}

    getCombats(): Observable<CombatInterface[]> {
        const combatsCollection = collection(this.firestore, CombatService.collectionPath);
        return collectionData(combatsCollection, { idField: 'id' }) as Observable<CombatInterface[]>;
    }

    getCombat(id: string): Observable<CombatInterface | undefined> {
        const combatDoc = doc(this.firestore, `${CombatService.collectionPath}/${id}`);
        return docData(combatDoc, { idField: 'id' }) as Observable<CombatInterface | undefined>;
    }

    getCombatMessages(combatId: string): Observable<MessageCombatInterface[]> {
        const messagesRef = collection(this.firestore, CombatService.messagesCollectionPath);
        const messagesQuery = query(
            messagesRef,
            where('combatId', '==', combatId),
            orderBy('date', 'asc')
        );
        return collectionData(messagesQuery, { idField: 'id' }) as Observable<MessageCombatInterface[]>;
    }

    async createCombat(payload: Omit<CombatInterface, 'id'>): Promise<string> {
        const combatsCollection = collection(this.firestore, CombatService.collectionPath);
        const docRef = await addDoc(combatsCollection, payload);
        return docRef.id;
    }

    async updateCombat(id: string, updatePayload: Partial<CombatInterface>): Promise<void> {
        const combatDoc = doc(this.firestore, `${CombatService.collectionPath}/${id}`);
        await updateDoc(combatDoc, updatePayload);
    }

    async addCombatMessage(message: Omit<MessageCombatInterface, 'id'>): Promise<void> {
        const messagesCollection = collection(this.firestore, CombatService.messagesCollectionPath);
        await addDoc(messagesCollection, message);
    }

    async deleteCombatAndMessages(combatId: string): Promise<void> {
        const combatDocRef = doc(this.firestore, `${CombatService.collectionPath}/${combatId}`);
        const messagesRef = collection(this.firestore, CombatService.messagesCollectionPath);
        const messagesQuery = query(messagesRef, where('combatId', '==', combatId));
        const snapshot = await getDocs(messagesQuery);
        const deleteMessagesPromises = snapshot.docs.map((messageDoc) => deleteDoc(messageDoc.ref));
        await Promise.all(deleteMessagesPromises);
        await deleteDoc(combatDocRef);
    }
}
