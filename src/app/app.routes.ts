import { Routes } from '@angular/router';
import { Heroes } from './components/heroes/heroes';
import { HeroDetail } from './components/hero-detail/hero-detail';
import { Dashboard } from './components/dashboard/dashboard';
import { Combats } from './components/combats/combats';
import { CombatView } from './components/combat-view/combat-view';
import { CombatCreate } from './components/combat-create/combat-create';
import { Armes } from './components/armes/armes';
import { ArmeDetail } from './components/arme-detail/arme-detail';
import { Casques } from './components/casques/casques';
import { CasqueDetail } from './components/casque-detail/casque-detail';
import { Plastrons } from './components/plastrons/plastrons';
import { PlastronDetail } from './components/plastron-detail/plastron-detail';
import { Jambieres } from './components/jambieres/jambieres';
import { JambiereDetail } from './components/jambiere-detail/jambiere-detail';
import { LoginComponent } from './components/login/login';
import { RegisterComponent } from './components/register/register';
import { authGuard } from './services/auth.guard';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },
    { path: 'register', component: RegisterComponent },
    {
        path: '',
        canActivate: [authGuard],
        children: [
            { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
            { path: 'dashboard', component: Dashboard },
            { path: 'combats', component: Combats },
            { path: 'combats/new', component: CombatCreate },
            { path: 'combats/:id', component: CombatView },
            { path: 'heroes', component: Heroes },
            { path: 'detail/:id', component: HeroDetail },
            { path: 'hero/new', component: HeroDetail },
            { path: 'armes', component: Armes },
            { path: 'arme-detail/:id', component: ArmeDetail },
            { path: 'arme/new', component: ArmeDetail },
            { path: 'casques', component: Casques },
            { path: 'casque-detail/:id', component: CasqueDetail },
            { path: 'casque/new', component: CasqueDetail },
            { path: 'plastrons', component: Plastrons },
            { path: 'plastron-detail/:id', component: PlastronDetail },
            { path: 'plastron/new', component: PlastronDetail },
            { path: 'jambieres', component: Jambieres },
            { path: 'jambiere-detail/:id', component: JambiereDetail },
            { path: 'jambiere/new', component: JambiereDetail },
        ]
    },
    { path: '**', redirectTo: 'dashboard' }
];
