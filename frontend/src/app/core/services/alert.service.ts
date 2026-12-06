import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class AlertService {
  success(message: string, title = 'تم بنجاح'): Promise<any> {
    return Swal.fire({
      icon: 'success',
      title,
      text: message,
      confirmButtonText: 'حسناً',
      confirmButtonColor: '#2563eb'
    });
  }

  toastSuccess(message: string): Promise<any> {
    return Swal.fire({
      toast: true,
      position: 'top-start',
      icon: 'success',
      title: message,
      showConfirmButton: false,
      timer: 2600,
      timerProgressBar: true
    });
  }

  error(message: string, title = 'تنبيه'): Promise<any> {
    return Swal.fire({
      icon: 'error',
      title,
      text: message,
      confirmButtonText: 'إغلاق',
      confirmButtonColor: '#dc2626'
    });
  }

  async confirmDelete(itemLabel = 'هذا السجل'): Promise<boolean> {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'تأكيد الحذف',
      text: `هل أنت متأكد من حذف ${itemLabel}؟ لا يمكن التراجع عن هذه العملية.`,
      showCancelButton: true,
      confirmButtonText: 'نعم، احذف',
      cancelButtonText: 'إلغاء',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b'
    });
    return Boolean(result.isConfirmed);
  }
}
