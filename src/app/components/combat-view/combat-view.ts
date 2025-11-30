import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { CombatInterface } from '../../data/combatInterface';
import { CombatPlayerInterface } from '../../data/combatPlayerInterface';
import { HeroCombatInterface } from '../../data/heroCombatInterface';
import { MessageCombatInterface } from '../../data/messageCombatInterface';
import { CombatService } from '../../services/combat-service';
import { AuthService } from '../../services/auth.service';
import { HerointerfaceService } from '../../services/herointerface-service';
import { HeroInterface } from '../../data/heroInterface';
import { ArmeService } from '../../services/arme-service';
import { CasqueService } from '../../services/casque-service';
import { PlastronService } from '../../services/plastron-service';
import { JambiereService } from '../../services/jambiere-service';
import { ArmeInterface } from '../../data/armeInterface';
import { CasqueInterface } from '../../data/casqueInterface';
import { PlastronInterface } from '../../data/plastronInterface';
import { JambiereInterface } from '../../data/jambiereInterface';

@Component({
    selector: 'app-combat-view',
    standalone: true,
    templateUrl: './combat-view.html',
    styleUrl: './combat-view.css',
    imports: [CommonModule, ReactiveFormsModule]
})
export class CombatView implements OnInit, OnDestroy {
    private static readonly PLAYER_START_ROWS: Record<PlayerPosition, number> = {
        joueur1: 0,
        joueur2: 4
    };
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly combatService = inject(CombatService);
    private readonly authService = inject(AuthService);
    private readonly heroService = inject(HerointerfaceService);
    private readonly armeService = inject(ArmeService);
    private readonly casqueService = inject(CasqueService);
    private readonly plastronService = inject(PlastronService);
    private readonly jambiereService = inject(JambiereService);
    private readonly fb = inject(FormBuilder);
    private readonly destroy$ = new Subject<void>();
    private messagesSubscription: Subscription | null = null;

    readonly heroStatDefinitions: Array<{ key: StatKey; icon: string; label: string }> = [
        { key: 'attaque', icon: '⚔️', label: 'Attaque' },
        { key: 'esquive', icon: '🛡️', label: 'Esquive' },
        { key: 'pv', icon: '❤️', label: 'PV' },
        { key: 'degats', icon: '💥', label: 'Dégâts' }
    ];

    readonly combatForm = this.fb.nonNullable.group({
        nomCombat: ['', [Validators.required, Validators.minLength(3)]]
    });

    combatId = '';
    combat: CombatInterface | null = null;
    messages: MessageCombatInterface[] = [];
    loadingCombat = true;
    loadingMessages = true;
    isCreateMode = false;
    availableHeroes: HeroWithEquipment[] = [];
    selectedHeroIds: string[] = [];
    isSavingCombat = false;
    creationError: string | null = null;
    joinError: string | null = null;
    isJoiningCombat = false;
    readonly boardRows = Array.from({ length: 5 }, (_, index) => index);
    readonly boardCols = Array.from({ length: 5 }, (_, index) => index);
    boardState: BoardCell[][] = this.createEmptyBoard();
    selectedBoardHero: SelectedBoardHero | null = null;
    availableMoveTargets = new Set<string>();
    isProcessingMove = false;

    ngOnInit(): void {
        this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
            this.combatId = params.get('id') ?? '';
            this.isCreateMode = !this.combatId || this.combatId === 'new';
            if (this.isCreateMode) {
                this.enterCreateMode();
            } else {
                this.leaveCreateMode();
                this.loadCombat();
                this.loadMessages();
            }
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.messagesSubscription?.unsubscribe();
    }

    get currentUserId(): string | null {
        return this.authService.currentUserId ?? null;
    }

    get combatTitle(): string {
        if (this.isCreateMode) {
            return 'Nouveau combat';
        }
        if (this.loadingCombat) {
            return 'Chargement du combat...';
        }
        return this.combat?.nomCombat ?? 'Combat inconnu';
    }

    get boardDescription(): string {
        if (this.isCreateMode) {
            return 'La disposition initiale place automatiquement vos héros sur la première ligne et l’adversaire sur la cinquième.';
        }
        return 'Plateau de combat 5 x 5 — Sélectionnez un héros pour voir ses déplacements possibles.';
    }

