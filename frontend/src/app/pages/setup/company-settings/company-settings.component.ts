import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SetupService } from '../../../core/services/setup.service';
import { AlertService } from '../../../core/services/alert.service';
import { CompanyData } from '../../../core/models/api.models';

@Component({
  selector: 'app-company-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>بيانات السنتر وإعدادات الطباعة</h2>
        <p>إدارة هوية السنتر، الشعار، بيانات التواصل، وإعدادات طباعة الإيصالات</p>
      </div>
    </div>

    @if (loading) {
      <div class="cl-card p-5 text-center text-muted">
        <div class="spinner-border text-primary mb-2"></div>
        <div>جاري تحميل بيانات السنتر...</div>
      </div>
    } @else {
      <form (ngSubmit)="save()" #companyForm="ngForm" class="row g-4" novalidate>
        <!-- Main Form -->
        <div class="col-12 col-lg-8">
          <div class="cl-card p-4">
            <h5 class="fw-bold mb-3 pb-2 border-bottom">
              <i class="bi bi-building text-primary ms-1"></i>
              البيانات الأساسية
            </h5>

            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label class="form-label">اسم السنتر <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control"
                  name="name"
                  [(ngModel)]="form.name"
                  required
                  placeholder="مثال: سنتر لوجين التعليمي"
                />
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label">رقم الهاتف <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control"
                  name="phone"
                  [(ngModel)]="form.phone"
                  required
                  placeholder="010xxxxxxxx"
                />
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label">رقم الواتساب</label>
                <input
                  type="text"
                  class="form-control"
                  name="whatsapp"
                  [(ngModel)]="form.whatsapp"
                  placeholder="010xxxxxxxx"
                />
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label">البريد الإلكتروني</label>
                <input
                  type="email"
                  class="form-control"
                  name="email"
                  [(ngModel)]="form.email"
                  placeholder="info@center.com"
                />
              </div>

              <div class="col-12">
                <label class="form-label">العنوان <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control"
                  name="address"
                  [(ngModel)]="form.address"
                  required
                  placeholder="العنوان بالتفصيل"
                />
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label">صفحة فيسبوك</label>
                <input
                  type="text"
                  class="form-control"
                  name="facebook"
                  [(ngModel)]="form.facebook"
                  placeholder="https://facebook.com/..."
                />
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label">نمط طباعة الإيصال</label>
                <select
                  class="form-select"
                  name="receiptPrintStyle"
                  [(ngModel)]="form.receiptPrintStyle"
                >
                  <option value="80mm">طابعة حرارية 80mm (افتراضي)</option>
                  <option value="58mm">طابعة حرارية 58mm</option>
                  <option value="A5">ورق A5</option>
                  <option value="A4">ورق A4</option>
                </select>
              </div>

              <div class="col-12">
                <label class="form-label">ملاحظات أسفل الإيصال</label>
                <textarea
                  class="form-control"
                  rows="3"
                  name="receiptNotes"
                  [(ngModel)]="form.receiptNotes"
                  placeholder="مثال: يرجى الاحتفاظ بالإيصال..."
                ></textarea>
              </div>
            </div>

            <div class="mt-4 d-flex justify-content-end gap-2">
              <button
                type="submit"
                class="btn btn-primary px-4 fw-bold"
                [disabled]="saving || companyForm.invalid"
              >
                @if (saving) {
                  <span class="spinner-border spinner-border-sm ms-2"></span>
                  جاري الحفظ...
                } @else {
                  <i class="bi bi-check2-circle ms-1"></i>
                  حفظ البيانات
                }
              </button>
            </div>
          </div>
        </div>

        <!-- Logo Upload & Live Preview -->
        <div class="col-12 col-lg-4">
          <div class="cl-card p-4 h-100">
            <h5 class="fw-bold mb-3 pb-2 border-bottom">
              <i class="bi bi-image text-primary ms-1"></i>
              شعار السنتر والمعاينة الفورية
            </h5>

            <div class="logo-preview-box mb-3">
              @if (previewUrl) {
                <img [src]="previewUrl" alt="شعار السنتر" class="logo-img" />
              } @else {
                <div class="text-muted text-center">
                  <i class="bi bi-cloud-arrow-up fs-1 d-block mb-1 opacity-50"></i>
                  <span class="small">لم يتم اختيار شعار بعد</span>
                </div>
              }
            </div>

            <div class="mb-3">
              <label class="form-label">رفع شعار جديد (PNG, JPG, WEBP)</label>
              <input
                type="file"
                class="form-control form-control-sm"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                (change)="onFileSelected($event)"
              />
              <div class="form-text">الحد الأقصى لحجم الصورة 3 ميجابايت</div>
            </div>

            @if (selectedFile || previewUrl) {
              <button
                type="button"
                class="btn btn-outline-danger btn-sm w-100 mb-3"
                (click)="clearLogo()"
              >
                <i class="bi bi-trash ms-1"></i>
                إزالة الشعار
              </button>
            }

            <!-- Mini Receipt Header Preview -->
            <div class="border rounded-3 p-3 bg-light text-center mt-2">
              <div class="small text-muted mb-2">معاينة ترويسة الإيصال ({{ form.receiptPrintStyle }})</div>
              @if (previewUrl) {
                <img [src]="previewUrl" alt="معاينة" style="max-height: 48px" class="mb-2" />
              }
              <div class="fw-bold">{{ form.name || 'اسم السنتر' }}</div>
              <div class="small text-muted">{{ form.address || 'العنوان' }}</div>
              <div class="small text-muted">{{ form.phone || 'رقم الهاتف' }}</div>
              @if (form.receiptNotes) {
                <hr class="my-2" />
                <div class="small text-secondary">{{ form.receiptNotes }}</div>
              }
            </div>
          </div>
        </div>
      </form>
    }
  `,
  styles: [
    `
      .logo-preview-box {
        height: 170px;
        border: 2px dashed #cbd5e1;
        border-radius: 14px;
        background: #f8fafc;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
        overflow: hidden;
      }
      .logo-img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
    `
  ]
})
export class CompanySettingsComponent implements OnInit {
  private readonly setupService = inject(SetupService);
  private readonly alert = inject(AlertService);

  loading = false;
  saving = false;
  selectedFile: File | null = null;
  previewUrl = '';

  form: CompanyData = {
    logoUrl: '',
    name: '',
    phone: '',
    whatsapp: '',
    address: '',
    email: '',
    facebook: '',
    receiptPrintStyle: '80mm',
    receiptNotes: ''
  };

  ngOnInit(): void {
    this.loadCompany();
  }

  loadCompany(): void {
    this.loading = true;
    this.setupService.getCompany().subscribe({
      next: (res) => {
        if (res.data) {
          this.form = {
            ...this.form,
            ...res.data,
            receiptPrintStyle: res.data.receiptPrintStyle || '80mm'
          };
          this.previewUrl = this.form.logoUrl || '';
        }
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل بيانات السنتر');
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      this.alert.error('يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP');
      input.value = '';
      return;
    }

    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.previewUrl = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  clearLogo(): void {
    this.selectedFile = null;
    this.previewUrl = '';
    this.form.logoUrl = '';
  }

  save(): void {
    if (!this.form.name.trim() || !this.form.phone.trim() || !this.form.address.trim()) {
      this.alert.error('يرجى إدخال اسم السنتر ورقم الهاتف والعنوان');
      return;
    }

    const formData = new FormData();
    formData.append('name', this.form.name.trim());
    formData.append('phone', this.form.phone.trim());
    formData.append('whatsapp', (this.form.whatsapp || '').trim());
    formData.append('address', this.form.address.trim());
    formData.append('email', (this.form.email || '').trim());
    formData.append('facebook', (this.form.facebook || '').trim());
    formData.append('receiptPrintStyle', this.form.receiptPrintStyle || '80mm');
    formData.append('receiptNotes', (this.form.receiptNotes || '').trim());

    if (this.selectedFile) {
      formData.append('logo', this.selectedFile);
    } else {
      formData.append('logoUrl', this.form.logoUrl || '');
    }

    this.saving = true;
    this.setupService.saveCompany(formData).subscribe({
      next: (res) => {
        this.saving = false;
        this.selectedFile = null;
        if (res.data) {
          this.form = { ...this.form, ...res.data };
          this.previewUrl = this.form.logoUrl || '';
        }
        this.alert.toastSuccess(res.message || 'تم حفظ بيانات السنتر بنجاح');
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'حدث خطأ أثناء حفظ البيانات');
      }
    });
  }
}
