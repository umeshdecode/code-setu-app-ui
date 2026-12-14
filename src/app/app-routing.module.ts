import { VoucherListComponent } from './component/voucher/voucher-list.component';
import { FleetDocumentsComponent } from './component/g6docs/fleet-documents.component';
import { DamageClaimsComponent } from './component/g6docs/damage-claims.component';
import { ServiceAgreementsComponent } from './component/g6docs/service-agreements.component';
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './component/home/home.component';
import { LoginComponent } from './component/login/login.component';
import { DashboardComponent } from './component/dashboard/dashboard.component';
import { SignupComponent } from './component/signup/signup.component';
import { ServicesComponent } from './component/services/services.component';
import { AboutComponent } from './component/about/about.component';
import { ContectUsComponent } from './component/contect-us/contect-us.component';
import { AuthGuard } from './services/guard/auth.guard';
import { PermissionGuard } from './services/guard/permission.guard';
import { FooterComponent } from './component/footer/footer.component';
import { RoleComponent } from './component/component/role/role.component';
import { UpdateroleComponent } from './component/updaterole/updaterole.component';
import { RolesDetailsComponent } from './roles-details/roles-details.component';
import { DepartmentComponent } from './component/component/department/department.component';
import { PlanscreenComponent } from './component/planscreen/planscreen.component';
import { PlanSelectionComponent } from './component/plan-selection/plan-selection.component';
import { FeaturescreenComponent } from './component/featurescreen/featurescreen.component';
import { StaffDetailsComponent } from './component/staff-details/staff-details.component';
import { StaffuserComponent } from './component/staffuser/staffuser.component';
import { CreateplanComponent } from './component/createplan/createplan.component';
import { CustomerComponent } from './component/customer/customer.component';
import { CompanyComponent } from './component/company/company.component';
import { PermissionComponent } from './component/permission/permission.component';
import { VehicleManagementComponent } from './component/vehicle-management/vehicle-management.component';
import { VehicleComponent } from './component/vehicle/vehicle.component';
import { DriverComponent } from './component/driver/driver.component';
import { AssignmentComponent } from './component/assignment/assignment.component';
import { SyetemconfigurationComponent } from './component/syetemconfiguration/syetemconfiguration.component';
import { QuotaionComponent } from './component/quotaion/quotaion.component';
import { QuotationListComponent } from './component/quotation/quotation-list.component';
import { QuotationEditorComponent } from './component/quotation/quotation-editor.component';
import { QuotationViewComponent } from './component/quotation/quotation-view.component';
import { ChargeHeadsComponent } from './component/quotation/charge-heads.component';
import { TripComponent } from './component/trip/trip.component';
import { ShiftingWorkspaceComponent } from './component/shifting-workspace/shifting-workspace.component';
import { ShipmentListComponent } from './component/shipment/shipment-list/shipment-list.component';
import { PostShipmentComponent } from './component/shipment/post-shipment/post-shipment.component';
import { ActiveTripsComponent } from './component/load-matching/active-trips/active-trips.component';
import { MatchingLoadsComponent } from './component/load-matching/matching-loads/matching-loads.component';
import { MatchingTrucksComponent } from './component/load-matching/matching-trucks/matching-trucks.component';
import { TripManifestComponent } from './component/load-matching/manifest/trip-manifest.component';
import { FindLoadsComponent } from './component/load-matching/find-loads/find-loads.component';
import { DriverLocationComponent } from './component/driver-location/driver-location.component';

