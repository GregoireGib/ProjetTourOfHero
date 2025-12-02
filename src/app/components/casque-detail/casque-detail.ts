import { Component, inject, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
    AbstractControl,
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    ValidationErrors,
    ValidatorFn,
    Validators,
} from '@angular/forms';
import { CasqueService } from '../../services/casque-service';
import { CasqueInterface } from '../../data/casqueInterface';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from '../../services/messageService';
import { StorageService } from '../../services/storage.service';

@Component({
    selector: 'app-casque-detail',
    standalone: true,
    imports: [CommonModule, RouterLink, ReactiveFormsModule],
    templateUrl: './casque-detail.html',
    styleUrl: './casque-detail.css',
})
export class CasqueDetail implements OnInit, OnDestroy {
    private casqueService = inject(CasqueService);
    private route = inject(ActivatedRoute);
    private fb = inject(FormBuilder);
    private messageService = inject(MessageService);
    private router = inject(Router);
    private storageService = inject(StorageService);

    previewUrl = '/casques/1.jpeg';
    private objectUrl?: string;
    selectedFile?: File;
    uploading = false;
    isDeleting = false;

    casqueForm!: FormGroup;
    private destroy$ = new Subject<void>();

    @Input() casque?: CasqueInterface;

    ngOnInit(): void {
        this.casqueForm = this.fb.group(
            {
                name: ['', [Validators.required, Validators.minLength(2)]],
                attaque: [0, [Validators.required]],
                esquive: [0, [Validators.required]],
                pv: [0, [Validators.required]],
                degats: [0, [Validators.required]],
                imageUrl: [''],
            },
            { validators: [this.totalPointsValidator(), this.zeroPointsValidator()] }
        );

        const id = this.route.snapshot.paramMap.get('id');
        if (id === 'new' || !id) {
            this.casque = undefined;
            this.previewUrl = '/casques/1.jpeg';
            this.casqueForm.patchValue({ imageUrl: '' });
            return;
        }

        this.casqueService
            .getCasque(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (c) => {
                    this.casque = c;
                    const { userId: _userId, ...formValue } = c;
                    this.casqueForm.patchValue(formValue);
                    this.previewUrl = c.imageUrl ?? '/casques/1.jpeg';
                },
                error: (err) => console.error("Erreur récupération du casque:", err),
            });
    }

    private totalPointsValidator(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const group = control as FormGroup;
            const attaque = Number(group.get('attaque')?.value ?? 0);
            const esquive = Number(group.get('esquive')?.value ?? 0);
            const pv = Number(group.get('pv')?.value ?? 0);
            const degats = Number(group.get('degats')?.value ?? 0);

            const total = attaque + esquive + pv + degats;
            return total !== 0 ? { totalPoints: { total } } : null;
        };
    }

    private zeroPointsValidator(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const group = control as FormGroup;
            const attaque = Number(group.get('attaque')?.value ?? 0);
            const esquive = Number(group.get('esquive')?.value ?? 0);
            const pv = Number(group.get('pv')?.value ?? 0);
            const degats = Number(group.get('degats')?.value ?? 0);

            const allZero = attaque === 0 && esquive === 0 && pv === 0 && degats === 0;
            return allZero ? { zeroPoints: { total: 0 } } : null;
        };
    }

    async onSubmit(): Promise<void> {
        if (this.casqueForm.invalid) {
            this.casqueForm.markAllAsTouched();
            return;
        }

        const casqueData = this.casqueForm.value;

        try {
            let imageUrl = this.casqueForm.get('imageUrl')?.value as string | undefined;

            if (this.selectedFile) {
                this.uploading = true;
                imageUrl = await this.storageService.uploadFile('casques', this.selectedFile);
            }

            const normalizedImageUrl = imageUrl?.trim() ?? '';

            if (!this.casque) {
                const newCasque = {
                    ...casqueData,
                    imageUrl: normalizedImageUrl,
                } satisfies Omit<CasqueInterface, 'id' | 'userId'>;
                await this.casqueService.addCasque(newCasque);
                this.messageService.add(`Casque ${casqueData.name} créé avec succès.`);
            } else {
                const oldImageUrl = this.casque.imageUrl;
                const updatedCasque: CasqueInterface = {
                    ...this.casque,
                    ...casqueData,
                    imageUrl: normalizedImageUrl,
                };
                await this.casqueService.updateCasque(updatedCasque);
                if (this.selectedFile && oldImageUrl && oldImageUrl !== updatedCasque.imageUrl) {
                    await this.storageService.deleteFileByUrl(oldImageUrl);
                }
                this.messageService.add(`Casque ${updatedCasque.name} mis à jour.`);
            }

            setTimeout(() => {
                this.router.navigate(['/casques']);
            }, 300);
        } catch (err) {
            console.error('Erreur sauvegarde casque:', err);
            this.messageService.add(`Erreur lors de la sauvegarde: ${err}`);
        } finally {
            this.uploading = false;
        }
    }

    get name() {
        return this.casqueForm.get('name');
    }
    get totalExceeded() {
        return this.casqueForm.hasError('totalPoints');
    }
    get zeroPoints() {
        return this.casqueForm.hasError('zeroPoints');
    }

    get totalPoints() {
        const group = this.casqueForm as FormGroup;
        const attaque = Number(group.get('attaque')?.value ?? 0);
        const esquive = Number(group.get('esquive')?.value ?? 0);
        const pv = Number(group.get('pv')?.value ?? 0);
        const degats = Number(group.get('degats')?.value ?? 0);
        return attaque + esquive + pv + degats;
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        if (this.objectUrl) {
            URL.revokeObjectURL(this.objectUrl);
        }
    }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (!input.files || input.files.length === 0) {
            return;
        }
        const file = input.files[0];
        if (this.objectUrl) {
            URL.revokeObjectURL(this.objectUrl);
        }
        this.selectedFile = file;
        this.objectUrl = URL.createObjectURL(file);
        this.previewUrl = this.objectUrl;
        this.casqueForm.patchValue({ imageUrl: '' });
    }

    async confirmDelete(): Promise<void> {
        if (!this.casque || !this.casque.id || this.isDeleting) {
            return;
        }
        const shouldDelete = window.confirm(
            `Êtes-vous sûr de vouloir supprimer le casque ${this.casque.name} ? Cette action est définitive.`
        );
        if (!shouldDelete) {
            return;
        }
        this.isDeleting = true;
        try {
            await this.casqueService.deleteCasque(this.casque);
            if (this.casque.imageUrl) {
                await this.storageService.deleteFileByUrl(this.casque.imageUrl);
            }
            this.messageService.add(`🗑️ Casque ${this.casque.name} supprimé.`);
            await this.router.navigate(['/casques']);
        } catch (error) {
            console.error('Erreur suppression casque:', error);
            this.messageService.add(`Erreur lors de la suppression: ${error}`);
        } finally {
            this.isDeleting = false;
        }
    }
}
