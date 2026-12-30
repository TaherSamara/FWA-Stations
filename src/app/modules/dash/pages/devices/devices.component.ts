import { HttpParams } from '@angular/common/http';
import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import * as FileSaver from 'file-saver';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/modules/auth/services/auth.service';
import { DeviceType, getDeviceTypeTab, PermissionCode } from 'src/app/modules/dash/models';
import { ApiService } from '../../services/api.service';
import { HttpService } from '../../services/http.service';
import { PublicService } from '../../services/public.service';
import { ToastrsService } from '../../services/toater.service';
import { DeleteComponent } from '../../shared/delete/delete.component';
import { ImportComponent } from '../../shared/import/import.component';
import { AddEditDevicesComponent } from './add-edit/add-edit.component';

@Component({
  selector: 'app-devices',
  templateUrl: './devices.component.html',
  styleUrls: ['./devices.component.css'],
})
export class DevicesComponent {
  devices: any = [];
  searchText: string = '';
  readonly size: number = 10000;
  totalCount: number;
  totalRecords: number;
  private listRequest?: Subscription;
  deviceType: DeviceType;

  // Permissions
  PermissionCode = PermissionCode;

  constructor(
    public httpService: HttpService,
    private api: ApiService,
    public publicService: PublicService,
    private toastrsService: ToastrsService,
    private modalService: NgbModal,
    private router: Router,
    private route: ActivatedRoute,
    public authService: AuthService,
  ) { }

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      this.deviceType = data['deviceType'];
      this.list();
    });
  }

  list(withLoader: boolean = true): void {
    let params = new HttpParams()
      .set('q', this.searchText)
      .set('size', this.size)
      .set('page', 1)
      .set('type', this.deviceType);

    // Cancel the previous request so its late response can't overwrite this one
    this.listRequest?.unsubscribe();
    this.listRequest = this.httpService
      .list(
        this.api.devices.list,
        { params },
        withLoader ? 'devicesList' : '',
      )
      .subscribe({
        next: (res: any) => {
          if (res.success) {
            this.devices = res.data.data;
            this.totalCount = res.data.total_count;
            this.totalRecords = res.data.total_records;
          } else {
            this.toastrsService.Showerror(res.msg);
          }
        },
      });
  }

  add() {
    const modalRef = this.modalService.open(AddEditDevicesComponent, {
      size: 'md',
      centered: true,
    });
    modalRef.componentInstance.deviceType = this.deviceType;
    modalRef.result.then(() => this.list(false));
  }

  importExcel() {
    const modalRef = this.modalService.open(ImportComponent, {
      size: 'md',
      centered: true,
    });
    modalRef.componentInstance.type = 'subDevices';
    modalRef.componentInstance.deviceType = this.deviceType;
    modalRef.result.then(
      () => this.list(false),
      () => { },
    );
  }

  edit(device: any) {
    const modalRef = this.modalService.open(AddEditDevicesComponent, {
      size: 'md',
      centered: true,
    });
    modalRef.componentInstance.device = device;
    modalRef.result.then(() => this.list(false));
  }

  exportExcel(device: any) {
    this.httpService
      .download(this.api.devices.export(device.id), 'exportAction')
      .subscribe({
        next: (blob: Blob) => {
          FileSaver.saveAs(blob, `${device.name}-sub-devices.xlsx`);
        },
        error: () => {
          this.toastrsService.Showerror('Failed to export sub devices');
        },
      });
  }

  delete(device: any) {
    const modalRef = this.modalService.open(DeleteComponent, {});
    modalRef.componentInstance.id = device.id;
    modalRef.componentInstance.type = 'device';
    modalRef.componentInstance.message = `Do you want to delete ${device.name}?`;
    modalRef.result.then(() => this.list(false));
  }

  get typeLabel(): string {
    return getDeviceTypeTab(this.deviceType)?.label || '';
  }

  get canViewSubDevices(): boolean {
    return this.authService.hasPermission(PermissionCode.VIEW_SUBDEVICES);
  }

  get hasAnyAction(): boolean {
    return this.authService.hasAnyPermission([
      PermissionCode.EDIT_DEVICE,
      PermissionCode.EXPORT_DEVICES,
      PermissionCode.DELETE_DEVICE,
    ]);
  }

  viewSubDevices(device: any) {
    if (!this.canViewSubDevices) return;
    const slug = getDeviceTypeTab(device.type)?.slug || '';
    this.router.navigate(['/sub-devices', slug], {
      queryParams: { deviceId: device.id, deviceName: device.name },
    });
  }
}
