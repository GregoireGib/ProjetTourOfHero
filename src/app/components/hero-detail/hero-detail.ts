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
import { HerointerfaceService } from '../../services/herointerface-service';
import { HeroInterface } from '../../data/heroInterface';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from '../../services/messageService';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';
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
    templateUrl: './hero-detail.html',
    styleUrl: './hero-detail.css'
})
export class HeroDetail implements OnInit, OnDestroy {
    // propriétés et injections
    private heroService = inject(HerointerfaceService);
    private route = inject(ActivatedRoute);
    private fb = inject(FormBuilder);
    private messageService = inject(MessageService);
    private router = inject(Router);
    private armeService = inject(ArmeService);
    private storageService = inject(StorageService);

    showArmeModal = false;
    armes: ArmeInterface[] = [];
    armeData?: ArmeInterface;


    previewUrl = '/heros/1.jpg';
    private objectUrl?: string;
    selectedFile?: File;
    uploading = false;

    heroForm!: FormGroup;
    private destroy$ = new Subject<void>();

    @Input() hero?: HeroInterface;

    ngOnInit(): void {
        this.heroForm = this.fb.group(
            {
                name: ['', [Validators.required, Validators.minLength(2)]],
                attaque: [1, [Validators.required, Validators.min(1)]],
                esquive: [1, [Validators.required, Validators.min(1)]],
                pv: [1, [Validators.required, Validators.min(1)]],
                degats: [1, [Validators.required, Validators.min(1)]],
                arme: [''],
                imageUrl: [''],
            },
            { validators: [this.totalPointsValidator(), this.minCaracValidator()] }
        );

        const id = this.route.snapshot.paramMap.get('id');

        if (id === 'new' || !id) {
            // Mode création
            this.hero = undefined;
            this.heroForm.patchValue({ imageUrl: '' });
            this.previewUrl = '/heros/1.jpg';
            return;
        }

        this.heroService.getHero(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (h) => {
                    this.hero = h;
                    const { userId: _userId, ...formValue } = h;
                    this.heroForm.patchValue(formValue);
                    this.previewUrl = h.imageUrl ?? '/heros/1.jpg';


                    if (h.arme) {
                        this.armeService.getArme(h.arme)
                            .pipe(takeUntil(this.destroy$))
                            .subscribe({
                                next: (arme) => this.armeData = arme,
                                error: (err) => console.error('Erreur récupération arme :', err)
                            });
                    }
                },
                error: (err) => console.error('Erreur récupération héros :', err)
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
            return total > 40 ? { totalPointsExceeded: { total, limit: 40 } } : null;
        };
    }

    private minCaracValidator(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const group = control as FormGroup;
            const attaque = Number(group.get('attaque')?.value ?? 0);
            const esquive = Number(group.get('esquive')?.value ?? 0);
            const pv = Number(group.get('pv')?.value ?? 0);
            const degats = Number(group.get('degats')?.value ?? 0);

            // Si pas d’arme équipée
            if (!this.armeData) return null;

            const arme = this.armeData;
            const newAttaque = attaque + (arme.attaque ?? 0);
            const newEsquive = esquive + (arme.esquive ?? 0);
            const newPv = pv + (arme.pv ?? 0);
            const newDegats = degats + (arme.degats ?? 0);

            if (newAttaque < 1 || newEsquive < 1 || newPv < 1 || newDegats < 1) {
                return { minCarac: true };
            }

            return null;
        };
    }


    async onSubmit(): Promise<void> {
        if (this.heroForm.invalid) {
            this.heroForm.markAllAsTouched();
            return;
        }

        const heroData = this.heroForm.value;

        try {
            let imageUrl = this.heroForm.get('imageUrl')?.value as string | undefined;

            if (this.selectedFile) {
                this.uploading = true;
                imageUrl = await this.storageService.uploadFile('heroes', this.selectedFile);
            }

            const normalizedImageUrl = imageUrl?.trim() ?? '';

            if (!this.hero) {
                // Création d'un nouveau héros
                const newHero = {
                    ...heroData,
                    imageUrl: normalizedImageUrl,
                } satisfies Omit<HeroInterface, 'id' | 'userId'>;
                await this.heroService.addHero(newHero);
                this.messageService.add(`✅ Héros ${heroData.name} créé avec succès !`);
            } else {
                // Mise à jour
                const oldImageUrl = this.hero.imageUrl;
                const updatedHero: HeroInterface = {
                    ...this.hero,
                    ...heroData,
                    imageUrl: normalizedImageUrl,
                };
                await this.heroService.updateHero(updatedHero);
                if (this.selectedFile && oldImageUrl && oldImageUrl !== updatedHero.imageUrl) {
                    await this.storageService.deleteFileByUrl(oldImageUrl);
                }
                this.messageService.add(`✅ ${updatedHero.name} a été mis à jour avec succès !`);
            }

            setTimeout(() => {
                this.router.navigate(['/dashboard']);
            }, 200);

        } catch (err) {
            console.error('Erreur sauvegarde héros:', err);
            this.messageService.add(`❌ Erreur lors de la sauvegarde : ${err}`);
        } finally {
            this.uploading = false;
        }
    }


    get name() { return this.heroForm.get('name'); }
    get totalExceeded() { return this.heroForm.hasError('totalPointsExceeded'); }

    get totalPoints() {
        const group = this.heroForm as FormGroup;
        const attaque = Number(group.get('attaque')?.value ?? 0);
        const esquive = Number(group.get('esquive')?.value ?? 0);
        const pv = Number(group.get('pv')?.value ?? 0);
        const degats = Number(group.get('degats')?.value ?? 0);
        return attaque + esquive + pv + degats;
    }

    openArmeModal(): void {
        this.showArmeModal = true;
        // Charger la liste des armes
        this.armeService.getArmes().subscribe({
            next: (armes) => (this.armes = armes),
            error: (err) => console.error('Erreur chargement armes:', err)
        });
    }

    closeArmeModal(): void {
        this.showArmeModal = false;
    }

    selectArme(arme: ArmeInterface): void {
        this.armeData = arme;
        this.heroForm.patchValue({ arme: arme.id });
        this.messageService.add(` ${arme.name} a été sélectionnée !`);
        this.heroForm.updateValueAndValidity();


        this.showArmeModal = false;
    }

    retirerArme(): void {
        this.heroForm.patchValue({ arme: '' });
        this.armeData = undefined;
        this.messageService.add(`Arme retirée !`);
        this.heroForm.updateValueAndValidity();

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
        this.heroForm.patchValue({ imageUrl: '' });
    }
}
