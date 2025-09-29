import {Component, inject} from '@angular/core';
import { MessageService } from '../../services/messageService';

@Component({
  selector: 'app-messages',
  imports: [],
  templateUrl: './messages.html',
  styleUrl: './messages.css'
})
export class Messages {
    constructor(public messageService: MessageService) { }
}
