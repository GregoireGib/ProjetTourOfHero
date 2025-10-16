import {Component, inject, OnInit} from '@angular/core';
import {ArmeInterface} from '../../data/armeInterface';
import {ArmeService} from '../../services/arme-service';
import {RouterLink} from '@angular/router';

@Component({
  selector: 'app-armes',
    imports: [
        RouterLink
    ],
  templateUrl: './armes.html',
  styleUrl: './armes.css'
})
export class Armes implements OnInit {
    armes: ArmeInterface[] = [];
    private armeService = inject(ArmeService);


    ngOnInit(): void {
        this.armeService.getArmes().subscribe(armes => this.armes = armes);
    }
}
