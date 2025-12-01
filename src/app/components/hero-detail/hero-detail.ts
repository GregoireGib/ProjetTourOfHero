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
    Validators
} from '@angular/forms';
import { HerointerfaceService } from '../../services/herointerface-service';
import { HeroInterface } from '../../data/heroInterface';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from '../../services/messageService';
import { ArmeService } from '../../services/arme-service';
import { ArmeInterface } from '../../data/armeInterface';
import { CasqueInterface } from '../../data/casqueInterface';
import { PlastronInterface } from '../../data/plastronInterface';
import { JambiereInterface } from '../../data/jambiereInterface';
import { CasqueService } from '../../services/casque-service';
import { PlastronService } from '../../services/plastron-service';
import { JambiereService } from '../../services/jambiere-service';
import { StorageService } from '../../services/storage.service';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';

type EquipmentCategory = 'armes' | 'casques' | 'plastrons' | 'jambieres';
type EquipmentSortColumn = 'name' | 'attaque' | 'esquive' | 'pv' | 'degats' | '';
type EquipmentSortDirection = 'asc' | 'desc' | '';
type StatKey = 'attaque' | 'esquive' | 'pv' | 'degats';
type EquipmentSlotKey = 'arme' | 'casque' | 'plastron' | 'jambiere';
type EquipmentRow = {
    id: string;
    userId: string;
    name: string;
    attaque: number;
    esquive: number;
    pv: number;
    degats: number;
    imageUrl?: string;
};

type DraggedEquipment = {
    item: EquipmentRow;
    category: EquipmentCategory;
};


