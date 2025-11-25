import { Injectable } from '@angular/core';
import {
    deleteObject,
    getDownloadURL,
    ref,
    Storage,
    uploadBytes,
} from '@angular/fire/storage';

@Injectable({ providedIn: 'root' })
export class StorageService {
    constructor(private storage: Storage) {}

    async uploadFile(folder: 'heroes' | 'armes' | 'casques' | 'plastrons' | 'jambieres', file: File): Promise<string> {
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
        const timestamp = Date.now();
        const storageRef = ref(this.storage, `${folder}/${timestamp}-${sanitizedName}`);
        await uploadBytes(storageRef, file, {
            contentType: file.type || undefined,
        });
        return getDownloadURL(storageRef);
    }

    async deleteFileByUrl(url?: string | null): Promise<void> {
        if (!url) return;
        const path = this.extractPathFromUrl(url);
        if (!path) return;
        const fileRef = ref(this.storage, path);
        try {
            await deleteObject(fileRef);
        } catch (err) {
            console.warn('Suppression image ignorée:', err);
        }
    }

    private extractPathFromUrl(url: string): string | null {
        const match = url.match(/\/o\/([^?]+)/);
        if (!match || match.length < 2) {
            return null;
        }
        return decodeURIComponent(match[1]);
    }
}
