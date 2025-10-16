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



    heroForm!: FormGroup;
    private destroy$ = new Subject<void>();

    @Input() hero?: HeroInterface;

    ngOnInit(): void {
        this.heroForm = this.fb.group(
            {
                name: ['', [Validators.required, Validators.minLength(2)]],
                attaque: [0, [Validators.required, Validators.min(1)]],
                esquive: [0, [Validators.required, Validators.min(1)]],
                pv: [0, [Validators.required, Validators.min(1)]],
                degats: [0, [Validators.required, Validators.min(1)]],
            },
            { validators: [this.totalPointsValidator()] }
        );

        const id = this.route.snapshot.paramMap.get('id');
        if (!id) {
            console.error('Aucun id en paramètre');
            return;
        }

        this.heroService.getHero(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (h) => {
                    this.hero = h;
                    this.heroForm.patchValue(h);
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

    async onSubmit(): Promise<void> {
        if (!this.hero || this.heroForm.invalid) {
            this.heroForm.markAllAsTouched();
            return;
        }

        const updatedHero = { ...this.hero, ...this.heroForm.value };

        try {
            await this.heroService.updateHero(updatedHero);
            this.hero = updatedHero;
            if(this.hero) {
                this.messageService.add(`✅ ${this.hero.name} a été mis à jour avec succès !`);
            }
            setTimeout(() => {
                this.router.navigate(['/dashboard']);
            }, 200);
        } catch (err) {
            console.error('Erreur updateDoc:', err);
            this.messageService.add(` Erreur lors de la mise à jour du héros : ${err}`);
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

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