const routes: Routes = [
  { path: '', component: HomeComponent, pathMatch: 'full' },
  { path: 'login', component: LoginComponent, pathMatch: "full" },
  { path: 'dashboard', component: DashboardComponent, pathMatch: 'full', canActivate: [AuthGuard] },
  { path: 'signup', component: SignupComponent, pathMatch: 'full' },
  { path: 'services', component: ServicesComponent, pathMatch: 'full' },
  { path: 'about', component: AboutComponent, pathMatch: 'full' },
  { path: 'contactus', component: ContectUsComponent, pathMatch: 'full' },
  { path: 'home', component: HomeComponent, pathMatch: 'full' },
  { path: 'createrole', component: RoleComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'ROLE', action: 'CREATE' } },
  { path: 'updaterole', component: UpdateroleComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'ROLE', action: 'MODIFY' } },
  { path: 'roles', component: RolesDetailsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'ROLE', action: 'READ' } },
  { path: 'permission-list', component: PermissionComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'PERMISSION', action: 'READ' } },
  { path: 'feature', component: FeaturescreenComponent, pathMatch: 'full' },
  { path: 'staffdetails', component: StaffDetailsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'STAFF', action: 'READ' } },
  { path: 'staffuser', component: StaffuserComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'STAFF', action: 'CREATE' } },

  { path: 'department', component: DepartmentComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'DEPARTMENT', action: 'READ' } },
  { path: 'plan', component: PlanscreenComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'PLAN', action: 'READ' } },
  // Post-company-creation onboarding step — intentionally AuthGuard-only (no PermissionGuard),
  // so a brand-new company admin can always reach it, unlike the PLAN:READ-gated /plan route above.
  { path: 'select-plan', component: PlanSelectionComponent, pathMatch: 'full', canActivate: [AuthGuard] },
  { path: 'createPlan', redirectTo: 'createplan', pathMatch: 'full' },
  { path: 'createPLan', redirectTo: 'createplan', pathMatch: 'full' },
  { path: 'createplan', component: CreateplanComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'PLAN', action: 'CREATE' } },
  { path: 'customers', component: CustomerComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'CUSTOMER', action: 'READ' } },
  { path: 'staffuser/:staffId', component: StaffuserComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'STAFF', action: 'MODIFY' } },
  { path: 'company-list', component: CompanyComponent , pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'COMPANY', action: 'READ' } },
{ path: 'company-create', component: CompanyComponent,  pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'COMPANY', action: 'CREATE' } },
{ path: 'company-edit/:id', component: CompanyComponent,  pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'COMPANY', action: 'MODIFY' } },
{ path: 'vehicle', redirectTo: 'vehicle-management', pathMatch: 'full' },
{ path: 'vehicle-management', component: VehicleManagementComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'VEHICLE', action: 'READ' } },
{ path: 'vehicle-management/vehicles', component: VehicleComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'VEHICLE', action: 'READ' } },
{ path: 'vehicle-management/drivers', component: DriverComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'VEHICLE', action: 'READ' } },
{ path: 'vehicle-management/assignments', component: AssignmentComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'VEHICLE', action: 'READ' } },
{ path: 'system-configuration', component: SyetemconfigurationComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'SYSTEMCONFIG', action: 'READ' } },
{ path: 'quotations', component: QuotationListComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'QUOTATION', action: 'READ' } },
// Fixed paths are listed before :uuid. The quotation API checks CUSTOMER permissions, so the editor routes do too.
{ path: 'quotations/templates', component: QuotaionComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'QUOTATION', action: 'READ' } },
{ path: 'quotations/charge-heads', component: ChargeHeadsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'QUOTATION', action: 'READ' } },
{ path: 'quotations/new', component: QuotationEditorComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'CUSTOMER', action: 'CREATE' } },
{ path: 'quotations/:uuid', component: QuotationViewComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'QUOTATION', action: 'READ' } },
{ path: 'quotations/:uuid/edit', component: QuotationEditorComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'CUSTOMER', action: 'MODIFY' } },
{ path: 'vouchers', component: VoucherListComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'VOUCHER', action: 'READ' } },
{ path: 'fleet-documents', component: FleetDocumentsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'FLEET_DOC', action: 'READ' } },
{ path: 'damage-claims', component: DamageClaimsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'CLAIM', action: 'READ' } },
{ path: 'service-agreements', component: ServiceAgreementsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'CUSTOMER', action: 'READ' } },
{ path: 'trips', component: TripComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'TRIP', action: 'READ' } },
{ path: 'trips/:tripId/track', component: DriverLocationComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'TRIP', action: 'READ' } },
{ path: 'customer/:customerId/shifting/:shiftId', component: ShiftingWorkspaceComponent, canActivate: [AuthGuard, PermissionGuard], data: { module: 'SHIFTING', action: 'READ' } },
{ path: 'shipments', component: ShipmentListComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'SHIPMENT', action: 'READ' } },
{ path: 'shipments/new', component: PostShipmentComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'SHIPMENT', action: 'CREATE' } },
{ path: 'shipments/:id/edit', component: PostShipmentComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'SHIPMENT', action: 'UPDATE' } },
{ path: 'trips/active', component: ActiveTripsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'LOADMATCH', action: 'READ' } },
{ path: 'trips/:id/matching-loads', component: MatchingLoadsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'LOADMATCH', action: 'READ' } },
{ path: 'shipments/:id/matching-trucks', component: MatchingTrucksComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'LOADMATCH', action: 'READ' } },
{ path: 'trips/:id/manifest', component: TripManifestComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'MANIFEST', action: 'READ' } },
{ path: 'find-loads', component: FindLoadsComponent, pathMatch: 'full', canActivate: [AuthGuard, PermissionGuard], data: { module: 'LOADMATCH', action: 'READ' } },

];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      // This enables jumping to the #id in the URL
      anchorScrolling: 'enabled',
      // This ensures the page starts at the top when changing routes
      scrollPositionRestoration: 'enabled',
      // Optional: adds a smooth scroll effect
      scrollOffset: [0, 64]
    })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
