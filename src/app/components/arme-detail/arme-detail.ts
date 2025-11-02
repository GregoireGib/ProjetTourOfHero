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
    armeImages = [
        { url: '/armes/epee.jpeg', name: 'Épée' },
        { url: '/armes/arc.jpg', name: 'Arc' },
        { url: '/armes/baton.jpg', name: 'Bâton' },
        { url: '/armes/hache.jpg', name: 'Hache' },
    ];

    // Image sélectionnée (par défaut la première)
    selectedImage = this.armeImages[0].url;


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
            this.selectedImage = this.armeImages[0].url;
            this.armeForm.patchValue({ imageUrl: this.selectedImage });
            return;
        }

        this.armeDetail.getArme(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (a) => {
                    this.arme = a;
                    this.armeForm.patchValue(a);
                    this.selectedImage = a.imageUrl ?? this.armeImages[0].url;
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
            if (!this.arme) {
                // Mode création
                await this.armeDetail.addArme(armeData);
                this.messageService.add(`✅ Arme ${armeData.name} créée avec succès !`);
            } else {
                // Mode mise à jour
                const updateArme = { ...this.arme, ...armeData };
                await this.armeDetail.updateArme(updateArme);
                this.messageService.add(`✅ ${updateArme.name} mise à jour avec succès !`);
            }

            setTimeout(() => {
                this.router.navigate(['/dashboard']);
            }, 300);

        } catch (err) {
            console.error('Erreur sauvegarde arme:', err);
            this.messageService.add(`❌ Erreur lors de la sauvegarde : ${err}`);
        }
    }

    selectImage(url: string): void {
        this.selectedImage = url;
        this.armeForm.patchValue({ imageUrl: url });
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
    }
}
