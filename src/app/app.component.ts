import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { environment } from './environment';

interface Booking {
  id: string;
  created_at: string;
  booking_id: string;
  package_name: string;
  visit_date: string;
  full_name: string;
  phone: string;
  email: string | null;
  guests: number;
  adults: number;
  children: number;
  school_category: string | null;
  payment_mode: 'offline' | 'online';
  payment_status: 'pending' | 'verified' | 'rejected';
  payment_screenshot_url: string | null;
  total_amount: number;
  status: 'pending' | 'confirmed' | 'cancelled';
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (!configured) {
      <main class="setup-screen"><section class="setup-card"><span class="setup-mark">A</span><p class="eyebrow">ADMIN SETUP</p><h1>Connect Supabase</h1><p>Add your project URL and anon key in <code>src/app/environment.ts</code>, then create the bookings table using the setup SQL.</p><a href="#setup">View setup details</a></section></main>
    } @else if (!sessionUser) {
      <main class="login-screen"><section class="login-card"><div class="login-brand"><span>A</span><div><strong>Bavadekar Admin</strong><small>BOOKING MANAGEMENT</small></div></div><h1>Welcome back</h1><p>Sign in to manage park bookings.</p><form (ngSubmit)="login()"><label>Email address<input type="email" name="email" [(ngModel)]="email" required placeholder="admin@bavadekar.com"></label><label>Password<input type="password" name="password" [(ngModel)]="password" required placeholder="Enter password"></label><p class="login-error">{{ loginError }}</p><button type="submit" [disabled]="loading">{{ loading ? 'Signing in...' : 'Sign in' }}</button></form></section></main>
    } @else {
      <main class="admin-shell">
        <aside class="sidebar"><div class="admin-brand"><span>A</span><div><strong>Bavadekar</strong><small>ADMIN PORTAL</small></div></div><nav><button class="active"><span>▦</span>Bookings</button></nav><button class="logout" type="button" (click)="logout()">Sign out</button></aside>
        <section class="workspace"><header><div><p>OVERVIEW</p><h1>Bookings</h1></div><div class="admin-profile"><span>{{ sessionUser.email?.charAt(0)?.toUpperCase?.() || 'A' }}</span><div><strong>Administrator</strong><small>{{ sessionUser.email }}</small></div></div></header>
          <div class="stats"><article><span>All bookings</span><strong>{{ bookings.length }}</strong></article><article><span>Pending</span><strong>{{ countStatus('pending') }}</strong></article><article><span>Confirmed</span><strong>{{ countStatus('confirmed') }}</strong></article><article><span>Cancelled</span><strong>{{ countStatus('cancelled') }}</strong></article><article><span>Today</span><strong>{{ countToday() }}</strong></article></div>
          <section class="table-card"><div class="table-toolbar"><div><h2>Booking records</h2><p>{{ filteredBookings.length }} entries</p></div><div class="filters"><input type="search" [(ngModel)]="searchText" (ngModelChange)="applyFilters()" placeholder="Search name, phone or ID"><select [(ngModel)]="statusFilter" (ngModelChange)="applyFilters()" aria-label="Filter by booking status"><option value="all">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select><label class="date-filter"><span>Visit date</span><input type="date" [(ngModel)]="visitDateFilter" (ngModelChange)="applyFilters()" aria-label="Filter by visit date"></label><button type="button" (click)="clearFilters()">Clear</button><button type="button" (click)="loadBookings()" [disabled]="loading">Refresh</button></div></div>
            @if (loading) { <div class="table-state">Loading bookings...</div> } @else if (!filteredBookings.length) { <div class="table-state"><strong>No bookings found</strong><span>Try another search or status filter.</span></div> } @else {
              <div class="table-wrap"><table><thead><tr><th>Booking</th><th>Guest</th><th>Package</th><th>Visit date</th><th>Guests</th><th>Payment</th><th>Amount</th><th>Status</th></tr></thead><tbody>@for (booking of filteredBookings; track booking.id) { <tr><td><strong>{{ booking.booking_id }}</strong><small>{{ formatDate(booking.created_at) }}</small></td><td><strong>{{ booking.full_name }}</strong><small>{{ booking.phone }}</small></td><td><strong>{{ booking.package_name }}</strong><small>{{ booking.school_category || 'Standard' }}</small></td><td><strong>{{ formatVisitDate(booking.visit_date) }}</strong></td><td>{{ booking.guests }}</td><td><span class="payment-mode" [class.online]="booking.payment_mode === 'online'">{{ booking.payment_mode }}</span>@if (booking.payment_screenshot_url) { <a [href]="booking.payment_screenshot_url" target="_blank">View proof</a> }</td><td><strong>₹{{ booking.total_amount }}</strong></td><td><select class="status-select" [value]="booking.status" (change)="updateStatus(booking, $any($event.target).value)"><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select></td></tr> }</tbody></table></div>
            }
          </section>
        </section>
      </main>
    }
  `,
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly supabase: SupabaseClient | null;
  configured = false;
  sessionUser: User | null = null;
  email = '';
  password = '';
  loginError = '';
  loading = false;
  searchText = '';
  statusFilter = 'all';
  visitDateFilter = '';
  bookings: Booking[] = [];
  filteredBookings: Booking[] = [];

  constructor() {
    this.configured = environment.supabaseUrl.startsWith('https://') && !environment.supabaseAnonKey.startsWith('YOUR_');
    this.supabase = this.configured ? createClient(environment.supabaseUrl, environment.supabaseAnonKey) : null;
    if (this.supabase) void this.restoreSession();
  }

  private async restoreSession(): Promise<void> {
    const { data } = await this.supabase!.auth.getSession();
    this.sessionUser = data.session?.user || null;
    if (this.sessionUser) await this.loadBookings();
  }

  async login(): Promise<void> {
    if (!this.supabase) return;
    this.loading = true;
    this.loginError = '';
    const { data, error } = await this.supabase.auth.signInWithPassword({ email: this.email, password: this.password });
    this.loading = false;
    if (error) { this.loginError = error.message; return; }
    this.sessionUser = data.user;
    await this.loadBookings();
  }

  async logout(): Promise<void> {
    await this.supabase?.auth.signOut();
    this.sessionUser = null;
  }

  async loadBookings(): Promise<void> {
    if (!this.supabase) return;
    this.loading = true;
    const { data, error } = await this.supabase.from('bookings').select('*').order('created_at', { ascending: false });
    this.loading = false;
    if (error) { console.error(error); return; }
    this.bookings = (data || []) as Booking[];
    this.applyFilters();
  }

  applyFilters(): void {
    const text = this.searchText.trim().toLowerCase();
    this.filteredBookings = this.bookings.filter((booking) => {
      const matchesStatus = this.statusFilter === 'all' || booking.status === this.statusFilter;
      const matchesDate = !this.visitDateFilter || booking.visit_date === this.visitDateFilter;
      const matchesText = !text || [booking.booking_id, booking.full_name, booking.phone, booking.package_name].some((value) => value?.toLowerCase().includes(text));
      return matchesStatus && matchesDate && matchesText;
    });
  }

  clearFilters(): void {
    this.searchText = '';
    this.statusFilter = 'all';
    this.visitDateFilter = '';
    this.applyFilters();
  }

  async updateStatus(booking: Booking, status: 'pending' | 'confirmed' | 'cancelled'): Promise<void> {
    if (!this.supabase) return;
    const previous = booking.status;
    booking.status = status;
    const { error } = await this.supabase.from('bookings').update({ status }).eq('id', booking.id);
    if (error) booking.status = previous;
  }

  countStatus(status: Booking['status']): number { return this.bookings.filter((booking) => booking.status === status).length; }
  countToday(): number { const today = new Date().toISOString().slice(0, 10); return this.bookings.filter((booking) => booking.visit_date === today).length; }
  formatDate(value: string): string { return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  formatVisitDate(value: string): string { return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
}
