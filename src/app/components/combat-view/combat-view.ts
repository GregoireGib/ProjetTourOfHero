import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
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
    styleUrls: ['./combat-view.css', './combat-view-board.css'],
    imports: [CommonModule]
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
    private readonly destroy$ = new Subject<void>();
    private readonly messageHighlightDurationMs = 700;
    private messagesSubscription: Subscription | null = null;
    private readonly recentMessageIds = new Set<string>();

    readonly heroStatDefinitions: Array<{ key: StatKey; icon: string; label: string }> = [
        { key: 'attaque', icon: '⚔️', label: 'Attaque' },
        { key: 'esquive', icon: '🛡️', label: 'Esquive' },
        { key: 'pv', icon: '❤️', label: 'PV' },
        { key: 'degats', icon: '💥', label: 'Dégâts' }
    ];

    combatId = '';
    combat: CombatInterface | null = null;
    messages: MessageCombatInterface[] = [];
    loadingCombat = true;
    loadingMessages = true;
    availableHeroes: HeroWithEquipment[] = [];
    selectedHeroIds: string[] = [];
    joinError: string | null = null;
    isJoiningCombat = false;
    readonly boardRows = Array.from({ length: 5 }, (_, index) => index);
    readonly boardCols = Array.from({ length: 5 }, (_, index) => index);
    readonly columnLabels = this.boardCols.map((col) => String.fromCharCode(97 + col));
    boardState: BoardCell[][] = this.createEmptyBoard();
    selectedBoardHero: SelectedBoardHero | null = null;
    availableMoveTargets = new Set<string>();
    availableAttackTargets = new Set<string>();
    isProcessingAction = false;
    isDeletingCombat = false;
    private readonly adjacentOffsets: Array<{ rowOffset: number; colOffset: number }> = [
        { rowOffset: 1, colOffset: 0 },
        { rowOffset: -1, colOffset: 0 },
        { rowOffset: 0, colOffset: 1 },
        { rowOffset: 0, colOffset: -1 },
        { rowOffset: 1, colOffset: 1 },
        { rowOffset: 1, colOffset: -1 },
        { rowOffset: -1, colOffset: 1 },
        { rowOffset: -1, colOffset: -1 }
    ];
    diceAnimation: DiceAnimationState | null = null;
    private diceAnimationIntervalId: ReturnType<typeof setInterval> | null = null;
    private readonly diceAnimationFrequencyMs = 100;
    private readonly diceRevealIntervalMs = 500;
    private readonly dicePhaseDelayMs = 1000;
    private readonly weaponDamageBonus = 2;
    readonly heroStatValueFn = (
        hero: HeroCombatInterface | HeroWithEquipment | null,
        stat: StatKey
    ): number => this.getHeroStatValue(hero, stat);
    readonly heroStatBonusFn = (
        hero: HeroCombatInterface | HeroWithEquipment | null,
        stat: StatKey
    ): number => this.getHeroStatBonus(hero, stat);
    readonly formatBonusFn = (value: number): string => this.formatBonus(value);
    readonly isHeroSelectedFn = (heroId: string): boolean => this.isHeroSelected(heroId);

    ngOnInit(): void {
        this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
            this.combatId = params.get('id') ?? '';
            if (!this.combatId || this.combatId === 'new') {
                void this.router.navigate(['/combats/new']);
                return;
            }
            this.resetViewState();
            this.loadCombat();
            this.loadMessages();
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.messagesSubscription?.unsubscribe();
        this.stopDiceAnimation();
    }

    get currentUserId(): string | null {
        return this.authService.currentUserId ?? null;
    }

    get combatTitle(): string {
        if (this.loadingCombat) {
            return 'Chargement du combat...';
        }
        return this.combat?.nomCombat ?? 'Combat inconnu';
    }

    get boardDescription(): string {
        return 'Plateau de combat 5 x 5 — Sélectionnez un héros pour voir ses déplacements possibles.';
    }

    get shouldDisplayDicePanel(): boolean {
        if (!this.diceAnimation) {
            return false;
        }
        if (!this.diceAnimation.attackerUserId) {
            return true;
        }
        return this.diceAnimation.attackerUserId === this.currentUserId;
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

    get isJoinMode(): boolean {
        if (this.loadingCombat) {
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
        if (this.hasCombatWinner) {
            return false;
        }
        return this.combat?.statut === 2 && Boolean(this.combat?.nextTurnUserId);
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

    get combatWinner(): CombatWinner | null {
        if (this.loadingCombat || !this.combat) {
            return null;
        }
        if (this.combat.statut !== 2 && this.combat.statut !== 3) {
            return null;
        }
        const joueur1 = this.combat.joueur1 ?? null;
        const joueur2 = this.combat.joueur2 ?? null;
        const joueur1Alive = this.countAliveHeroes(joueur1);
        const joueur2Alive = this.countAliveHeroes(joueur2);
        if (joueur1Alive > 0 && joueur2Alive === 0 && joueur1) {
            return { playerKey: 'joueur1', player: joueur1 };
        }
        if (joueur2Alive > 0 && joueur1Alive === 0 && joueur2) {
            return { playerKey: 'joueur2', player: joueur2 };
        }
        return null;
    }

    get hasCombatWinner(): boolean {
        return Boolean(this.combatWinner);
    }

    get combatWinnerAnnouncement(): string {
        const winner = this.combatWinner;
        if (!winner) {
            return '';
        }
        const winnerName = this.getPlayerDisplayName(winner.player);
        return `${winnerName} remporte le combat !`;
    }

    getPlayerDisplayName(player: CombatPlayerInterface | null): string {
        return player?.userEmail ?? 'Un joueur';
    }

    navigateBackToCombats(): void {
        void this.router.navigate(['/combats']);
    }

    async deleteCombat(): Promise<void> {
        if (!this.combat?.id || this.isDeletingCombat) {
            return;
        }
        this.isDeletingCombat = true;
        try {
            await this.combatService.deleteCombatAndMessages(this.combat.id);
            await this.router.navigate(['/combats']);
        } catch (error) {
            console.error('Impossible de supprimer le combat :', error);
            this.isDeletingCombat = false;
        }
    }

    confirmDeleteCombat(): void {
        if (!this.combat?.id || this.isDeletingCombat) {
            return;
        }
        const shouldDelete = window.confirm('Êtes-vous sûr de vouloir supprimer ce combat ? Cette action est définitive.');
        if (!shouldDelete) {
            return;
        }
        void this.deleteCombat();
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
                    const hadMessages = this.messages.length > 0;
                    const previousIds = new Set(this.messages.map((msg) => String(msg.id)));
                    const sortedMessages = [...messages].sort((a, b) => {
                        const dateA = new Date(a.date).getTime();
                        const dateB = new Date(b.date).getTime();
                        return dateB - dateA;
                    });
                    if (hadMessages) {
                        sortedMessages.forEach((message) => {
                            if (message.id == null) {
                                return;
                            }
                            const messageKey = String(message.id);
                            if (!previousIds.has(messageKey)) {
                                this.scheduleMessageHighlight(messageKey);
                            }
                        });
                    }
                    this.messages = sortedMessages;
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
            return playerPosition === 'joueur1' ? 'Mes héros' : "Héros de l'adversaire";
        }
        if (player.userId && player.userId === this.currentUserId) {
            return 'Mes héros';
        }
        const ownerLabel = player.userEmail ?? player.userId ?? 'adversaire';
        return `Héros de ${ownerLabel}`;
    }

    getPlayerEmail(playerPosition: 'joueur1' | 'joueur2'): string {
        if (playerPosition === 'joueur2' && this.isJoinMode) {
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
            aDejaJoue: (item.aDejaJoue ?? 0) as 0 | 1,
            pvInitial: Number(item.pvInitial ?? item.pv ?? 0),
            armureComplete:
                (item as Partial<HeroCombatInterface>).armureComplete === 1
                    ? 1
                    : (item as Partial<HeroCombatInterface>).armureComplete === 0
                        ? 0
                        : this.hasCompleteArmor(item)
                            ? 1
                            : 0
        }));
    }

    onHeroToggle(heroId: string): void {
        if (!this.isJoinMode) {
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
        const startingPlayerEmail = this.combat?.joueur1?.userEmail ?? 'Un joueur';

        this.isJoiningCombat = true;
        try {
            await this.combatService.updateCombat(combatId, {
                joueur2: joueur2Payload,
                statut: 2,
                nextTurnUserId: this.combat.joueur1?.userId ?? userId
            });
            await this.publishCombatStartMessages(combatId, heroPayload, startingPlayerEmail);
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
            pvInitial: this.getHeroStatValue(hero, 'pv'),
            degats: this.getHeroStatValue(hero, 'degats'),
            arme: hero.arme ?? null,
            casque: hero.casque ?? null,
            plastron: hero.plastron ?? null,
            jambiere: hero.jambiere ?? null,
            imageUrl: hero.imageUrl ?? null,
            positionX: randomColumns[index],
            positionY: startingRow,
            aDejaJoue: 0 as 0,
            armureComplete: this.hasCompleteArmor(hero) ? 1 : 0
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

    private loadAvailableHeroes(): void {
        this.heroService
            .getHeroes()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (heroes) => {
                    this.availableHeroes = heroes.map((hero) => ({
                        ...hero,
                        armureComplete: this.hasCompleteArmor(hero) ? 1 : 0
                    }));
                    this.availableHeroes.forEach((hero) => this.loadHeroEquipments(hero));
                },
                error: (error) => {
                    console.error('Erreur chargement héros disponibles:', error);
                    this.availableHeroes = [];
                    this.joinError = 'Impossible de charger vos héros.';
                }
            });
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
            this.selectedHeroIds = [];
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
        if (cell.hero && this.selectedBoardHero && this.isCellAttackTarget(cell)) {
            void this.attackSelectedHero(cell);
            return;
        }
        this.clearBoardSelection();
    }

    isCellSelected(cell: BoardCell): boolean {
        return Boolean(cell.hero && this.selectedBoardHero?.hero.id === cell.hero.id);
    }

    isHeroHighlighted(hero: HeroCombatInterface | HeroWithEquipment | null): boolean {
        if (!hero) {
            return false;
        }
        return this.selectedBoardHero?.hero.id === hero.id;
    }

    hasCompleteArmor(hero: HeroCombatInterface | HeroWithEquipment | null): boolean {
        if (!hero) {
            return false;
        }
        return Boolean(hero.casque && hero.plastron && hero.jambiere);
    }

    hasWeaponEquipped(hero: HeroCombatInterface | HeroWithEquipment | null): boolean {
        return Boolean(hero?.arme);
    }

    private getWeaponDamageBonus(
        hero: HeroCombatInterface | HeroWithEquipment | null
    ): number {
        return this.hasWeaponEquipped(hero) ? this.weaponDamageBonus : 0;
    }

    private getMitigatedDamage(
        damage: number,
        hero: HeroCombatInterface | HeroWithEquipment | null
    ): { effectiveDamage: number; armorReduced: boolean } {
        const hasArmorFlag = (hero as HeroCombatInterface | null)?.armureComplete === 1;
        const hasEquipmentArmor = this.hasCompleteArmor(hero);
        if (!hero || (!hasArmorFlag && !hasEquipmentArmor) || damage <= 0) {
            return { effectiveDamage: Math.max(0, damage), armorReduced: false };
        }
        const reduced = Math.max(1, Math.ceil(damage / 2));
        return { effectiveDamage: reduced, armorReduced: true };
    }

    isCellAvailableForMove(cell: BoardCell): boolean {
        return this.availableMoveTargets.has(this.cellKey(cell.row, cell.col));
    }

    isCellAttackTarget(cell: BoardCell): boolean {
        return this.availableAttackTargets.has(this.cellKey(cell.row, cell.col));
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
        this.availableAttackTargets = this.computeAvailableAttacks(cell.row, cell.col, cell.owner);
    }

    private computeAvailableMoves(row: number, col: number): Set<string> {
        const moves = new Set<string>();
        this.getAdjacentCells(row, col).forEach(({ row: targetRow, col: targetCol }) => {
            if (!this.isCellOccupied(targetRow, targetCol)) {
                moves.add(this.cellKey(targetRow, targetCol));
            }
        });
        return moves;
    }

    private computeAvailableAttacks(
        row: number,
        col: number,
        owner: PlayerPosition
    ): Set<string> {
        const attacks = new Set<string>();
        this.getAdjacentCells(row, col).forEach(({ row: targetRow, col: targetCol }) => {
            const cell = this.boardState[targetRow]?.[targetCol];
            if (cell?.hero && cell.owner && cell.owner !== owner) {
                attacks.add(this.cellKey(targetRow, targetCol));
            }
        });
        return attacks;
    }

    private getAdjacentCells(row: number, col: number): Array<{ row: number; col: number }> {
        const neighbors: Array<{ row: number; col: number }> = [];
        this.adjacentOffsets.forEach(({ rowOffset, colOffset }) => {
            const targetRow = row + rowOffset;
            const targetCol = col + colOffset;
            if (targetRow < 0 || targetRow >= this.boardRows.length) {
                return;
            }
            if (targetCol < 0 || targetCol >= this.boardCols.length) {
                return;
            }
            neighbors.push({ row: targetRow, col: targetCol });
        });
        return neighbors;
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
        this.availableAttackTargets.clear();
    }

    private async attackSelectedHero(targetCell: BoardCell): Promise<void> {
        if (
            !this.boardInteractivityEnabled ||
            !this.isMyTurn ||
            this.isProcessingAction ||
            !this.selectedBoardHero ||
            !targetCell.hero ||
            !targetCell.owner ||
            !this.combat?.id
        ) {
            return;
        }

        const targetKey = this.cellKey(targetCell.row, targetCell.col);
        if (!this.availableAttackTargets.has(targetKey)) {
            return;
        }

        const attackerPlayerKey = this.selectedBoardHero.owner;
        const defenderPlayerKey = targetCell.owner;
        if (attackerPlayerKey === defenderPlayerKey) {
            return;
        }

        const attackerPlayer = this.getCombatPlayer(attackerPlayerKey);
        const defenderPlayer = this.getCombatPlayer(defenderPlayerKey);
        if (!attackerPlayer?.hero || !defenderPlayer?.hero) {
            return;
        }

        const attackerHero = this.selectedBoardHero.hero;
        const defenderHero = targetCell.hero;

        const attackRoll = this.rollStatDice(this.getHeroStatValue(attackerHero, 'attaque'));
        const dodgeRoll = this.rollStatDice(this.getHeroStatValue(defenderHero, 'esquive'));

        let damageRoll: DiceRollResult | null = null;
        let defenderRemainingPv = defenderHero.pv;
        let attackOutcome: AttackResolution = 'dodged';
        let effectiveDamage = 0;
        let armorReduced = false;
        let weaponBonusApplied = 0;
        let armorAdjustedDamage = 0;
        let baseDamageTotal = 0;
        if (attackRoll.total > dodgeRoll.total) {
            damageRoll = this.rollStatDice(this.getHeroStatValue(attackerHero, 'degats'));
            baseDamageTotal = damageRoll.total;
            const mitigation = this.getMitigatedDamage(baseDamageTotal, defenderHero);
            armorAdjustedDamage = mitigation.effectiveDamage;
            armorReduced = mitigation.armorReduced;
            weaponBonusApplied = this.getWeaponDamageBonus(attackerHero);
            effectiveDamage = armorAdjustedDamage + weaponBonusApplied;
            defenderRemainingPv = Math.max(0, defenderHero.pv - effectiveDamage);
            attackOutcome = 'hit';
        }

        const attackerHeroes = this.normalizeHeroArray(attackerPlayer.hero).map((hero) =>
            hero.id === attackerHero.id ? { ...hero, aDejaJoue: 1 as 1 } : hero
        );
        const defenderHeroes = this.normalizeHeroArray(defenderPlayer.hero).map((hero) => {
            if (hero.id !== defenderHero.id) {
                return hero;
            }
            const updatedHero: HeroCombatInterface = {
                ...hero,
                pv: defenderRemainingPv
            };
            if (attackOutcome === 'dodged') {
                const currentEsquive = Number(hero.esquive ?? 0);
                const nextEsquive = Math.max(0, currentEsquive - 1);
                updatedHero.esquive = nextEsquive;
            }
            if (defenderRemainingPv <= 0) {
                updatedHero.positionX = -1;
                updatedHero.positionY = -1;
                updatedHero.aDejaJoue = 1 as 1;
            }
            return updatedHero;
        });

        const previousTurnUserId = await this.lockTurnBeforeDiceSequence();
        let shouldRestoreTurnUser = true;

        try {
            await this.runDiceAnimationSequence({
                attackerHero,
                defenderHero,
                attackRoll,
                dodgeRoll,
                damageRoll,
                attackOutcome,
                defenderRemainingPv,
                effectiveDamage,
                armorReduced,
                weaponBonusApplied,
                armorAdjustedDamage,
                baseDamageTotal
            });

            if (this.combat?.id) {
                await this.publishAttackMessage({
                    combatId: this.combat.id,
                    attacker: attackerHero,
                    defender: defenderHero,
                    attackRoll,
                    dodgeRoll,
                    damageRoll,
                    attackOutcome,
                    defenderRemainingPv,
                    effectiveDamage,
                    armorReduced,
                    weaponBonusApplied,
                    armorAdjustedDamage,
                    baseDamageTotal
                });
            }

                await this.commitActionAndHandleTurn(
                    {
                        actingPlayerKey: attackerPlayerKey,
                        actingHeroes: attackerHeroes,
                        defenderUpdate: {
                            playerKey: defenderPlayerKey,
                            heroes: defenderHeroes
                        }
                    },
                    previousTurnUserId
                );
            shouldRestoreTurnUser = false;
        } catch (error) {
            console.error("Erreur lors du déroulement de l'attaque :", error);
        } finally {
            if (shouldRestoreTurnUser) {
                await this.restoreTurnUserId(previousTurnUserId);
            }
        }
    }

    private async moveSelectedHeroTo(row: number, col: number): Promise<void> {
        if (
            !this.boardInteractivityEnabled ||
            !this.isMyTurn ||
            this.isProcessingAction ||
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

            await this.commitActionAndHandleTurn(
                {
                    actingPlayerKey: playerKey,
                    actingHeroes: heroesAfterMove
                },
                undefined
            );
    }

    private async lockTurnBeforeDiceSequence(): Promise<string | null> {
        if (!this.combat?.id) {
            return null;
        }
        const previousTurnUserId = this.combat.nextTurnUserId ?? null;
        try {
            await this.combatService.updateCombat(this.combat.id, { nextTurnUserId: null });
            this.combat = { ...this.combat, nextTurnUserId: null };
        } catch (error) {
            console.error('Impossible de verrouiller le tour pendant les dés :', error);
        }
        return previousTurnUserId;
    }

    private async restoreTurnUserId(userId: string | null): Promise<void> {
        if (!this.combat?.id) {
            return;
        }
        if (userId === null) {
            return;
        }
        try {
            await this.combatService.updateCombat(this.combat.id, { nextTurnUserId: userId });
            this.combat = { ...this.combat, nextTurnUserId: userId };
        } catch (error) {
            console.error('Impossible de restaurer le joueur en cours :', error);
        }
    }

    private async commitActionAndHandleTurn(
        params: CommitActionParams,
        fallbackNextTurnUserId?: string | null
    ): Promise<void> {
        if (!this.combat?.id) {
            return;
        }
        const { actingPlayerKey, actingHeroes, defenderUpdate } = params;
        const actingPlayer = this.getCombatPlayer(actingPlayerKey);
        if (!actingPlayer?.hero) {
            return;
        }

        const allHeroesPlayed = actingHeroes.every((hero) => hero.aDejaJoue === 1);
        const storedHeroes = allHeroesPlayed
            ? this.resetHeroesPlayState(actingHeroes)
            : actingHeroes;

        const updatePayload: Partial<CombatInterface> = {};
        const updatedActingPlayer: CombatPlayerInterface = {
            ...actingPlayer,
            hero: storedHeroes
        };
        this.assignPlayerToPayload(updatePayload, actingPlayerKey, updatedActingPlayer);

        let defenderPlayerPatched: CombatPlayerInterface | null = null;
        if (defenderUpdate) {
            const defenderPlayer = this.getCombatPlayer(defenderUpdate.playerKey);
            if (defenderPlayer) {
                defenderPlayerPatched = {
                    ...defenderPlayer,
                    hero: defenderUpdate.heroes
                };
                this.assignPlayerToPayload(updatePayload, defenderUpdate.playerKey, defenderPlayerPatched);
            }
        }

        const currentTurnPlayer = actingPlayer;
        let nextTurnPlayerForMessage: CombatPlayerInterface | null = null;
        let shouldAnnounceTurnSwitch = false;
        let nextTurnUserId = this.combat.nextTurnUserId ?? fallbackNextTurnUserId ?? null;
        let nextPlayerKey: PlayerPosition | null = null;
        let combatWinnerKey: PlayerPosition | null = null;

        if (allHeroesPlayed) {
            const opponentKey = this.getOpponentKey(actingPlayerKey);
            const opponentPlayer = opponentKey ? this.getCombatPlayer(opponentKey) : null;
            if (opponentKey && opponentPlayer?.userId) {
                nextPlayerKey = opponentKey;
            } else {
                nextPlayerKey = actingPlayerKey;
            }
            shouldAnnounceTurnSwitch = true;
        }

        const simulatedJoueur1 = updatePayload.joueur1 ?? this.combat.joueur1 ?? null;
        const simulatedJoueur2 = updatePayload.joueur2 ?? this.combat.joueur2 ?? null;
        const joueur1Alive = this.countAliveHeroes(simulatedJoueur1);
        const joueur2Alive = this.countAliveHeroes(simulatedJoueur2);
        if (joueur1Alive > 0 && joueur2Alive === 0) {
            combatWinnerKey = 'joueur1';
        } else if (joueur2Alive > 0 && joueur1Alive === 0) {
            combatWinnerKey = 'joueur2';
        }
        const combatEnded = combatWinnerKey !== null;
        if (combatEnded) {
            updatePayload.statut = 3;
            nextTurnUserId = null;
            nextPlayerKey = null;
            shouldAnnounceTurnSwitch = false;
            nextTurnPlayerForMessage = null;
        }

        let nextPlayerUpdate: CombatPlayerInterface | null = null;
        if (!combatEnded && nextPlayerKey) {
            const combatNextPlayer = this.getCombatPlayer(nextPlayerKey);
            const baseNextPlayer =
                defenderPlayerPatched && defenderUpdate?.playerKey === nextPlayerKey
                    ? defenderPlayerPatched
                    : combatNextPlayer;

            if (baseNextPlayer?.userId) {
                nextTurnUserId = baseNextPlayer.userId;
            }
            if (nextPlayerKey !== actingPlayerKey && baseNextPlayer?.hero) {
                const resetHeroes = this.resetHeroesPlayState(
                    this.normalizeHeroArray(baseNextPlayer.hero)
                );
                nextPlayerUpdate = {
                    ...baseNextPlayer,
                    hero: resetHeroes
                };
                this.assignPlayerToPayload(updatePayload, nextPlayerKey, nextPlayerUpdate);
            }
            if (shouldAnnounceTurnSwitch) {
                nextTurnPlayerForMessage =
                    nextPlayerKey === actingPlayerKey
                        ? updatedActingPlayer
                        : nextPlayerUpdate ?? baseNextPlayer ?? null;
            }
        }

        updatePayload.nextTurnUserId = combatEnded ? null : nextTurnUserId ?? null;

        this.isProcessingAction = true;
        try {
            await this.combatService.updateCombat(this.combat.id, updatePayload);
            if (updatePayload.joueur1) {
                this.applyPlayerUpdate('joueur1', updatePayload.joueur1);
            }
            if (updatePayload.joueur2) {
                this.applyPlayerUpdate('joueur2', updatePayload.joueur2);
            }
            if (this.combat) {
                const statutPatch =
                    typeof updatePayload.statut !== 'undefined'
                        ? { statut: updatePayload.statut }
                        : {};
                this.combat = {
                    ...this.combat,
                    nextTurnUserId: updatePayload.nextTurnUserId ?? null,
                    ...statutPatch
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
            console.error("Erreur lors de la mise à jour de l'action du héros:", error);
        } finally {
            this.isProcessingAction = false;
        }
    }

    private async publishCombatStartMessages(
        combatId: string,
        heroPayload: HeroCombatInterface[],
        startingPlayerEmail: string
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
            contenu: `Le combat peut commencer ! Le joueur ${startingPlayerEmail} commence a jouer.`
        });
    }

    private resetViewState(): void {
        this.selectedHeroIds = [];
        this.availableHeroes = [];
        this.joinError = null;
        this.isJoiningCombat = false;
        this.boardState = this.createEmptyBoard();
        this.clearBoardSelection();
        this.messagesSubscription?.unsubscribe();
        this.messagesSubscription = null;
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

    private async runDiceAnimationSequence(context: AttackAnimationContext): Promise<void> {
        const shouldAnimate = this.currentUserId === context.attackerHero.userId;
        if (shouldAnimate) {
            const diceGroups = this.buildDiceGroups(
                context.attackRoll,
                context.dodgeRoll,
                context.damageRoll,
                context.attackOutcome,
                context.weaponBonusApplied
            );
            this.startDiceAnimation(diceGroups, {
                attackerHeroId: context.attackerHero.id,
                attackerName: context.attackerHero.name,
                defenderName: context.defenderHero.name,
                attackerUserId: context.attackerHero.userId,
                outcomeText: ''
            });
        } else {
            this.stopDiceAnimation();
        }

        await this.playDiceGroupSequence('attack', context.attackRoll, shouldAnimate);
        await this.waitForDelay(this.dicePhaseDelayMs);
        await this.playDiceGroupSequence('dodge', context.dodgeRoll, shouldAnimate);

        if (context.attackOutcome === 'hit' && context.damageRoll) {
            await this.waitForDelay(this.dicePhaseDelayMs);
            await this.playDiceGroupSequence('damage', context.damageRoll, shouldAnimate);
        }

        await this.waitForDelay(this.dicePhaseDelayMs);

        if (shouldAnimate) {
            this.completeDiceAnimation(context);
        }
    }

    private async playDiceGroupSequence(
        phase: AttackDicePhase,
        roll: DiceRollResult,
        animate: boolean
    ): Promise<void> {
        if (!animate) {
            const diceCount = roll.dice.length;
            if (diceCount > 0) {
                await this.waitForDelay(this.diceRevealIntervalMs * diceCount);
            }
            return;
        }
        const group = this.getDiceGroup(phase);
        if (!group) {
            return;
        }
        group.visible = true;
        if (this.diceAnimation) {
            this.diceAnimation.currentPhase = phase;
        }
        group.displayedTotal = 0;
        group.status = group.dice.length ? 'revealing' : 'done';
        group.dice.forEach((die) => {
            die.currentValue = this.getRandomInt(1, die.sides);
            die.revealed = false;
        });
        for (const die of group.dice) {
            await this.waitForDelay(this.diceRevealIntervalMs);
            die.currentValue = die.finalValue;
            die.revealed = true;
            group.displayedTotal += die.finalValue;
        }
        if (!group.dice.length) {
            group.displayedTotal = 0;
        }
        group.status = 'done';
    }

    private waitForDelay(durationMs: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(() => resolve(), durationMs);
        });
    }

    private completeDiceAnimation(context: AttackAnimationContext): void {
        if (!this.diceAnimation) {
            return;
        }
        let outcomeText: string;
        if (context.attackOutcome === 'hit' && context.damageRoll) {
            const baseDamage = context.baseDamageTotal || context.damageRoll.total;
            if (context.armorReduced) {
                const armorResult = context.armorAdjustedDamage || Math.ceil(baseDamage / 2);
                if (context.weaponBonusApplied) {
                    outcomeText = `${context.defenderHero.name} a subit ${baseDamage} / 2 = ${armorResult}, puis ${armorResult} + ${context.weaponBonusApplied} = ${context.effectiveDamage} pts de dégâts grâce à son armure complète.`;
                } else {
                    outcomeText = `${context.defenderHero.name} a subit ${baseDamage} / 2 = ${context.effectiveDamage} pts de dégâts grâce à son armure complète.`;
                }
            } else {
                if (context.weaponBonusApplied) {
                    outcomeText = `${context.defenderHero.name} ne parvient pas à esquiver, il subit ${baseDamage} + ${context.weaponBonusApplied} = ${context.effectiveDamage} points de dégâts.`;
                } else {
                    outcomeText = `${context.defenderHero.name} ne parvient pas à esquiver, il subit ${context.effectiveDamage} points de dégâts.`;
                }
            }
        } else {
            outcomeText = `${context.defenderHero.name} esquive l'attaque ! Il perd 1 pts d'esquive...`;
        }
        this.diceAnimation.outcomeText = outcomeText;
        this.diceAnimation.isAnimating = false;
        this.diceAnimation.currentPhase = null;
        this.stopDiceRandomization();
        this.diceAnimation.groups.forEach((group) => {
            group.visible = true;
            const diceSum = group.dice.reduce((sum, die) => sum + die.finalValue, 0);
            group.displayedTotal = group.displayedTotal || diceSum;
            group.status = 'done';
            group.dice.forEach((die) => {
                die.currentValue = die.finalValue;
                die.revealed = true;
            });
        });
    }

    private getDiceGroup(phase: AttackDicePhase): DiceGroupDisplay | undefined {
        return this.diceAnimation?.groups.find((group) => group.phase === phase);
    }

    dismissDiceAnimation(): void {
        if (!this.diceAnimation) {
            return;
        }
        this.stopDiceAnimation(true);
        this.diceAnimation = null;
    }

    getDiceImageSrc(die: DiceDisplay): string {
        const clampedValue = Math.max(1, Math.min(die.sides, die.currentValue));
        if (die.sides === 3) {
            return `/dices/des3_${clampedValue}.png`;
        }
        return `/dices/${clampedValue}.png`;
    }

    private rollStatDice(statValue: number): DiceRollResult {
        const sanitized = Math.max(0, Number.isFinite(statValue) ? statValue : 0);
        const halfStat = sanitized / 2;
        const d6Count = Math.max(0, Math.floor(halfStat));
        const fractionalPart = halfStat - Math.floor(halfStat);
        const hasHalfDie = Math.abs(fractionalPart - 0.5) <= 0.01;
        const dice: DiceValue[] = [];
        for (let i = 0; i < d6Count; i += 1) {
            dice.push({ sides: 6, value: this.getRandomInt(1, 6) });
        }
        if (hasHalfDie) {
            dice.push({ sides: 3, value: this.getRandomInt(1, 3) });
        }
        const total = dice.reduce((sum, die) => sum + die.value, 0);
        return { dice, total };
    }

    private buildDiceGroups(
        attackRoll: DiceRollResult,
        dodgeRoll: DiceRollResult,
        damageRoll: DiceRollResult | null,
        outcome: AttackResolution,
        damageBonus = 0
    ): DiceGroupDisplay[] {
        const groups: DiceGroupDisplay[] = [
            this.createDiceGroup("Jet d'attaque", 'attack', attackRoll),
            this.createDiceGroup("Jet d'esquive", 'dodge', dodgeRoll)
        ];
        if (outcome === 'hit' && damageRoll) {
            const damageGroup = this.createDiceGroup('Dégâts', 'damage', damageRoll);
            if (damageBonus > 0) {
                damageGroup.bonusValue = damageBonus;
                damageGroup.bonusLabel = `+${damageBonus} arme`;
            }
            groups.push(damageGroup);
        }
        return groups;
    }

    private createDiceGroup(
        label: string,
        phase: AttackDicePhase,
        roll: DiceRollResult
    ): DiceGroupDisplay {
        const diceCountDisplay = this.getDiceCountDisplay(roll);
        return {
            id: `${phase}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label,
            phase,
            total: roll.total,
            dice: roll.dice.map((die, index) => ({
                id: `${phase}-die-${index}-${Math.random().toString(36).slice(2, 5)}`,
                sides: die.sides,
                currentValue: die.value,
                finalValue: die.value,
                revealed: false
            })),
            visible: false,
            displayedTotal: 0,
            status: 'pending',
            diceCountDisplay
        };
    }

    private getDiceCountDisplay(roll: DiceRollResult): string {
        if (!roll.dice.length) {
            return '0 dé';
        }
        const d6Count = roll.dice.filter((die) => die.sides === 6).length;
        const d3Count = roll.dice.filter((die) => die.sides === 3).length;
        const diceCountValue = d6Count + d3Count * 0.5;
        const formattedValue = Number.isInteger(diceCountValue)
            ? diceCountValue.toString()
            : diceCountValue.toFixed(1);
        const pluralSuffix = diceCountValue === 1 ? '' : 's';
        return `${formattedValue} dé${pluralSuffix}`;
    }

    private startDiceAnimation(
        groups: DiceGroupDisplay[],
        context: DiceAnimationContext
    ): void {
        this.stopDiceAnimation();
        const preparedGroups: DiceGroupDisplay[] = groups.map((group) => ({
            ...group,
            visible: false,
            displayedTotal: 0,
            status: 'pending',
            dice: group.dice.map((die) => ({
                ...die,
                currentValue: this.getRandomInt(1, die.sides),
                revealed: false
            }))
        }));
        this.diceAnimation = {
            attackerHeroId: context.attackerHeroId,
            attackerUserId: context.attackerUserId,
            attackerName: context.attackerName,
            defenderName: context.defenderName,
            outcomeText: context.outcomeText,
            groups: preparedGroups,
            isAnimating: true,
            currentPhase: null
        };
        this.diceAnimationIntervalId = setInterval(
            () => this.randomizeDiceFaces(),
            this.diceAnimationFrequencyMs
        );
    }

    private randomizeDiceFaces(): void {
        if (!this.diceAnimation) {
            return;
        }
        this.diceAnimation.groups.forEach((group) => {
            if (!group.visible || group.status === 'done') {
                return;
            }
            group.dice.forEach((die) => {
                if (!die.revealed) {
                    die.currentValue = this.getRandomInt(1, die.sides);
                }
            });
        });
    }

    private stopDiceAnimation(revealFinal = false): void {
        this.stopDiceRandomization();
        if (revealFinal && this.diceAnimation) {
            this.diceAnimation.groups.forEach((group) => {
                group.dice.forEach((die) => {
                    die.currentValue = die.finalValue;
                    die.revealed = true;
                });
                group.displayedTotal = group.dice.reduce(
                    (sum, die) => sum + die.finalValue,
                    0
                );
                group.status = 'done';
            });
            this.diceAnimation.isAnimating = false;
        } else if (!revealFinal) {
            this.diceAnimation = null;
        }
    }

    private stopDiceRandomization(): void {
        if (this.diceAnimationIntervalId) {
            clearInterval(this.diceAnimationIntervalId);
            this.diceAnimationIntervalId = null;
        }
    }

    private async publishAttackMessage(params: AttackMessagePayload): Promise<void> {
        const {
            combatId,
            attacker,
            defender,
            attackRoll,
            dodgeRoll,
            damageRoll,
            attackOutcome,
            defenderRemainingPv,
            effectiveDamage,
            armorReduced,
            weaponBonusApplied,
            armorAdjustedDamage,
            baseDamageTotal
        } = params;
        const firstMessage = `${attacker.name} attaque ${defender.name} : son attaque est de ${attackRoll.total} et l'esquive de ${defender.name} est de ${dodgeRoll.total}.`;
        const messages: string[] = [firstMessage];
        if (attackOutcome === 'hit' && damageRoll) {
            const baseDamage = baseDamageTotal || damageRoll.total;
            if (armorReduced) {
                if (weaponBonusApplied) {
                    messages.push(
                        `${defender.name} a subit ${baseDamage} / 2 = ${armorAdjustedDamage}, puis ${armorAdjustedDamage} + ${weaponBonusApplied} = ${effectiveDamage} pts de dégâts grâce à son armure complète.`
                    );
                } else {
                    messages.push(
                        `${defender.name} a subit ${baseDamage} / 2 = ${effectiveDamage} pts de dégâts grâce à son armure complète.`
                    );
                }
            } else {
                if (weaponBonusApplied) {
                    messages.push(
                        `${defender.name} ne parvient pas à esquiver, il subit ${baseDamage} + ${weaponBonusApplied} = ${effectiveDamage} points de dégâts.`
                    );
                } else {
                    messages.push(
                        `${defender.name} ne parvient pas à esquiver, il subit ${effectiveDamage} points de dégâts.`
                    );
                }
            }
        } else {
            messages.push(`${defender.name} esquive l'attaque ! Il perd 1 pts d'esquive...`);
        }
        const remainingPv = Math.round(defenderRemainingPv);
        if (remainingPv <= 0) {
            messages.push(`${defender.name} est mort !`);
        }
        try {
            for (const contenu of messages) {
                await this.combatService.addCombatMessage({
                    combatId,
                    date: new Date().toISOString(),
                    contenu
                });
            }
        } catch (error) {
            console.error("Impossible d'ajouter le message d'attaque:", error);
        }
    }

    private getRandomInt(min: number, max: number): number {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    private resetHeroesPlayState(heroes: HeroCombatInterface[]): HeroCombatInterface[] {
        return heroes.map((hero) =>
            hero.pv > 0 ? { ...hero, aDejaJoue: 0 as 0 } : { ...hero, aDejaJoue: 1 as 1 }
        );
    }

    private countAliveHeroes(player: CombatPlayerInterface | null): number {
        if (!player?.hero) {
            return 0;
        }
        return this.normalizeHeroArray(player.hero).filter((hero) => hero.pv > 0).length;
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

    isHeroDead(hero: HeroCombatInterface | HeroWithEquipment | null): boolean {
        if (!hero) {
            return false;
        }
        return Number(hero.pv ?? 0) <= 0;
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

    isPlayerFriendly(playerPosition: PlayerPosition): boolean {
        if (playerPosition === 'joueur2' && this.isJoinMode) {
            return true;
        }
        const player = this.getCombatPlayer(playerPosition);
        if (player?.userId && this.currentUserId) {
            return player.userId === this.currentUserId;
        }
        return playerPosition === 'joueur1';
    }

    getHeroHealthFillClasses(playerPosition: PlayerPosition): Record<string, boolean> {
        const isFriendly = this.isPlayerFriendly(playerPosition);
        return {
            'hero-health-fill-friendly': isFriendly,
            'hero-health-fill-enemy': !isFriendly
        };
    }

    getHeroHealthPercent(hero: HeroCombatInterface | null): number {
        if (!hero) {
            return 0;
        }
        const max = this.getHeroMaxHealth(hero);
        if (max <= 0) {
            return 0;
        }
        return Math.max(0, Math.min(100, (hero.pv / max) * 100));
    }

    getHeroHealthText(hero: HeroCombatInterface | null): string {
        if (!hero) {
            return '0 / 0';
        }
        const current = Math.max(0, Math.round(hero.pv));
        const max = Math.max(0, Math.round(this.getHeroMaxHealth(hero)));
        return `${current} / ${max}`;
    }

    private getHeroMaxHealth(hero: HeroCombatInterface | null): number {
        if (!hero) {
            return 0;
        }
        return Number(hero.pvInitial ?? hero.pv ?? 0) || 0;
    }

    isMessageFresh(messageId: string | number | null | undefined): boolean {
        if (messageId === null || messageId === undefined) {
            return false;
        }
        return this.recentMessageIds.has(String(messageId));
    }

    private scheduleMessageHighlight(messageId: string): void {
        if (this.recentMessageIds.has(messageId)) {
            return;
        }
        this.recentMessageIds.add(messageId);
        setTimeout(() => {
            this.recentMessageIds.delete(messageId);
        }, this.messageHighlightDurationMs);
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
    armureComplete?: 0 | 1;
};
type CombatWinner = {
    playerKey: PlayerPosition;
    player: CombatPlayerInterface;
};
type CommitActionParams = {
    actingPlayerKey: PlayerPosition;
    actingHeroes: HeroCombatInterface[];
    defenderUpdate?: {
        playerKey: PlayerPosition;
        heroes: HeroCombatInterface[];
    } | null;
};
type DiceSides = 6 | 3;
type DiceValue = {
    sides: DiceSides;
    value: number;
};
type DiceRollResult = {
    dice: DiceValue[];
    total: number;
};
type AttackResolution = 'hit' | 'dodged';
type DiceDisplay = {
    id: string;
    sides: DiceSides;
    currentValue: number;
    finalValue: number;
    revealed: boolean;
};
type AttackDicePhase = 'attack' | 'dodge' | 'damage';
type DiceGroupDisplay = {
    id: string;
    label: string;
    phase: AttackDicePhase;
    total: number;
    dice: DiceDisplay[];
    visible: boolean;
    displayedTotal: number;
    status: 'pending' | 'revealing' | 'done';
    diceCountDisplay: string;
    bonusValue?: number;
    bonusLabel?: string;
};
type DiceAnimationState = {
    attackerHeroId: string;
    attackerUserId: string | null;
    attackerName: string;
    defenderName: string;
    outcomeText: string;
    groups: DiceGroupDisplay[];
    isAnimating: boolean;
    currentPhase: AttackDicePhase | null;
};
type DiceAnimationContext = {
    attackerHeroId: string;
    attackerUserId: string | null;
    attackerName: string;
    defenderName: string;
    outcomeText: string;
};
type AttackAnimationContext = {
    attackerHero: HeroCombatInterface;
    defenderHero: HeroCombatInterface;
    attackRoll: DiceRollResult;
    dodgeRoll: DiceRollResult;
    damageRoll: DiceRollResult | null;
    attackOutcome: AttackResolution;
    defenderRemainingPv: number;
    effectiveDamage: number;
    armorReduced: boolean;
    weaponBonusApplied: number;
    armorAdjustedDamage: number;
    baseDamageTotal: number;
};
type AttackMessagePayload = {
    combatId: string;
    attacker: HeroCombatInterface;
    defender: HeroCombatInterface;
    attackRoll: DiceRollResult;
    dodgeRoll: DiceRollResult;
    damageRoll: DiceRollResult | null;
    attackOutcome: AttackResolution;
    defenderRemainingPv: number;
    effectiveDamage: number;
    armorReduced: boolean;
    weaponBonusApplied: number;
    armorAdjustedDamage: number;
    baseDamageTotal: number;
};