    get selectedHeroesCount(): number {
        return this.selectedHeroIds.length;
    }

    get hasReachedSelectionLimit(): boolean {
        return this.selectedHeroesCount >= 3;
    }

    get insufficientHeroes(): boolean {
        return this.availableHeroes.length < 3;
    }

    get canSubmitCombat(): boolean {
        return (
            this.isCreateMode &&
            !this.isSavingCombat &&
            !this.insufficientHeroes &&
            this.combatForm.valid &&
            this.selectedHeroesCount === 3
        );
    }

    get isJoinMode(): boolean {
        if (this.isCreateMode || this.loadingCombat) {
            return false;
        }
        const userId = this.currentUserId;
        if (!userId || !this.combat) {
            return false;
        }
        if (this.combat.joueur1?.userId === userId) {
            return false;
        }
        if (this.combat.joueur2) {
            return false;
        }
        return this.combat.statut === 1;
    }

    get canLaunchCombat(): boolean {
        return (
            this.isJoinMode &&
            !this.isJoiningCombat &&
            !this.insufficientHeroes &&
            this.selectedHeroesCount === 3
        );
    }

    get boardInteractivityEnabled(): boolean {
        return !this.isCreateMode && this.combat?.statut === 2 && Boolean(this.combat?.nextTurnUserId);
    }

    get isMyTurn(): boolean {
        return this.boardInteractivityEnabled && this.currentUserId === this.combat?.nextTurnUserId;
    }

    get currentPlayerPosition(): PlayerPosition | null {
        if (!this.combat || !this.currentUserId) {
            return null;
        }
        if (this.combat.joueur1?.userId === this.currentUserId) {
            return 'joueur1';
        }
        if (this.combat.joueur2?.userId === this.currentUserId) {
            return 'joueur2';
        }
        return null;
    }