@Component({
    selector: 'app-hero-detail',
    standalone: true,
    imports: [
        CommonModule,
        RouterLink,
        ReactiveFormsModule,
        DragDropModule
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
    private casqueService = inject(CasqueService);
    private plastronService = inject(PlastronService);
    private jambiereService = inject(JambiereService);
    private storageService = inject(StorageService);

    armes: ArmeInterface[] = [];
    casques: CasqueInterface[] = [];
    plastrons: PlastronInterface[] = [];
    jambieres: JambiereInterface[] = [];
    sortedEquipment: EquipmentRow[] = [];
    armeData?: ArmeInterface;
    casqueData?: CasqueInterface;
    plastronData?: PlastronInterface;
    jambiereData?: JambiereInterface;
    equipmentTab: EquipmentCategory = 'armes';
    equipmentSortColumn: EquipmentSortColumn = 'name';
    equipmentSortDirection: EquipmentSortDirection = 'desc';
    readonly equipmentTabs: Array<{ key: EquipmentCategory; label: string; icon: string }> = [
        { key: 'armes', label: $localize`:@@equipment.category.weapons:Armes`, icon: '⚔️' },
        { key: 'casques', label: $localize`:@@equipment.category.helmets:Casques`, icon: '🛡️' },
        { key: 'plastrons', label: $localize`:@@equipment.category.chestplates:Plastrons`, icon: '🧥' },
        { key: 'jambieres', label: $localize`:@@equipment.category.greaves:Jambières`, icon: '🥾' }
    ];

    readonly statDefinitions: Array<{ key: StatKey; label: string; icon: string }> = [
        { key: 'attaque', label: $localize`:@@heroDetail.stats.attack:Attaque`, icon: '⚔️' },
        { key: 'esquive', label: $localize`:@@heroDetail.stats.dodge:Esquive`, icon: '🛡️' },
        { key: 'pv', label: $localize`:@@heroDetail.stats.hp:PV`, icon: '❤️' },
        { key: 'degats', label: $localize`:@@heroDetail.stats.damage:Dégâts`, icon: '💥' }
    ];

    readonly equipmentSlots: Array<{ key: EquipmentSlotKey; label: string; icon: string; emptyMessage: string }> = [
        {
            key: 'arme',
            label: $localize`:@@equipment.slot.weapon:Arme`,
            icon: '⚔️',
            emptyMessage: $localize`:@@heroDetail.slotEmpty.weapon:Aucune arme sélectionnée.`
        },
        {
            key: 'casque',
            label: $localize`:@@equipment.slot.helmet:Casque`,
            icon: '🛡️',
            emptyMessage: $localize`:@@heroDetail.slotEmpty.helmet:Aucun casque sélectionné.`
        },
        {
            key: 'plastron',
            label: $localize`:@@equipment.slot.chestplate:Plastron`,
            icon: '🧥',
            emptyMessage: $localize`:@@heroDetail.slotEmpty.chestplate:Aucun plastron sélectionné.`
        },
        {
            key: 'jambiere',
            label: $localize`:@@equipment.slot.greaves:Jambière`,
            icon: '🥾',
            emptyMessage: $localize`:@@heroDetail.slotEmpty.greaves:Aucune jambière sélectionnée.`
        }
    ];

    private readonly equipmentEmptyMessages: Record<EquipmentCategory, string> = {
        armes: $localize`:@@heroDetail.emptyState.weapons:Aucune arme disponible.`,
        casques: $localize`:@@heroDetail.emptyState.helmets:Aucun casque disponible.`,
        plastrons: $localize`:@@heroDetail.emptyState.chestplates:Aucun plastron disponible.`,
        jambieres: $localize`:@@heroDetail.emptyState.greaves:Aucune jambière disponible.`
    };

    private readonly equipmentDetailRoutes: Record<EquipmentCategory, string> = {
        armes: '/arme-detail',
        casques: '/casque-detail',
        plastrons: '/plastron-detail',
        jambieres: '/jambiere-detail'
    };

    private readonly slotToCategoryMap: Record<EquipmentSlotKey, EquipmentCategory> = {
        arme: 'armes',
        casque: 'casques',
        plastron: 'plastrons',
        jambiere: 'jambieres'
    };

    private readonly categoryToSlotMap: Record<EquipmentCategory, EquipmentSlotKey> = {
        armes: 'arme',
        casques: 'casque',
        plastrons: 'plastron',
        jambieres: 'jambiere'
    };

    private readonly equipmentFallbackImages: Record<EquipmentCategory, string> = {
        armes: '/armes/epee.jpeg',
        casques: '/casques/1.jpeg',
        plastrons: '/plastrons/1.jpeg',
        jambieres: '/jambieres/1.jpeg'
    };

    previewUrl = '/heros/1.jpg';
    private objectUrl?: string;
    private selectedFile?: File;
    uploading = false;
    isDragInProgress = false;
    isDropZoneActive = false;
    isDeletingHero = false;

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
                casque: [''],
                plastron: [''],
                jambiere: [''],
                imageUrl: [''],
            },
            { validators: [this.totalPointsValidator(), this.statBoundsValidator()] }
        );

        this.loadArmes();
        this.loadCasques();
        this.loadPlastrons();
        this.loadJambieres();

        const id = this.route.snapshot.paramMap.get('id');

        if (id === 'new' || !id) {
            // Mode création
            this.hero = undefined;
            this.heroForm.patchValue({ imageUrl: '' });
            this.previewUrl = '/heros/1.jpg';
            this.resetEquippedItems();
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

                    this.hydrateEquippedItems(h);
                },
                error: (err) => console.error('Erreur récupération héros :', err)
            });


    }

    private loadArmes(): void {
        this.armeService.getArmes()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (armes) => {
                    this.armes = armes;
                    if (this.equipmentTab === 'armes') {
                        this.sortEquipment();
                    }
                },
                error: (err) => console.error('Erreur chargement armes:', err)
            });
    }

    private loadCasques(): void {
        this.casqueService.getCasques()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (casques) => {
                    this.casques = casques;
                    if (this.equipmentTab === 'casques') {
                        this.sortEquipment();
                    }
                },
                error: (err) => console.error('Erreur chargement casques:', err)
            });
    }

    private loadPlastrons(): void {
        this.plastronService.getPlastrons()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (plastrons) => {
                    this.plastrons = plastrons;
                    if (this.equipmentTab === 'plastrons') {
                        this.sortEquipment();
                    }
                },
                error: (err) => console.error('Erreur chargement plastrons:', err)
            });
    }

    private loadJambieres(): void {
        this.jambiereService.getJambieres()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (jambieres) => {
                    this.jambieres = jambieres;
                    if (this.equipmentTab === 'jambieres') {
                        this.sortEquipment();
                    }
                },
                error: (err) => console.error('Erreur chargement jambières:', err)
            });
    }

    private resetEquippedItems(): void {
        this.armeData = undefined;
        this.casqueData = undefined;
        this.plastronData = undefined;
        this.jambiereData = undefined;
    }

    private hydrateEquippedItems(hero: HeroInterface): void {
        this.resetEquippedItems();
        this.loadEquipmentDetail('arme', hero.arme);
        this.loadEquipmentDetail('casque', hero.casque);
        this.loadEquipmentDetail('plastron', hero.plastron);
        this.loadEquipmentDetail('jambiere', hero.jambiere);
    }

    private loadEquipmentDetail(slot: EquipmentSlotKey, id?: string | null): void {
        if (!id) {
            this.setEquipmentData(slot, undefined);
            return;
        }

        let request$;
        switch (slot) {
            case 'arme':
                request$ = this.armeService.getArme(id);
                break;
            case 'casque':
                request$ = this.casqueService.getCasque(id);
                break;
            case 'plastron':
                request$ = this.plastronService.getPlastron(id);
                break;
            case 'jambiere':
                request$ = this.jambiereService.getJambiere(id);
                break;
        }

        request$?.pipe(takeUntil(this.destroy$)).subscribe({
            next: (item) => this.setEquipmentData(slot, item),
            error: (err) => console.error(`Erreur récupération ${slot} :`, err)
        });
    }

    private setEquipmentData(slot: EquipmentSlotKey, data?: EquipmentRow): void {
        switch (slot) {
            case 'arme':
                this.armeData = data as ArmeInterface | undefined;
                break;
            case 'casque':
                this.casqueData = data as CasqueInterface | undefined;
                break;
            case 'plastron':
                this.plastronData = data as PlastronInterface | undefined;
                break;
            case 'jambiere':
                this.jambiereData = data as JambiereInterface | undefined;
                break;
        }
    }

    setEquipmentTab(tab: EquipmentCategory): void {
        if (this.equipmentTab === tab) {
            return;
        }
        this.equipmentTab = tab;
        this.sortEquipment();
    }

    private sortEquipment(): void {
        const items = [...this.getEquipmentList()];
        const column = this.equipmentSortColumn;
        const direction = this.equipmentSortDirection;

        if (!column || !direction) {
            this.sortedEquipment = items;
            return;
        }

        this.sortedEquipment = items.sort((a, b) => {
            const aVal = a[column];
            const bVal = b[column];

            if (aVal == null) return 1;
            if (bVal == null) return -1;

            if (typeof aVal === 'string' && typeof bVal === 'string') {
                return direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
            }

            const numericA = Number(aVal ?? 0);
            const numericB = Number(bVal ?? 0);
            return direction === 'asc' ? numericA - numericB : numericB - numericA;
        });
    }

    onSortEquipment(column: EquipmentSortColumn): void {
        if (this.equipmentSortColumn === column) {
            if (this.equipmentSortDirection === 'desc') {
                this.equipmentSortDirection = 'asc';
            } else if (this.equipmentSortDirection === 'asc') {
                this.equipmentSortDirection = '';
                this.equipmentSortColumn = '';
            } else {
                this.equipmentSortDirection = 'desc';
            }
        } else {
            this.equipmentSortColumn = column;
            this.equipmentSortDirection = 'desc';
        }

        this.sortEquipment();
    }

    getEquipmentSortState(column: EquipmentSortColumn): EquipmentSortDirection {
        return this.equipmentSortColumn === column ? this.equipmentSortDirection : '';
    }

    private getEquipmentList(tab: EquipmentCategory = this.equipmentTab): EquipmentRow[] {
        switch (tab) {
            case 'casques':
                return this.casques as EquipmentRow[];
            case 'plastrons':
                return this.plastrons as EquipmentRow[];
            case 'jambieres':
                return this.jambieres as EquipmentRow[];
            default:
                return this.armes as EquipmentRow[];
        }
    }

    getEquipmentDetailLink(id: string): string[] {
        const route = this.equipmentDetailRoutes[this.equipmentTab];
        return [route, id];
    }

    getEquipmentImage(item: EquipmentRow, category: EquipmentCategory = this.equipmentTab): string {
        return item.imageUrl || this.equipmentFallbackImages[category];
    }

    getEquipmentEmptyMessage(): string {
        return this.equipmentEmptyMessages[this.equipmentTab];
    }

    private getEquipmentBonusTotals(): Record<StatKey, number> {
        const totals: Record<StatKey, number> = {
            attaque: 0,
            esquive: 0,
            pv: 0,
            degats: 0
        };

        const equipments: Array<EquipmentRow | undefined> = [
            this.armeData,
            this.casqueData,
            this.plastronData,
            this.jambiereData
        ];

        equipments.forEach((item) => {
            if (!item) {
                return;
            }
            totals.attaque += Number(item.attaque ?? 0);
            totals.esquive += Number(item.esquive ?? 0);
            totals.pv += Number(item.pv ?? 0);
            totals.degats += Number(item.degats ?? 0);
        });

        return totals;
    }

    onEquipmentDragStarted(): void {
        this.isDragInProgress = true;
    }

    onEquipmentDragEnded(): void {
        this.isDragInProgress = false;
        this.isDropZoneActive = false;
    }

    onEquipmentDragEntered(): void {
        this.isDropZoneActive = true;
    }

    onEquipmentDragExited(): void {
        this.isDropZoneActive = false;
    }

    onEquipmentDropped(event: CdkDragDrop<null>): void {
        this.isDragInProgress = false;
        this.isDropZoneActive = false;
        const payload = event.item.data as DraggedEquipment | undefined;
        if (!payload) {
            return;
        }

        this.equipDraggedItem(payload);
    }

    private equipDraggedItem(payload: DraggedEquipment): void {
        if (!this.heroForm) {
            return;
        }

        const slot = this.categoryToSlotMap[payload.category];
        if (!slot) {
            return;
        }

        this.heroForm.patchValue({ [slot]: payload.item.id });
        this.setEquipmentData(slot, payload.item);
        this.heroForm.updateValueAndValidity();
        const slotLabel = this.getSlotLabel(slot);
        this.messageService.add($localize`:@@heroDetail.toast.equipped:${payload.item.name} équipé dans ${slotLabel}.`);
    }

    get totalEffectiveStats(): Record<StatKey, number> {
        const baseStats: Record<StatKey, number> = {
            attaque: Number(this.heroForm.get('attaque')?.value ?? 0),
            esquive: Number(this.heroForm.get('esquive')?.value ?? 0),
            pv: Number(this.heroForm.get('pv')?.value ?? 0),
            degats: Number(this.heroForm.get('degats')?.value ?? 0)
        };

        const equipmentTotals = this.getEquipmentBonusTotals();

        return {
            attaque: baseStats.attaque + equipmentTotals.attaque,
            esquive: baseStats.esquive + equipmentTotals.esquive,
            pv: baseStats.pv + equipmentTotals.pv,
            degats: baseStats.degats + equipmentTotals.degats
        };
    }

    get totalEffectiveStatsEntries(): Array<{ key: StatKey; label: string; icon: string; value: number }> {
        const totals = this.totalEffectiveStats;
        return this.statDefinitions.map((definition) => ({
            ...definition,
            value: totals[definition.key]
        }));
    }

    getEquipmentData(slot: EquipmentSlotKey): EquipmentRow | undefined {
        switch (slot) {
            case 'casque':
                return this.casqueData;
            case 'plastron':
                return this.plastronData;
            case 'jambiere':
                return this.jambiereData;
            default:
                return this.armeData;
        }
    }

    getSlotCategory(slot: EquipmentSlotKey): EquipmentCategory {
        return this.slotToCategoryMap[slot];
    }

    removeEquipment(slot: EquipmentSlotKey): void {
        this.heroForm.patchValue({ [slot]: '' });
        this.setEquipmentData(slot, undefined);
        const slotLabel = this.getSlotLabel(slot);
        this.messageService.add($localize`:@@heroDetail.toast.removed:Équipement ${slotLabel} retiré.`);
        this.heroForm.updateValueAndValidity();
    }

    async onDeleteHero(): Promise<void> {
        if (!this.hero?.id || this.isDeletingHero) {
            return;
        }
        const confirmation = window.confirm(
            $localize`:@@heroDetail.deleteConfirm:Voulez-vous vraiment supprimer ce héros ?`
        );
        if (!confirmation) {
            return;
        }

        this.isDeletingHero = true;
        try {
            const heroImage = this.hero.imageUrl ?? '';
            const heroName = this.hero.name;
            await this.heroService.deleteHero(this.hero);
            if (heroImage && !heroImage.startsWith('/')) {
                try {
                    await this.storageService.deleteFileByUrl(heroImage);
                } catch (cleanupError) {
                    console.error("Impossible de supprimer l'image du héros :", cleanupError);
                }
            }
            this.messageService.add($localize`:@@heroDetail.deleteSuccess:Héros supprimé avec succès.`);
            this.router.navigate(['/dashboard']);
        } catch (error) {
            console.error('Erreur lors de la suppression du héros :', error);
            this.messageService.add($localize`:@@heroDetail.deleteError:Impossible de supprimer ce héros.`);
        } finally {
            this.isDeletingHero = false;
        }
    }

    getSlotLabel(slot: EquipmentSlotKey): string {
        return this.equipmentSlots.find((s) => s.key === slot)?.label ?? slot;
    }

    getEquipmentStatEntries(slot: EquipmentSlotKey): Array<{ key: StatKey; label: string; icon: string; value: number }> {
        const data = this.getEquipmentData(slot);
        return this.statDefinitions.map((definition) => ({
            ...definition,
            value: data ? Number(data[definition.key] ?? 0) : 0
        }));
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

    private statBoundsValidator(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const group = control as FormGroup;
            const attaque = Number(group.get('attaque')?.value ?? 0);
            const esquive = Number(group.get('esquive')?.value ?? 0);
            const pv = Number(group.get('pv')?.value ?? 0);
            const degats = Number(group.get('degats')?.value ?? 0);

            const equipmentTotals = this.getEquipmentBonusTotals();

            const combinedValues: Record<StatKey, number> = {
                attaque: attaque + equipmentTotals.attaque,
                esquive: esquive + equipmentTotals.esquive,
                pv: pv + equipmentTotals.pv,
                degats: degats + equipmentTotals.degats
            };

            const errors: ValidationErrors = {};
            if (Object.values(combinedValues).some((value) => value < 1)) {
                errors['minCarac'] = true;
            }
            if (Object.values(combinedValues).some((value) => value > 15)) {
                errors['maxCaracExceeded'] = true;
            }
            return Object.keys(errors).length ? errors : null;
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
