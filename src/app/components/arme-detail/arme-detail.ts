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
            },
            { validators: [this.totalPointsValidator(), this.zeroPointsValidator()] }
        );

        const id = this.route.snapshot.paramMap.get('id');
        if (!id) {
            console.error('Aucun id en paramètre');
            return;
        }

        this.armeDetail.getArme(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (h) => {
                    this.arme = h;
                    this.armeForm.patchValue(h);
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
        if (!this.arme || this.armeForm.invalid) {
            this.armeForm.markAllAsTouched();
            return;
        }

        const updateArme = { ...this.arme, ...this.armeForm.value };

        try {
            await this.armeDetail.updateArme(updateArme);
            this.arme = updateArme;
            if(this.arme) {
                this.messageService.add(`✅ ${this.arme.name} a été mis à jour avec succès !`);
            }
            setTimeout(() => {
                this.router.navigate(['/dashboard']);
            }, 200);
        } catch (err) {
            console.error('Erreur updateDoc:', err);
            this.messageService.add(` Erreur lors de la mise à jour de l'arme : ${err}`);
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
    }
}
