import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h2>السنتر والقاعات والخزائن</h2>
          <p>الخطوة 1: إعداد بيانات السنتر الرئيسية، القاعات الدراسية، والخزائن المالية.</p>
        </div>
      </div>

      @if (message()) {
        <div class="alert alert-success">{{ message() }}</div>
      }

      <!-- Center Profile -->
      <div class="card">
        <h3 style="margin-top: 0">بيانات السنتر</h3>
        <form class="form-grid" (ngSubmit)="saveProfile()">
          <div class="field">
            <label>اسم السنتر</label>
            <input [(ngModel)]="profile.name" name="name" required />
          </div>
          <div class="field">
            <label>اسم الفرع</label>
            <input [(ngModel)]="profile.branchName" name="branchName" />
          </div>
          <div class="field">
            <label>رقم الهاتف</label>
            <input [(ngModel)]="profile.phone" name="phone" />
          </div>
          <div class="field">
            <label>العنوان</label>
            <input [(ngModel)]="profile.address" name="address" />
          </div>
          <button class="btn btn-primary" type="submit">حفظ البيانات</button>
        </form>
      </div>

      <div class="grid-2">
        <!-- Rooms -->
        <div class="card">
          <h3 style="margin-top: 0">القاعات الدراسية</h3>
          <form class="form-grid" (ngSubmit)="addRoom()" style="margin-bottom: 14px">
            <div class="field">
              <label>اسم القاعة</label>
              <input [(ngModel)]="roomForm.name" name="roomName" placeholder="مثال: قاعة 1" required />
            </div>
            <div class="field">
              <label>السعة</label>
              <input type="number" [(ngModel)]="roomForm.capacity" name="capacity" min="1" required />
            </div>
            <button class="btn btn-primary" type="submit">إضافة قاعة</button>
          </form>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>القاعة</th>
                  <th>السعة</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                @for (room of rooms(); track room._id) {
                  <tr>
                    <td>{{ room.name }}</td>
                    <td>{{ room.capacity }} طالب</td>
                    <td>
                      <button class="btn btn-danger" type="button" (click)="removeRoom(room._id)">حذف</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Safes -->
        <div class="card">
          <h3 style="margin-top: 0">الخزائن</h3>
          <form class="form-grid" (ngSubmit)="addSafe()" style="margin-bottom: 14px">
            <div class="field">
              <label>اسم الخزينة</label>
              <input [(ngModel)]="safeForm.name" name="safeName" placeholder="الخزينة الرئيسية" required />
            </div>
            <div class="field">
              <label>النوع</label>
              <select [(ngModel)]="safeForm.type" name="safeType">
                <option value="cash">نقدي</option>
                <option value="vodafone_cash">فودافون كاش</option>
                <option value="instapay">إنستا باي</option>
                <option value="bank">حساب بنكي</option>
              </select>
            </div>
            <div class="field">
              <label>الرصيد الافتتاحي</label>
              <input type="number" [(ngModel)]="safeForm.balance" name="balance" />
            </div>
            <button class="btn btn-primary" type="submit">إضافة خزينة</button>
          </form>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>الخزينة</th>
                  <th>النوع</th>
                  <th>الرصيد</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                @for (safe of safes(); track safe._id) {
                  <tr>
                    <td>{{ safe.name }}</td>
                    <td><span class="badge badge-primary">{{ safe.type }}</span></td>
                    <td><strong>{{ safe.balance | number: '1.0-2' }} ج.م</strong></td>
                    <td>
                      <button class="btn btn-danger" type="button" (click)="removeSafe(safe._id)">حذف</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `
})
export class CenterComponent implements OnInit {
  private api = inject(ApiService);
  profile: any = { name: '', branchName: '', phone: '', address: '' };
  roomForm = { name: '', capacity: 30 };
  safeForm = { name: '', type: 'cash', balance: 0 };
  rooms = signal<any[]>([]);
  safes = signal<any[]>([]);
  message = signal('');

  ngOnInit() {
    this.loadAll();
  }

  loadAll() {
    this.api.getCenterProfile().subscribe((d) => (this.profile = d));
    this.api.getRooms().subscribe((d) => this.rooms.set(d));
    this.api.getSafes().subscribe((d) => this.safes.set(d));
  }

  saveProfile() {
    this.api.updateCenterProfile(this.profile).subscribe(() => {
      this.message.set('تم حفظ بيانات السنتر بنجاح');
    });
  }

  addRoom() {
    if (!this.roomForm.name) return;
    this.api.createRoom(this.roomForm).subscribe(() => {
      this.roomForm = { name: '', capacity: 30 };
      this.loadAll();
    });
  }

  removeRoom(id: string) {
    this.api.deleteRoom(id).subscribe(() => this.loadAll());
  }

  addSafe() {
    if (!this.safeForm.name) return;
    this.api.createSafe(this.safeForm).subscribe(() => {
      this.safeForm = { name: '', type: 'cash', balance: 0 };
      this.loadAll();
    });
  }

  removeSafe(id: string) {
    this.api.deleteSafe(id).subscribe(() => this.loadAll());
  }
}
