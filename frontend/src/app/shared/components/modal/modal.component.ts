import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (isOpen) {
      <div class="cl-modal-backdrop" (click)="onBackdropClick()"></div>
      <div
        class="modal d-block fade show"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        (click)="onBackdropClick()"
      >
        <div
          class="modal-dialog modal-dialog-centered modal-dialog-scrollable"
          [ngClass]="dialogSizeClass"
          (click)="$event.stopPropagation()"
        >
          <div class="modal-content border-0 shadow-lg rounded-4">
            <div class="modal-header border-bottom px-4 py-3">
              <h5 class="modal-title fw-bold mb-0 d-flex align-items-center gap-2">
                @if (icon) {
                  <i class="bi" [ngClass]="icon"></i>
                }
                <span>{{ title }}</span>
              </h5>
              <button
                type="button"
                class="btn-close m-0"
                aria-label="إغلاق"
                (click)="close.emit()"
              ></button>
            </div>

            <div class="modal-body px-4 py-3">
              <ng-content></ng-content>
            </div>

            @if (showFooter) {
              <div class="modal-footer border-top px-4 py-3">
                <ng-content select="[modal-footer]"></ng-content>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .cl-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.55);
        backdrop-filter: blur(2px);
        z-index: 1050;
      }
      .modal {
        z-index: 1055;
      }
    `
  ]
})
export class ModalComponent {
  @Input() isOpen = false;
  @Input() title = '';
  @Input() icon = '';
  @Input() size: 'sm' | 'md' | 'lg' | 'xl' = 'md';
  @Input() showFooter = true;
  @Input() closeOnBackdrop = true;
  @Output() close = new EventEmitter<void>();

  get dialogSizeClass(): string {
    if (this.size === 'sm') return 'modal-sm';
    if (this.size === 'lg') return 'modal-lg';
    if (this.size === 'xl') return 'modal-xl';
    return '';
  }

  onBackdropClick(): void {
    if (this.closeOnBackdrop) {
      this.close.emit();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen) {
      this.close.emit();
    }
  }
}
