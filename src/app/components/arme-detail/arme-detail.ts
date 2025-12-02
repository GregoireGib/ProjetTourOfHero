import { Component, inject, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, UpperCasePipe } from '@angular/common';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {
    AbstractControl,
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    ValidationErrors,
    ValidatorFn,
    Validators
} from '@angular/forms';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from '../../services/messageService';
import { StorageService } from '../../services/storage.service';


@Component({
    selector: 'app-hero-detail',
    standalone: true,
    imports: [
        CommonModule,
        UpperCasePipe,
        RouterLink,
        ReactiveFormsModule
    ],
    templateUrl: './arme-detail.html',
    styleUrl: './arme-detail.css'
})
export class ArmeDetail implements OnInit, OnDestroy {
    // propriétés et injections
    private armeDetail = inject(ArmeService);
    private route = inject(ActivatedRoute);
    private fb = inject(FormBuilder);
    private messageService = inject(MessageService);
    private router = inject(Router);
    private storageService = inject(StorageService);

    previewUrl = '/armes/epee.jpeg';
    private objectUrl?: string;
    selectedFile?: File;
    uploading = false;
    isDeleting = false;


    armeForm!: FormGroup;
    private destroy$ = new Subject<void>();

    @Input() arme?: ArmeInterface;

    ngOnInit(): void {
        this.armeForm = this.fb.group(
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
            // Mode création
            this.arme = undefined;
            this.previewUrl = '/armes/epee.jpeg';
            this.armeForm.patchValue({ imageUrl: '' });
            return;
        }

        this.armeDetail.getArme(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (a) => {
                    this.arme = a;
                    const { userId: _userId, ...formValue } = a;
                    this.armeForm.patchValue(formValue);
                    this.previewUrl = a.imageUrl ?? '/armes/epee.jpeg';
                },
                error: (err) => console.error('Erreur récupération de l\'arme :', err)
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
            return total != 0 ? { totalPoints: { total } } : null;
        };
    }

    private zeroPointsValidator(): ValidatorFn{
        return (control: AbstractControl): ValidationErrors | null => {
            const group = control as FormGroup;
            const attaque = Number(group.get('attaque')?.value ?? 0);
            const esquive = Number(group.get('esquive')?.value ?? 0);
            const pv = Number(group.get('pv')?.value ?? 0);
            const degats = Number(group.get('degats')?.value ?? 0);

            const total = attaque == 0 && esquive == 0 && pv == 0 && degats == 0;
            return total ? { zeroPoints: { total } } : null;
        }
    }

    async onSubmit(): Promise<void> {
        if (this.armeForm.invalid) {
            this.armeForm.markAllAsTouched();
            return;
        }

        const armeData = this.armeForm.value;

        try {
            let imageUrl = this.armeForm.get('imageUrl')?.value as string | undefined;

            if (this.selectedFile) {
                this.uploading = true;
                imageUrl = await this.storageService.uploadFile('armes', this.selectedFile);
            }

            const normalizedImageUrl = imageUrl?.trim() ?? '';

            if (!this.arme) {
                // Mode création
                const newArme = {
                    ...armeData,
                    imageUrl: normalizedImageUrl,
                } satisfies Omit<ArmeInterface, 'id' | 'userId'>;
                await this.armeDetail.addArme(newArme);
                this.messageService.add(`✅ Arme ${armeData.name} créée avec succès !`);
            } else {
                // Mode mise à jour
                const oldImageUrl = this.arme.imageUrl;
                const updateArme: ArmeInterface = {
                    ...this.arme,
                    ...armeData,
                    imageUrl: normalizedImageUrl,
                };
                await this.armeDetail.updateArme(updateArme);
                if (this.selectedFile && oldImageUrl && oldImageUrl !== updateArme.imageUrl) {
                    await this.storageService.deleteFileByUrl(oldImageUrl);
                }
                this.messageService.add(`✅ ${updateArme.name} mise à jour avec succès !`);
            }

            setTimeout(() => {
                this.router.navigate(['/dashboard']);
            }, 300);

        } catch (err) {
            console.error('Erreur sauvegarde arme:', err);
            this.messageService.add(`❌ Erreur lors de la sauvegarde : ${err}`);
        } finally {
            this.uploading = false;
        }
    }


    get name() { return this.armeForm.get('name'); }
    get totalExceeded() { return this.armeForm.hasError('totalPoints'); }
    get zeroPoints() { return this.armeForm.hasError('zeroPoints'); }

    get totalPoints() {
        const group = this.armeForm as FormGroup;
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
        this.armeForm.patchValue({ imageUrl: '' });
    }

    async confirmDelete(): Promise<void> {
        if (!this.arme || !this.arme.id || this.isDeleting) {
            return;
        }
        const shouldDelete = window.confirm(
            `Êtes-vous sûr de vouloir supprimer l'arme ${this.arme.name} ? Cette action est définitive.`
        );
        if (!shouldDelete) {
            return;
        }
        this.isDeleting = true;
        try {
            await this.armeDetail.deleteArme(this.arme);
            if (this.arme.imageUrl) {
                await this.storageService.deleteFileByUrl(this.arme.imageUrl);
            }
            this.messageService.add(`🗑️ Arme ${this.arme.name} supprimée.`);
            await this.router.navigate(['/armes']);
        } catch (error) {
            console.error('Erreur suppression arme:', error);
            this.messageService.add(`❌ Erreur lors de la suppression : ${error}`);
        } finally {
            this.isDeleting = false;
        }
    }
}
