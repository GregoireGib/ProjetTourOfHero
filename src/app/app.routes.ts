import { Routes } from '@angular/router';
import { Heroes } from './components/heroes/heroes';
import { HeroDetail } from './components/hero-detail/hero-detail';
import {Dashboard} from './components/dashboard/dashboard';
import {Armes} from './components/armes/armes';
import {ArmeDetail} from './components/arme-detail/arme-detail';

export const routes: Routes = [
    { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
    { path: 'dashboard', component: Dashboard },
    { path: 'heroes', component: Heroes },
    { path: 'detail/:id', component: HeroDetail },
    { path: 'hero/new', component: HeroDetail },
    { path: 'armes', component: Armes },
    { path: 'arme-detail/:id', component: ArmeDetail },
    { path: 'arme/new', component: ArmeDetail },

];
