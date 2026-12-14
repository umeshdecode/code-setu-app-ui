import { TranslatePipe } from '../../i18n/translate.pipe';
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Assignments } from 'src/app/models/assignments';
import { VehicleService } from 'src/app/services/vehicle.service';
import { PaginationComponent } from '../pagination/pagination.component';
import { ManageAssignmentDialogComponent } from '../assignment/manage-assignment-dialog.component';

@Component({
  selector: 'app-vehicle-management',
  standalone: true,
  imports: [TranslatePipe, CommonModule, RouterModule, MatIconModule, FormsModule, PaginationComponent, MatDialogModule, ManageAssignmentDialogComponent],
  templateUrl: './vehicle-management.component.html',
  styleUrls: ['./vehicle-management.component.css']
})
export class VehicleManagementComponent implements OnInit {
  // 1. Data storage
  private allAssignments: Assignments[] = []; 
  public assignments: Assignments[] = []; 
  public totalRecords :number = 0;
  // 2. Pagination State
  public currentPageNumber: number = 0; 
  public pageSize: number = 5;
  public totalElements: number = 0;
  public totalPages: number = 0;
  public Math = Math;

  public searchText: string = '';
  public selectedStatus: string = 'All';
  public startDate: string = '';
  public endDate: string = '';
  public cards = [
    { icon: 'local_shipping', title: 'Vehicles', description: 'Manage all vehicles', route: '/vehicle-management/vehicles', accent: 'blue' },
    { icon: 'person', title: 'Drivers', description: 'Manage all drivers', route: '/vehicle-management/drivers', accent: 'orange' },
    { icon: 'link', title: 'Assignments', description: 'Assign vehicle to driver', route: '/vehicle-management/assignments', accent: 'green' }
  ];

  constructor(
    private vehicleService: VehicleService,
    private router: Router,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    // Initial data fetch
    this.handlePageChange(0);
  }

  // 3. FIXED: Renamed method to avoid conflict with potential EventEmitters
  handlePageChange(page: number): void {
    this.currentPageNumber = page;
    
    // Ensure getAssignment() returns an Observable from HttpClient
    this.vehicleService.getAssignment().subscribe({
      next: (data: Assignments[]) => {
        this.allAssignments = data;
        this.totalElements = data.length;
        this.totalPages = Math.ceil(this.totalElements / this.pageSize);
        this.updatePagedView();
      },
      error: (err) => console.error('API Error:', err)
    });
  }

  // updatePagedView(): void {
  //   const start = this.currentPageNumber * this.pageSize;
  //   const end = start + this.pageSize;
  //   this.assignments = this.allAssignments.slice(start, end);
  // }

  // 4. FIXED: Logic for size change
  handleSizeChange(newSize: number): void {
    this.pageSize = newSize;
    this.currentPageNumber = 0; // Reset to page 1
    this.updatePagedView();
  }

  addAssigne(): void {
    this.router.navigate(['/vehicle-management/assignments']);
  }
  goToPage(pageNumber: number): void {
    this.currentPageNumber = pageNumber;
    this.handlePageChange(pageNumber);
}

changePageSize(newSize: number): void {
    this.pageSize = newSize;
    this.currentPageNumber = 0;
    this.handlePageChange(0);
}

  // Use a getter for real-time filtering
  get filteredAssignments(): Assignments[] {
    const search = this.searchText.trim().toLowerCase();
    const start = this.startDate ? new Date(this.startDate) : null;
    const end = this.endDate ? new Date(this.endDate) : null;

    return this.allAssignments.filter(item => {
      // 1. Search Logic: Check names, IDs, and registration numbers
      const searchableText = [
        item.driverName,
        item.registrationNumber,
        item.driverId,
        item.vehicleId
      ].join(' ').toLowerCase();

      const assignmentDate = item.assignedAt ? new Date(item.assignedAt) : null;

      // 2. Matching Conditions
      const matchesSearch = !search || searchableText.includes(search);
      const matchesStatus = this.selectedStatus === 'All' || 
                            (this.selectedStatus === 'Active' ? item.active : !item.active);
      const matchesStart = !start || (assignmentDate !== null && assignmentDate >= start);
      const matchesEnd = !end || (assignmentDate !== null && assignmentDate <= end);

      return matchesSearch && matchesStatus && matchesStart && matchesEnd;
    });
  }

  // Update this to use the filtered list for pagination
  updatePagedView(): void {
    const dataToPage = this.filteredAssignments;
    this.totalRecords = dataToPage.length; // Ensure totalRecords updates based on filter
    this.totalPages = Math.ceil(this.totalRecords / this.pageSize);

    const start = this.currentPageNumber * this.pageSize;
    const end = start + this.pageSize;
    this.assignments = dataToPage.slice(start, end);
  }

  // Trigger update whenever a filter changes
  onFilterChange(): void {
    this.currentPageNumber = 0;
    this.updatePagedView();
  }

  openManageDialog(item: any): void {
    const dialogRef = this.dialog.open(ManageAssignmentDialogComponent, {
      width: '480px',
      data: { assignment: item },
      disableClose: true
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.completed || result?.updated) {
        // Reload data
        this.handlePageChange(this.currentPageNumber);
      }
    });
  }
}