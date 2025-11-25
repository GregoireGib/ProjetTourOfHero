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
import { JambiereService } from '../../services/jambiere-service';
import { JambiereInterface } from '../../data/jambiereInterface';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from '../../services/messageService';
import { StorageService } from '../../services/storage.service';

@Component({
    selector: 'app-jambiere-detail',
    standalone: true,
    imports: [CommonModule, RouterLink, ReactiveFormsModule],
    templateUrl: './jambiere-detail.html',
    styleUrl: './jambiere-detail.css',
})
export class JambiereDetail implements OnInit, OnDestroy {
    private jambiereService = inject(JambiereService);
    private route = inject(ActivatedRoute);
    private fb = inject(FormBuilder);
    private messageService = inject(MessageService);
    private router = inject(Router);
    private storageService = inject(StorageService);

    previewUrl = '/jambieres/1.jpeg';
    private objectUrl?: string;
    selectedFile?: File;
    uploading = false;

    jambiereForm!: FormGroup;
    private destroy$ = new Subject<void>();

    @Input() jambiere?: JambiereInterface;

    ngOnInit(): void {
        this.jambiereForm = this.fb.group(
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
            this.jambiere = undefined;
            this.previewUrl = '/jambieres/1.jpeg';
            this.jambiereForm.patchValue({ imageUrl: '' });
            return;
        }

        this.jambiereService
            .getJambiere(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (j) => {
                    this.jambiere = j;
                    const { userId: _userId, ...formValue } = j;
                    this.jambiereForm.patchValue(formValue);
                    this.previewUrl = j.imageUrl ?? '/jambieres/1.jpeg';
                },
                error: (err) => console.error('Erreur récupération de la jambière:', err),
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
        if (this.jambiereForm.invalid) {
            this.jambiereForm.markAllAsTouched();
            return;
        }

        const jambiereData = this.jambiereForm.value;

        try {
            let imageUrl = this.jambiereForm.get('imageUrl')?.value as string | undefined;

            if (this.selectedFile) {
                this.uploading = true;
                imageUrl = await this.storageService.uploadFile('jambieres', this.selectedFile);
            }

            const normalizedImageUrl = imageUrl?.trim() ?? '';

            if (!this.jambiere) {
                const newJambiere = {
                    ...jambiereData,
                    imageUrl: normalizedImageUrl,
                } satisfies Omit<JambiereInterface, 'id' | 'userId'>;
                await this.jambiereService.addJambiere(newJambiere);
                this.messageService.add(`Jambière ${jambiereData.name} créée avec succès.`);
            } else {
                const oldImageUrl = this.jambiere.imageUrl;
                const updatedJambiere: JambiereInterface = {
                    ...this.jambiere,
                    ...jambiereData,
                    imageUrl: normalizedImageUrl,
                };
                await this.jambiereService.updateJambiere(updatedJambiere);
                if (this.selectedFile && oldImageUrl && oldImageUrl !== updatedJambiere.imageUrl) {
                    await this.storageService.deleteFileByUrl(oldImageUrl);
                }
                this.messageService.add(`Jambière ${updatedJambiere.name} mise à jour.`);
            }

            setTimeout(() => {
                this.router.navigate(['/jambieres']);
            }, 300);
        } catch (err) {
            console.error('Erreur sauvegarde jambière:', err);
            this.messageService.add(`Erreur lors de la sauvegarde: ${err}`);
        } finally {
            this.uploading = false;
        }
    }

    get name() {
        return this.jambiereForm.get('name');
    }
    get totalExceeded() {
        return this.jambiereForm.hasError('totalPoints');
    }
    get zeroPoints() {
        return this.jambiereForm.hasError('zeroPoints');
    }

    get totalPoints() {
        const group = this.jambiereForm as FormGroup;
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
        this.jambiereForm.patchValue({ imageUrl: '' });
    }
}
