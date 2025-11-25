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
import { PlastronService } from '../../services/plastron-service';
import { PlastronInterface } from '../../data/plastronInterface';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from '../../services/messageService';
import { StorageService } from '../../services/storage.service';

@Component({
    selector: 'app-plastron-detail',
    standalone: true,
    imports: [CommonModule, RouterLink, ReactiveFormsModule],
    templateUrl: './plastron-detail.html',
    styleUrl: './plastron-detail.css',
})
export class PlastronDetail implements OnInit, OnDestroy {
    private plastronService = inject(PlastronService);
    private route = inject(ActivatedRoute);
    private fb = inject(FormBuilder);
    private messageService = inject(MessageService);
    private router = inject(Router);
    private storageService = inject(StorageService);

    previewUrl = '/plastrons/1.jpeg';
    private objectUrl?: string;
    selectedFile?: File;
    uploading = false;

    plastronForm!: FormGroup;
    private destroy$ = new Subject<void>();

    @Input() plastron?: PlastronInterface;

    ngOnInit(): void {
        this.plastronForm = this.fb.group(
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
            this.plastron = undefined;
            this.previewUrl = '/plastrons/1.jpeg';
            this.plastronForm.patchValue({ imageUrl: '' });
            return;
        }

        this.plastronService
            .getPlastron(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (p) => {
                    this.plastron = p;
                    const { userId: _userId, ...formValue } = p;
                    this.plastronForm.patchValue(formValue);
                    this.previewUrl = p.imageUrl ?? '/plastrons/1.jpeg';
                },
                error: (err) => console.error('Erreur récupération du plastron:', err),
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
        if (this.plastronForm.invalid) {
            this.plastronForm.markAllAsTouched();
            return;
        }

        const plastronData = this.plastronForm.value;

        try {
            let imageUrl = this.plastronForm.get('imageUrl')?.value as string | undefined;

            if (this.selectedFile) {
                this.uploading = true;
                imageUrl = await this.storageService.uploadFile('plastrons', this.selectedFile);
            }

            const normalizedImageUrl = imageUrl?.trim() ?? '';

            if (!this.plastron) {
                const newPlastron = {
                    ...plastronData,
                    imageUrl: normalizedImageUrl,
                } satisfies Omit<PlastronInterface, 'id' | 'userId'>;
                await this.plastronService.addPlastron(newPlastron);
                this.messageService.add(`Plastron ${plastronData.name} créé avec succès.`);
            } else {
                const oldImageUrl = this.plastron.imageUrl;
                const updatedPlastron: PlastronInterface = {
                    ...this.plastron,
                    ...plastronData,
                    imageUrl: normalizedImageUrl,
                };
                await this.plastronService.updatePlastron(updatedPlastron);
                if (this.selectedFile && oldImageUrl && oldImageUrl !== updatedPlastron.imageUrl) {
                    await this.storageService.deleteFileByUrl(oldImageUrl);
                }
                this.messageService.add(`Plastron ${updatedPlastron.name} mis à jour.`);
            }

            setTimeout(() => {
                this.router.navigate(['/plastrons']);
            }, 300);
        } catch (err) {
            console.error('Erreur sauvegarde plastron:', err);
            this.messageService.add(`Erreur lors de la sauvegarde: ${err}`);
        } finally {
            this.uploading = false;
        }
    }

    get name() {
        return this.plastronForm.get('name');
    }
    get totalExceeded() {
        return this.plastronForm.hasError('totalPoints');
    }
    get zeroPoints() {
        return this.plastronForm.hasError('zeroPoints');
    }

    get totalPoints() {
        const group = this.plastronForm as FormGroup;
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
        this.plastronForm.patchValue({ imageUrl: '' });
    }
}
