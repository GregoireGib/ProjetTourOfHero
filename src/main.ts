import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

import { getApp, getApps } from '@angular/fire/app';

bootstrapApplication(App, appConfig)
    .catch((err) => console.error(err))
    .then(() => {
        console.log('Firebase apps initialisées :', getApps());
        console.log('App courante :', getApp());
    });
