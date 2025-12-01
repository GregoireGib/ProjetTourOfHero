import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { CombatInterface } from '../../data/combatInterface';
import { CombatService } from '../../services/combat-service';
import { AuthService } from '../../services/auth.service';

@Component({
    selector: 'app-combats',
    standalone: true,
    templateUrl: './combats.html',
    styleUrl: './combats.css',
    imports: [CommonModule, RouterLink]
})
export class Combats implements OnInit, OnDestroy {
    private readonly combatService = inject(CombatService);
    private readonly authService = inject(AuthService);
    private readonly destroy$ = new Subject<void>();

    myCombats: CombatInterface[] = [];
    availableCombats: CombatInterface[] = [];
    isLoading = true;

    ngOnInit(): void {
        this.combatService
            .getCombats()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (combats) => {
                    this.isLoading = false;
                    this.splitCombats(combats);
                },
                error: (error) => {
                    console.error('Erreur lors du chargement des combats:', error);
                    this.isLoading = false;
                    this.myCombats = [];
                    this.availableCombats = [];
                }
            });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private splitCombats(combats: CombatInterface[]): void {
        const userId = this.authService.currentUserId;
        const normalizedCombats = [...combats].sort((a, b) => {
            const dateA = new Date(a.dateCreation).getTime();
            const dateB = new Date(b.dateCreation).getTime();
            return dateB - dateA;
        });

        if (!userId) {
            this.myCombats = [];
        } else {
            this.myCombats = normalizedCombats.filter((combat) =>
                combat.joueur1?.userId === userId || combat.joueur2?.userId === userId
            );
        }

        this.availableCombats = normalizedCombats.filter((combat) => {
            if (combat.statut !== 1) {
                return false;
            }
            if (!userId) {
                return true;
            }
            return combat.joueur1?.userId !== userId && combat.joueur2?.userId !== userId;
        });
    }

    trackByCombatId(_index: number, combat: CombatInterface): string {
        return combat.id;
    }

    formatDate(dateCreation: string): string {
        const date = new Date(dateCreation);
        if (Number.isNaN(date.getTime())) {
            return dateCreation;
        }
        return new Intl.DateTimeFormat('fr-FR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    getCombatStatusLabel(status: CombatInterface['statut']): string {
        switch (status) {
            case 1:
                return 'En attente';
            case 2:
                return 'En cours';
            case 3:
                return 'Terminé';
            default:
                return 'Inconnu';
        }
    }

    getCombatStatusClass(status: CombatInterface['statut']): string {
        if (status === 1) {
            return 'waiting';
        }
        if (status === 2) {
            return 'running';
        }
        if (status === 3) {
            return 'finished';
        }
        return '';
    }
}