    private loadCombat(): void {
        this.loadingCombat = true;
        this.combatService
            .getCombat(this.combatId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (combat) => {
                    this.combat = combat ?? null;
                    this.loadingCombat = false;
                    this.sanitizeCombatData();
                    this.prepareJoinModeForCurrentUser();
                },
                error: (error) => {
                    console.error('Erreur chargement combat:', error);
                    this.combat = null;
                    this.loadingCombat = false;
                    this.boardState = this.createEmptyBoard();
                    this.clearBoardSelection();
                }
            });
    }

    private loadMessages(): void {
        this.messagesSubscription?.unsubscribe();
        this.messagesSubscription = null;
        if (!this.combatId) {
            this.loadingMessages = false;
            this.messages = [];
            return;
        }
        this.loadingMessages = true;
        this.messagesSubscription = this.combatService
            .getCombatMessages(this.combatId)
            .subscribe({
                next: (messages) => {
                    this.messages = [...messages].sort((a, b) => {
                        const dateA = new Date(a.date).getTime();
                        const dateB = new Date(b.date).getTime();
                        return dateA - dateB;
                    });
                    this.loadingMessages = false;
                },
                error: (error) => {
                    console.error('Erreur chargement messages:', error);
                    this.messages = [];
                    this.loadingMessages = false;
                }
            });
    }

    getPlayerTitle(playerPosition: 'joueur1' | 'joueur2'): string {
        if (playerPosition === 'joueur2' && this.isJoinMode) {
            return 'Mes héros';
        }
        const player = this.getCombatPlayer(playerPosition);
        if (!player) {
            return playerPosition === 'joueur1' ? 'Mes héros' : 'Héros ennemis';
        }
        return player.userId && player.userId === this.currentUserId ? 'Mes héros' : 'Héros ennemis';
    }

    getPlayerEmail(playerPosition: 'joueur1' | 'joueur2'): string {
        if ((this.isCreateMode && playerPosition === 'joueur1') || (playerPosition === 'joueur2' && this.isJoinMode)) {
            return this.authService.currentUser?.email ?? 'Utilisateur connecté';
        }
        const player = this.getCombatPlayer(playerPosition);
        if (!player) {
            return playerPosition === 'joueur1' ? 'Créateur inconnu' : 'Aucun joueur';
        }
        return player.userEmail ?? player.userId ?? 'Utilisateur inconnu';
    }

    getHeroSlots(playerPosition: 'joueur1' | 'joueur2'): Array<HeroCombatInterface | null> {
        const heroes = this.normalizeHeroArray(this.getCombatPlayer(playerPosition)?.hero);
        return this.normalizeHeroSlots(heroes);
    }

    getSelectedHeroSlots(): Array<HeroWithEquipment | null> {
        const heroes = this.resolveSelectedHeroes();
        const slots: Array<HeroWithEquipment | null> = [...heroes];
        while (slots.length < 3) {
            slots.push(null);
        }
        return slots.slice(0, 3);
    }

    private normalizeHeroSlots(hero: HeroCombatInterface[]): Array<HeroCombatInterface | null> {
        const slots: Array<HeroCombatInterface | null> = [...hero];
        while (slots.length < 3) {
            slots.push(null);
        }
        return slots.slice(0, 3);
    }

    formatHeroStat(label: string, value: number | undefined): string {
        return `${label} : ${value ?? 0}`;
    }

    formatMessageDate(date?: string | null): string {
        if (!date) {
            return '';
        }
        const parsed = new Date(date);
        if (Number.isNaN(parsed.getTime())) {
            return date;
        }
        return parsed.toLocaleString();
    }

    private normalizeHeroArray(
        hero: HeroCombatInterface | HeroCombatInterface[] | null | undefined
    ): HeroCombatInterface[] {
        if (!hero) {
            return [];
        }
        const list = Array.isArray(hero) ? hero : [hero];
        return list.map((item) => ({
            ...item,
            aDejaJoue: (item.aDejaJoue ?? 0) as 0 | 1
        }));
    }

    onHeroToggle(heroId: string): void {
        if (!this.isCreateMode && !this.isJoinMode) {
            return;
        }
        if (this.isHeroSelected(heroId)) {
            this.selectedHeroIds = this.selectedHeroIds.filter((id) => id !== heroId);
            return;
        }
        if (this.hasReachedSelectionLimit) {
            return;
        }
        this.selectedHeroIds = [...this.selectedHeroIds, heroId];
    }

    isHeroSelected(heroId: string): boolean {
        return this.selectedHeroIds.includes(heroId);
    }

    async submitCombat(): Promise<void> {
        if (!this.isCreateMode || this.isSavingCombat) {
            return;
        }
        this.creationError = null;

        if (this.combatForm.invalid) {
            this.combatForm.markAllAsTouched();
            this.creationError = 'Le nom du combat est obligatoire.';
            return;
        }

        if (this.selectedHeroesCount !== 3) {
            this.creationError = 'Veuillez sélectionner exactement 3 héros.';
            return;
        }

        if (this.insufficientHeroes) {
            this.creationError = 'Vous devez disposer d’au moins 3 héros pour créer un combat.';
            return;
        }

        const userId = this.currentUserId;
        if (!userId) {
            this.creationError = 'Utilisateur non authentifié.';
            return;
        }

        const heroPayload = this.buildHeroCombatPayload('joueur1');
        if (!heroPayload.length) {
            this.creationError = 'Impossible de récupérer les héros sélectionnés.';
            return;
        }

        const nomCombat = this.combatForm.getRawValue().nomCombat.trim();
        if (!nomCombat) {
            this.creationError = 'Le nom du combat ne peut pas être vide.';
            return;
        }

        const payload: Omit<CombatInterface, 'id'> = {
            nomCombat,
            dateCreation: new Date().toISOString(),
            statut: 1,
            joueur1: this.buildPlayerPayload(userId, heroPayload),
            joueur2: null,
            nextTurnUserId: userId
        };

        this.isSavingCombat = true;
        try {
            const newCombatId = await this.combatService.createCombat(payload);
            await this.router.navigate(['/combats', newCombatId]);
        } catch (error) {
            console.error('Erreur lors de la création du combat:', error);
            this.creationError = 'Impossible de créer le combat. Merci de réessayer.';
        } finally {
            this.isSavingCombat = false;
        }
    }

    async submitJoinCombat(): Promise<void> {
        if (!this.isJoinMode || this.isJoiningCombat) {
            return;
        }
        this.joinError = null;

        if (this.selectedHeroesCount !== 3) {
            this.joinError = 'Veuillez sélectionner exactement 3 héros.';
            return;
        }

        if (this.insufficientHeroes) {
            this.joinError = 'Vous devez disposer d’au moins 3 héros pour rejoindre ce combat.';
            return;
        }

        const userId = this.currentUserId;
        if (!userId) {
            this.joinError = 'Utilisateur non authentifié.';
            return;
        }

        const combatId = this.combat?.id;
        if (!combatId || !this.combat) {
            this.joinError = 'Combat introuvable.';
            return;
        }

        const heroPayload = this.buildHeroCombatPayload('joueur2');
        if (!heroPayload.length) {
            this.joinError = 'Impossible de récupérer les héros sélectionnés.';
            return;
        }

        const joueur2Payload = this.buildPlayerPayload(userId, heroPayload);

        this.isJoiningCombat = true;
        try {
            await this.combatService.updateCombat(combatId, {
                joueur2: joueur2Payload,
                statut: 2,
                nextTurnUserId: this.combat.joueur1?.userId ?? userId
            });
            await this.publishCombatStartMessages(combatId, heroPayload);
            this.selectedHeroIds = [];
            if (this.combat) {
                this.combat = {
                    ...this.combat,
                    joueur2: joueur2Payload,
                    statut: 2,
                    nextTurnUserId: this.combat.joueur1?.userId ?? userId
                };
                this.rebuildBoardState();
                this.clearBoardSelection();
            }
            this.loadMessages();
        } catch (error) {
            console.error('Erreur lors de la jonction du combat:', error);
            this.joinError = 'Impossible de rejoindre le combat. Merci de réessayer.';
        } finally {
            this.isJoiningCombat = false;
        }
    }

    private buildHeroCombatPayload(playerPosition: PlayerPosition): HeroCombatInterface[] {
        const heroes = this.resolveSelectedHeroes();
        const startingRow = CombatView.PLAYER_START_ROWS[playerPosition];
        const randomColumns = this.generateRandomColumns(heroes.length);
        return heroes.map((hero, index) => ({
            id: hero.id,
            userId: hero.userId,
            name: hero.name,
            attaque: this.getHeroStatValue(hero, 'attaque'),
            esquive: this.getHeroStatValue(hero, 'esquive'),
            pv: this.getHeroStatValue(hero, 'pv'),
            degats: this.getHeroStatValue(hero, 'degats'),
            arme: hero.arme ?? null,
            casque: hero.casque ?? null,
            plastron: hero.plastron ?? null,
            jambiere: hero.jambiere ?? null,
            imageUrl: hero.imageUrl ?? null,
            positionX: randomColumns[index],
            positionY: startingRow,
            aDejaJoue: 0 as 0
        }));
    }

    private generateRandomColumns(heroCount: number): number[] {
        const columns = [...this.boardCols];
        for (let i = columns.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [columns[i], columns[j]] = [columns[j], columns[i]];
        }
        return columns.slice(0, heroCount);
    }

    private resolveSelectedHeroes(): HeroWithEquipment[] {
        return this.selectedHeroIds
            .map((id) => this.availableHeroes.find((hero) => hero.id === id))
            .filter((hero): hero is HeroWithEquipment => Boolean(hero));
    }

    private enterCreateMode(): void {
        this.loadingCombat = false;
        this.loadingMessages = false;
        this.combat = null;
        this.messages = [];
        this.creationError = null;
        this.joinError = null;
        this.selectedHeroIds = [];
        this.availableHeroes = [];
        this.isSavingCombat = false;
        this.isJoiningCombat = false;
        this.boardState = this.createEmptyBoard();
        this.clearBoardSelection();
        this.messagesSubscription?.unsubscribe();
        this.messagesSubscription = null;
        this.combatForm.reset({ nomCombat: this.generateDefaultCombatName() });
        this.loadAvailableHeroes();
    }

    private leaveCreateMode(): void {
        this.creationError = null;
        this.selectedHeroIds = [];
        this.availableHeroes = [];
        this.isSavingCombat = false;
        this.joinError = null;
        this.isJoiningCombat = false;
        this.boardState = this.createEmptyBoard();
        this.clearBoardSelection();
        this.messagesSubscription?.unsubscribe();
        this.messagesSubscription = null;
    }

    private loadAvailableHeroes(): void {
        this.heroService
            .getHeroes()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (heroes) => {
                    this.availableHeroes = heroes.map((hero) => ({ ...hero }));
                    this.availableHeroes.forEach((hero) => this.loadHeroEquipments(hero));
                },
                error: (error) => {
                    console.error('Erreur chargement héros disponibles:', error);
                    this.availableHeroes = [];
                    this.creationError = 'Impossible de charger vos héros.';
                }
            });
    }

    private generateDefaultCombatName(): string {
        const formatter = new Intl.DateTimeFormat('fr-FR', {
            dateStyle: 'medium',
            timeStyle: 'short'
        });
        return `Combat du ${formatter.format(new Date())}`;
    }

    private buildPlayerPayload(
        userId: string,
        heroes: HeroCombatInterface[]
    ): CombatPlayerInterface {
        const player: CombatPlayerInterface = {
            userId,
            userEmail: this.authService.currentUser?.email ?? null,
            hero: heroes
        };
        return player;
    }

    private prepareJoinModeForCurrentUser(): void {
        if (!this.isJoinMode) {
            this.joinError = null;
            if (!this.isCreateMode) {
                this.selectedHeroIds = [];
            }
            this.clearBoardSelection();
            return;
        }
        if (!this.availableHeroes.length) {
            this.loadAvailableHeroes();
        }
        if (this.selectedHeroIds.length > 3) {
            this.selectedHeroIds = this.selectedHeroIds.slice(0, 3);
        }
        this.joinError = null;
    }

    onBoardCellClick(cell: BoardCell): void {
        if (!this.boardInteractivityEnabled) {
            return;
        }
        if (cell.hero && this.canControlCell(cell)) {
            this.toggleHeroSelection(cell);
            return;
        }
        if (!cell.hero && this.selectedBoardHero && this.isCellAvailableForMove(cell)) {
            void this.moveSelectedHeroTo(cell.row, cell.col);
            return;
        }
        this.clearBoardSelection();
    }

    isCellSelected(cell: BoardCell): boolean {
        return Boolean(cell.hero && this.selectedBoardHero?.hero.id === cell.hero.id);
    }

    isCellAvailableForMove(cell: BoardCell): boolean {
        return this.availableMoveTargets.has(this.cellKey(cell.row, cell.col));
    }

    isFriendlyCell(cell: BoardCell): boolean {
        if (!cell.owner) {
            return false;
        }
        const myPosition = this.currentPlayerPosition;
        if (!myPosition) {
            return cell.owner === 'joueur1';
        }
        return cell.owner === myPosition;
    }

    isEnemyCell(cell: BoardCell): boolean {
        if (!cell.owner) {
            return false;
        }
        const myPosition = this.currentPlayerPosition;
        if (!myPosition) {
            return cell.owner !== 'joueur1';
        }
        return cell.owner !== myPosition;
    }

    private canControlCell(cell: BoardCell): boolean {
        const currentTurnPlayer = this.getCurrentTurnPlayerKey();
        return Boolean(
            cell.hero &&
            cell.owner &&
            currentTurnPlayer === cell.owner &&
            this.isMyTurn &&
            cell.hero.aDejaJoue === 0
        );
    }

    private toggleHeroSelection(cell: BoardCell): void {
        if (!cell.hero || !cell.owner) {
            return;
        }
        if (this.selectedBoardHero?.hero.id === cell.hero.id) {
            this.clearBoardSelection();
            return;
        }
        this.selectedBoardHero = { hero: cell.hero, owner: cell.owner };
        this.availableMoveTargets = this.computeAvailableMoves(cell.row, cell.col);
    }

    private computeAvailableMoves(row: number, col: number): Set<string> {
        const moves = new Set<string>();
        const directions = [
            { rowOffset: 1, colOffset: 0 },
            { rowOffset: -1, colOffset: 0 },
            { rowOffset: 0, colOffset: 1 },
            { rowOffset: 0, colOffset: -1 }
        ];
        directions.forEach(({ rowOffset, colOffset }) => {
            const targetRow = row + rowOffset;
            const targetCol = col + colOffset;
            if (targetRow < 0 || targetRow >= this.boardRows.length) {
                return;
            }
            if (targetCol < 0 || targetCol >= this.boardCols.length) {
                return;
            }
            if (!this.isCellOccupied(targetRow, targetCol)) {
                moves.add(this.cellKey(targetRow, targetCol));
            }
        });
        return moves;
    }

    private cellKey(row: number, col: number): string {
        return `${row}-${col}`;
    }

    private isCellOccupied(row: number, col: number): boolean {
        return Boolean(this.boardState[row]?.[col]?.hero);
    }

    private clearBoardSelection(): void {
        this.selectedBoardHero = null;
        this.availableMoveTargets.clear();
    }

    private async moveSelectedHeroTo(row: number, col: number): Promise<void> {
        if (
            !this.boardInteractivityEnabled ||
            !this.isMyTurn ||
            this.isProcessingMove ||
            !this.selectedBoardHero ||
            !this.combat?.id
        ) {
            return;
        }

        const playerKey = this.selectedBoardHero.owner;
        const player = this.getCombatPlayer(playerKey);
        if (!player?.hero) {
            return;
        }

        const heroes = this.normalizeHeroArray(player.hero);
        const heroesAfterMove = heroes.map((hero) =>
            hero.id === this.selectedBoardHero?.hero.id
                ? { ...hero, positionX: col, positionY: row, aDejaJoue: 1 as 1 }
                : hero
        );

        const allHeroesPlayed = heroesAfterMove.every((hero) => hero.aDejaJoue === 1);
        const storedHeroes = allHeroesPlayed
            ? this.resetHeroesPlayState(heroesAfterMove)
            : heroesAfterMove;

        const currentTurnPlayer = player;
        let nextTurnPlayerForMessage: CombatPlayerInterface | null = null;
        let shouldAnnounceTurnSwitch = false;

        let updatedPlayer: CombatPlayerInterface = {
            ...player,
            hero: storedHeroes
        };

        const updatePayload: Partial<CombatInterface> = {};
        this.assignPlayerToPayload(updatePayload, playerKey, updatedPlayer);

        let nextTurnUserId = this.combat.nextTurnUserId ?? null;
        let nextPlayerKey: PlayerPosition | null = null;

        if (allHeroesPlayed) {
            const opponentKey = this.getOpponentKey(playerKey);
            const opponentPlayer = opponentKey ? this.getCombatPlayer(opponentKey) : null;
            if (opponentKey && opponentPlayer?.userId) {
                nextPlayerKey = opponentKey;
            } else {
                nextPlayerKey = playerKey;
            }
            shouldAnnounceTurnSwitch = true;
        }

        let nextPlayerUpdate: CombatPlayerInterface | null = null;
        if (nextPlayerKey) {
            const nextPlayer = this.getCombatPlayer(nextPlayerKey);
            if (nextPlayer?.userId) {
                nextTurnUserId = nextPlayer.userId;
            }
            if (nextPlayerKey !== playerKey && nextPlayer?.hero) {
                const resetHeroes = this.resetHeroesPlayState(
                    this.normalizeHeroArray(nextPlayer.hero)
                );
                nextPlayerUpdate = {
                    ...nextPlayer,
                    hero: resetHeroes
                };
                this.assignPlayerToPayload(updatePayload, nextPlayerKey, nextPlayerUpdate);
            }
            if (shouldAnnounceTurnSwitch) {
                nextTurnPlayerForMessage =
                    nextPlayerKey === playerKey
                        ? updatedPlayer
                        : nextPlayerUpdate ?? nextPlayer ?? null;
            }
        }

        if (nextTurnUserId && nextTurnUserId !== this.combat.nextTurnUserId) {
            updatePayload.nextTurnUserId = nextTurnUserId;
        }

        this.isProcessingMove = true;
        try {
            await this.combatService.updateCombat(this.combat.id, updatePayload);
            if (updatePayload.joueur1) {
                this.applyPlayerUpdate('joueur1', updatePayload.joueur1);
            }
            if (updatePayload.joueur2) {
                this.applyPlayerUpdate('joueur2', updatePayload.joueur2);
            }
            if (this.combat) {
                this.combat = {
                    ...this.combat,
                    nextTurnUserId: updatePayload.nextTurnUserId ?? this.combat.nextTurnUserId
                };
            }
            this.rebuildBoardState();
            this.clearBoardSelection();
            if (shouldAnnounceTurnSwitch && this.combat?.id) {
                void this.publishTurnSwitchMessage(
                    currentTurnPlayer,
                    nextTurnPlayerForMessage,
                    this.combat.id
                );
            }
        } catch (error) {
            console.error('Erreur lors du déplacement du héros:', error);
        } finally {
            this.isProcessingMove = false;
        }
    }

    private async publishCombatStartMessages(
        combatId: string,
        heroPayload: HeroCombatInterface[]
    ): Promise<void> {
        const heroNames = heroPayload.map((hero) => hero.name).join(', ');
        const joiningEmail = this.authService.currentUser?.email ?? 'Un joueur';
        const joinMessageDate = new Date().toISOString();
        await this.combatService.addCombatMessage({
            combatId,
            date: joinMessageDate,
            contenu: `${joiningEmail} a rejoint la partie avec ses trois héros : ${heroNames}.`
        });
        await this.combatService.addCombatMessage({
            combatId,
            date: new Date().toISOString(),
            contenu: 'Le combat peut commencer !'
        });
    }

    private async publishTurnSwitchMessage(
        previousPlayer: CombatPlayerInterface | null,
        nextPlayer: CombatPlayerInterface | null,
        combatId: string
    ): Promise<void> {
        const previousEmail = previousPlayer?.userEmail ?? 'Un joueur';
        const nextEmail = nextPlayer?.userEmail ?? "l'adversaire";
        try {
            await this.combatService.addCombatMessage({
                combatId,
                date: new Date().toISOString(),
                contenu: `${previousEmail} a fini de jouer, c'est au tour de ${nextEmail}.`
            });
        } catch (error) {
            console.error("Impossible d'ajouter le message de fin de tour :", error);
        }
    }

    private resetHeroesPlayState(heroes: HeroCombatInterface[]): HeroCombatInterface[] {
        return heroes.map((hero) => ({ ...hero, aDejaJoue: 0 as 0 }));
    }

    private getOpponentKey(playerKey: PlayerPosition): PlayerPosition | null {
        if (playerKey === 'joueur1') {
            return 'joueur2';
        }
        if (playerKey === 'joueur2') {
            return 'joueur1';
        }
        return null;
    }

    private getCombatPlayer(playerKey: PlayerPosition): CombatPlayerInterface | null {
        if (!this.combat) {
            return null;
        }
        return playerKey === 'joueur1' ? this.combat.joueur1 : this.combat.joueur2 ?? null;
    }

    private assignPlayerToPayload(
        payload: Partial<CombatInterface>,
        playerKey: PlayerPosition,
        player: CombatPlayerInterface
    ): void {
        if (playerKey === 'joueur1') {
            payload.joueur1 = player;
        } else {
            payload.joueur2 = player;
        }
    }

    private applyPlayerUpdate(playerKey: PlayerPosition, player: CombatPlayerInterface): void {
        if (!this.combat) {
            return;
        }
        this.combat =
            playerKey === 'joueur1'
                ? { ...this.combat, joueur1: player }
                : { ...this.combat, joueur2: player };
    }

    private getCurrentTurnPlayerKey(): PlayerPosition | null {
        if (!this.combat?.nextTurnUserId) {
            return null;
        }
        if (this.combat.joueur1?.userId === this.combat.nextTurnUserId) {
            return 'joueur1';
        }
        if (this.combat.joueur2?.userId === this.combat.nextTurnUserId) {
            return 'joueur2';
        }
        return null;
    }

    private createEmptyBoard(): BoardCell[][] {
        return this.boardRows.map((row) =>
            this.boardCols.map((col) => ({
                row,
                col,
                hero: null,
                owner: null
            }))
        );
    }

    private rebuildBoardState(): void {
        if (!this.combat) {
            this.boardState = this.createEmptyBoard();
            return;
        }
        const joueur1Heroes = this.normalizeHeroArray(this.combat.joueur1?.hero);
        const joueur2Heroes = this.normalizeHeroArray(this.combat.joueur2?.hero);
        this.boardState = this.boardRows.map((row) =>
            this.boardCols.map((col) => {
                const heroJ1 = joueur1Heroes.find(
                    (hero) => hero.positionX === col && hero.positionY === row
                );
                if (heroJ1) {
                    return { row, col, hero: heroJ1, owner: 'joueur1' as PlayerPosition };
                }
                const heroJ2 = joueur2Heroes.find(
                    (hero) => hero.positionX === col && hero.positionY === row
                );
                if (heroJ2) {
                    return { row, col, hero: heroJ2, owner: 'joueur2' as PlayerPosition };
                }
                return { row, col, hero: null, owner: null };
            })
        );
    }

    private sanitizeCombatData(): void {
        if (!this.combat) {
            this.boardState = this.createEmptyBoard();
            return;
        }
        let updatedCombat: CombatInterface = { ...this.combat };
        (['joueur1', 'joueur2'] as PlayerPosition[]).forEach((playerKey) => {
            const player =
                playerKey === 'joueur1'
                    ? updatedCombat.joueur1
                    : updatedCombat.joueur2 ?? null;
            if (!player?.hero) {
                return;
            }
            const normalized = this.normalizeHeroArray(player.hero);
            updatedCombat =
                playerKey === 'joueur1'
                    ? { ...updatedCombat, joueur1: { ...player, hero: normalized } }
                    : { ...updatedCombat, joueur2: { ...player, hero: normalized } };
        });
        this.combat = updatedCombat;
        this.rebuildBoardState();
        this.clearBoardSelection();
    }

    private loadHeroEquipments(hero: HeroWithEquipment): void {
        if (hero.arme) {
            this.armeService
                .getArme(hero.arme)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (arme) => (hero.armeData = arme ?? null),
                    error: () => (hero.armeData = null)
                });
        }
        if (hero.casque) {
            this.casqueService
                .getCasque(hero.casque)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (casque) => (hero.casqueData = casque ?? null),
                    error: () => (hero.casqueData = null)
                });
        }
        if (hero.plastron) {
            this.plastronService
                .getPlastron(hero.plastron)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (plastron) => (hero.plastronData = plastron ?? null),
                    error: () => (hero.plastronData = null)
                });
        }
        if (hero.jambiere) {
            this.jambiereService
                .getJambiere(hero.jambiere)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (jambiere) => (hero.jambiereData = jambiere ?? null),
                    error: () => (hero.jambiereData = null)
                });
        }
    }

    getHeroStatValue(
        hero: HeroCombatInterface | HeroWithEquipment | null,
        stat: StatKey
    ): number {
        if (!hero) {
            return 0;
        }
        const baseValue = Number(hero[stat] ?? 0);
        if (!this.hasEquipmentData(hero)) {
            return baseValue;
        }
        return baseValue + this.getHeroStatBonus(hero, stat);
    }

    getHeroStatBonus(hero: HeroCombatInterface | HeroWithEquipment | null, stat: StatKey): number {
        if (!hero || !this.hasEquipmentData(hero)) {
            return 0;
        }
        const equipments = [
            hero.armeData,
            hero.casqueData,
            hero.plastronData,
            hero.jambiereData
        ];
        return equipments.reduce((total, equipment) => total + Number(equipment?.[stat] ?? 0), 0);
    }

    formatBonus(value: number): string {
        if (value > 0) {
            return `+${value}`;
        }
        return value.toString();
    }

    private hasEquipmentData(hero: unknown): hero is HeroWithEquipment {
        if (!hero) {
            return false;
        }
        const candidate = hero as HeroWithEquipment;
        return (
            'armeData' in candidate ||
            'casqueData' in candidate ||
            'plastronData' in candidate ||
            'jambiereData' in candidate
        );
    }
}

type StatKey = 'attaque' | 'esquive' | 'pv' | 'degats';
type PlayerPosition = 'joueur1' | 'joueur2';
type BoardCell = {
    row: number;
    col: number;
    hero: HeroCombatInterface | null;
    owner: PlayerPosition | null;
};
type SelectedBoardHero = {
    hero: HeroCombatInterface;
    owner: PlayerPosition;
};
type HeroWithEquipment = HeroInterface & {
    armeData?: ArmeInterface | null;
    casqueData?: CasqueInterface | null;
    plastronData?: PlastronInterface | null;
    jambiereData?: JambiereInterface | null;
};
