'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import Cookies from 'js-cookie'

const allNavGroups = [
  {
    label: 'Utama',
    roles: ['ADMIN', 'CASHIER'],
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: <IconGrid />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/analisis', label: 'Analisis', icon: <IconAnalisis />, roles: ['ADMIN'] },
      { href: '/ai', label: 'AI Assistant', icon: <IconAI />, roles: ['ADMIN'] },
    ]
  },
  {
    label: 'Operasional',
    roles: ['ADMIN', 'CASHIER'],
    items: [
      { href: '/kasir', label: 'Kasir', icon: <IconCashier />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/kasir/laporan', label: 'Laporan Harian', icon: <IconReport />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/members', label: 'Daftar Member', icon: <IconMember />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/absensi', label: 'Absensi', icon: <IconAbsensi />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/pengeluaran', label: 'Pengeluaran Toko', icon: <IconReceipt />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/belanja', label: 'Belanja Operasional', icon: <IconShoppingBag />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/saldo', label: 'Saldo Operasional', icon: <IconWallet />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/print-resi', label: 'Print Resi', icon: <IconPrinter />, roles: ['ADMIN', 'CASHIER'] },
    ]
  },
  {
    label: 'Produk, Bahan, & Inventaris',
    roles: ['ADMIN', 'CASHIER'],
    items: [
      { href: '/products', label: 'Produk', icon: <IconBox />, roles: ['ADMIN'] },
      { href: '/ingredients', label: 'Bahan Baku', icon: <IconFlask />, roles: ['ADMIN'] },
      { href: '/inventaris', label: 'Inventaris', icon: <IconInventory />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/pantau-bahan', label: 'Pantau Bahan Baku', icon: <IconPantau />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/stock-opname', label: 'Stock Opname', icon: <IconOpname />, roles: ['ADMIN', 'CASHIER'] },
      { href: '/waste', label: 'Catatan Waste', icon: <IconWaste />, roles: ['ADMIN', 'CASHIER'] },
    ]
  },
  {
    label: 'Laporan',
    roles: ['ADMIN'],
    items: [
      { href: '/transaction-history', label: 'History Transaksi', icon: <IconHistory />, roles: ['ADMIN'] },
      { href: '/transactions/manual', label: 'Input Transaksi Manual', icon: <IconCalendar />, roles: ['ADMIN'] },
      { href: '/rekap-produk', label: 'Produk Terjual', icon: <IconBarChart />, roles: ['ADMIN'] },
      { href: '/rekap-bahan', label: 'Rekap Bahan', icon: <IconChart />, roles: ['ADMIN'] },
      { href: '/rekap-absensi', label: 'Rekap Absensi', icon: <IconClipboard />, roles: ['ADMIN'] },
      { href: '/rekap-pengeluaran', label: 'Rekap Pengeluaran', icon: <IconMoney />, roles: ['ADMIN'] },
      { href: '/hutang', label: 'Hutang & Piutang', icon: <IconHutang />, roles: ['ADMIN'] },
      { href: '/waste/rekap', label: 'Rekap Waste', icon: <IconWaste />, roles: ['ADMIN', 'CASHIER'] },
    ]
  },
  {
    label: 'Pengaturan',
    roles: ['ADMIN'],
    items: [
      { href: '/absensi-settings', label: 'Pengaturan Absensi', icon: <IconSettings />, roles: ['ADMIN'] },
      { href: '/expense-settings', label: 'Item Pengeluaran', icon: <IconTag />, roles: ['ADMIN'] },
      { href: '/voucher-settings', label: 'Voucher & Promo', icon: <IconVoucher />, roles: ['ADMIN'] },
      { href: '/member-settings', label: 'Pengaturan Member', icon: <IconMember />, roles: ['ADMIN'] },
      { href: '/receipt-settings', label: 'Pengaturan Struk', icon: <IconPrinter />, roles: ['ADMIN'] },
      { href: '/wa-message-settings', label: 'Pesan WhatsApp', icon: <IconChat />, roles: ['ADMIN'] },
      { href: '/users', label: 'Pengguna', icon: <IconUsers />, roles: ['ADMIN'] },
    ]
  },
]

// Item yang ditampilkan di bottom nav (mobile) — max 4 + tombol More
const BOTTOM_NAV_HREFS_ADMIN    = ['/dashboard', '/kasir', '/kasir/laporan', '/stock-opname']
const BOTTOM_NAV_HREFS_CASHIER  = ['/kasir', '/kasir/laporan', '/absensi', '/pengeluaran']

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState({})
  const [dark, setDark] = useState(false)
  const user = (() => { try { return JSON.parse(Cookies.get('user') || '{}') } catch { return {} } })()
  const role = user.role || 'CASHIER'
  const allowedPaths = user.allowedPaths || null
  const navGroups = allNavGroups
    .map(g => ({
      ...g,
      items: g.items.filter(i => {
        if (allowedPaths) return allowedPaths.some(p => i.href === p || i.href.startsWith(p + '/'))
        return i.roles.includes(role)
      })
    }))
    .filter(g => g.items.length > 0)

  // Item untuk bottom nav
  const pinnedHrefs = role === 'ADMIN' ? BOTTOM_NAV_HREFS_ADMIN : BOTTOM_NAV_HREFS_CASHIER
  const allItems = navGroups.flatMap(g => g.items)
  const bottomNavItems = pinnedHrefs
    .map(href => allItems.find(i => i.href === href))
    .filter(Boolean)

  useEffect(() => {
    const saved = localStorage.getItem('sidebar_collapsed')
    if (saved !== null) setCollapsed(saved === 'true')
    const initial = {}
    allNavGroups.forEach(g => {
      if (g.items.some(i => pathname === i.href || pathname.startsWith(i.href + '/')))
        initial[g.label] = true
    })
    setOpenGroups(initial)
    setDark(document.documentElement.classList.contains('dark'))
  }, [pathname])

  // Tutup drawer saat navigasi
  useEffect(() => { setMobileOpen(false) }, [pathname])

  function toggleDark() {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }

  function toggleCollapse() {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem('sidebar_collapsed', String(next))
  }

  function toggleGroup(label) {
    setOpenGroups(prev => ({ ...prev, [label]: !prev[label] }))
  }

  function logout() {
    Cookies.remove('token')
    Cookies.remove('user')
    router.push('/login')
  }

  return (
    <>
      {/* ── DESKTOP: sidebar kiri ── */}
      <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
        {/* Logo + toggle */}
        <div style={{ padding: '16px 14px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden', minWidth: 0 }}>
            <div style={{ width: '34px', height: '34px', flexShrink: 0, borderRadius: '10px', overflow: 'hidden', boxShadow: 'var(--shadow-accent)' }}>
              <img src="/logo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            {!collapsed && (
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)', whiteSpace: 'nowrap' }}>Hambl</div>
                <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '1px' }}>Admin Panel</div>
              </div>
            )}
          </div>
          <button
            onClick={toggleCollapse}
            style={{ flexShrink: 0, background: 'transparent', border: '1px solid var(--border)', borderRadius: '7px', width: '28px', height: '28px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', transition: 'all 0.15s', marginLeft: collapsed ? 'auto' : '0' }}
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <IconChevronRight /> : <IconChevronLeft />}
          </button>
        </div>

        <div className="sidebar-divider" />

        {/* Nav */}
        <nav className="sidebar-nav">
          {navGroups.map((group, gi) => {
            const isOpen = !!openGroups[group.label]
            const hasActive = group.items.some(i => pathname === i.href || (i.href !== '/kasir' && pathname.startsWith(i.href + '/')))
            return (
              <div key={group.label} style={{ marginBottom: gi < navGroups.length - 1 ? '2px' : '0' }}>
                {collapsed ? (
                  <>
                    {gi > 0 && <div style={{ height: '1px', background: 'var(--sidebar-border)', margin: '6px 8px' }} />}
                    {group.items.map((item) => {
                      const active = pathname === item.href || (item.href !== '/kasir' && pathname.startsWith(item.href + '/'))
                      return (
                        <div key={item.href} className="sidebar-tooltip-wrap">
                          <Link href={item.href} className={`sidebar-item${active ? ' active' : ''}`}>
                            <span className="item-icon">{item.icon}</span>
                          </Link>
                          <span className="tooltip">{item.label}</span>
                        </div>
                      )
                    })}
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => toggleGroup(group.label)}
                      style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', marginTop: gi > 0 ? '4px' : '0', background: 'none', border: 'none', cursor: 'pointer', borderRadius: '7px', color: hasActive ? 'var(--sidebar-active-color)' : 'var(--muted)', fontFamily: 'inherit' }}
                    >
                      <span style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.5px', textTransform: 'uppercase' }}>{group.label}</span>
                      <span style={{ transition: 'transform 0.2s', transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', display: 'flex' }}>
                        <IconChevronDown />
                      </span>
                    </button>
                    {isOpen && group.items.map((item) => {
                      const active = pathname === item.href || (item.href !== '/kasir' && pathname.startsWith(item.href + '/'))
                      return (
                        <Link key={item.href} href={item.href} className={`sidebar-item${active ? ' active' : ''}`}>
                          <span className="item-icon">{item.icon}</span>
                          <span className="item-label">{item.label}</span>
                          {active && <span className="item-dot" />}
                        </Link>
                      )
                    })}
                  </>
                )}
              </div>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-tooltip-wrap" style={{ marginBottom: '6px' }}>
            <button onClick={toggleDark} className="sidebar-logout" style={{ justifyContent: collapsed ? 'center' : 'flex-start' }}>
              {dark ? <IconSun /> : <IconMoon />}
              <span className="logout-label">{dark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            {collapsed && <span className="tooltip">{dark ? 'Light Mode' : 'Dark Mode'}</span>}
          </div>
          <div className="sidebar-tooltip-wrap">
            <button className="sidebar-logout" onClick={logout}>
              <IconLogout />
              <span className="logout-label">Keluar</span>
            </button>
            {collapsed && <span className="tooltip">Keluar</span>}
          </div>
        </div>
      </aside>

      {/* ── MOBILE: bottom nav bar ── */}
      <nav className="mobile-bottom-nav">
        {bottomNavItems.map(item => {
          const active = pathname === item.href || (item.href !== '/kasir' && pathname.startsWith(item.href + '/'))
          return (
            <Link key={item.href} href={item.href} className={`mobile-nav-item${active ? ' active' : ''}`}>
              <span className="mobile-nav-icon">{item.icon}</span>
              <span className="mobile-nav-label">{item.label}</span>
            </Link>
          )
        })}
        {/* Tombol More — buka drawer */}
        <button className={`mobile-nav-item${mobileOpen ? ' active' : ''}`} onClick={() => setMobileOpen(v => !v)}>
          <span className="mobile-nav-icon"><IconMenu /></span>
          <span className="mobile-nav-label">Menu</span>
        </button>
      </nav>

      {/* ── MOBILE: overlay + drawer dari kiri ── */}
      {mobileOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 98, backdropFilter: 'blur(2px)' }}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className={`mobile-drawer${mobileOpen ? ' open' : ''}`}>
        {/* Header drawer */}
        <div style={{ padding: '20px 18px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--sidebar-border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '9px', overflow: 'hidden' }}>
              <img src="/logo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>Hambl</div>
              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>{user.name || 'Admin Panel'}</div>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)}
            style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: '9px', width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--muted)', flexShrink: 0 }}>
            <IconX />
          </button>
        </div>

        {/* Nav scroll */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px' }}>
          {navGroups.map((group, gi) => (
            <div key={group.label} style={{ marginBottom: '4px' }}>
              {gi > 0 && <div style={{ height: '1px', background: 'var(--sidebar-border)', margin: '8px 4px' }} />}
              <div style={{ fontSize: '10px', fontWeight: '700', color: 'var(--muted)', letterSpacing: '0.6px', textTransform: 'uppercase', padding: '4px 8px 6px' }}>
                {group.label}
              </div>
              {group.items.map(item => {
                const active = pathname === item.href || (item.href !== '/kasir' && pathname.startsWith(item.href + '/'))
                return (
                  <Link key={item.href} href={item.href}
                    className={`sidebar-item${active ? ' active' : ''}`}
                    style={{ marginBottom: '2px' }}
                    onClick={() => setMobileOpen(false)}>
                    <span className="item-icon">{item.icon}</span>
                    <span className="item-label">{item.label}</span>
                    {active && <span className="item-dot" />}
                  </Link>
                )
              })}
            </div>
          ))}
        </div>

        {/* Footer drawer */}
        <div style={{ padding: '10px', borderTop: '1px solid var(--sidebar-border)', display: 'flex', gap: '8px', flexShrink: 0 }}>
          <button onClick={toggleDark}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '10px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text2)', fontSize: '13px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit' }}>
            {dark ? <IconSun /> : <IconMoon />}
            {dark ? 'Light' : 'Dark'}
          </button>
          <button onClick={logout}
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '10px', borderRadius: '10px', border: '1px solid var(--red-border)', background: 'var(--red-light)', color: 'var(--red)', fontSize: '13px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit' }}>
            <IconLogout />
            Keluar
          </button>
        </div>
      </div>
    </>
  )
}

function IconAnalisis() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><circle cx="18" cy="7" r="3"/><circle cx="6" cy="11" r="3"/></svg> }
function IconMoon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> }
function IconX() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> }
function IconSun() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg> }
function IconCalendar() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> }
function IconGrid() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg> }
function IconAI() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg> }
function IconCashier() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg> }
function IconBox() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg> }
function IconFlask() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6m-5 0v6l-4 9a1 1 0 0 0 .9 1.45h10.2A1 1 0 0 0 18 18l-4-9V3"/></svg> }
function IconChart() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg> }
function IconBarChart() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="12" width="4" height="10"/><rect x="9" y="7" width="4" height="15"/><rect x="16" y="3" width="4" height="19"/></svg> }
function IconReceipt() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/></svg> }
function IconReport() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> }
function IconUsers() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> }
function IconMember() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> }
function IconLogout() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg> }
function IconChevronLeft() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg> }
function IconChevronRight() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg> }
function IconChevronDown() { return <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg> }
function IconMenu() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg> }
function IconAbsensi() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg> }
function IconClipboard() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg> }
function IconChat() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> }
function IconSettings() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg> }
function IconMoney() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg> }
function IconTag() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg> }
function IconVoucher() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v14"/></svg> }
function IconInventory() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14M5 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM19 8a2 2 0 1 1 4 0 2 2 0 0 1-4 0zM3 8v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8M10 12h4"/></svg> }
function IconPrinter() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg> }
function IconHistory() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v5h5"/><path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"/><line x1="12" y1="7" x2="12" y2="12"/><line x1="12" y1="12" x2="15" y2="15"/></svg> }
function IconOpname() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg> }
function IconWaste() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg> }
function IconPantau() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> }
function IconWallet() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 15h0"/><path d="M2 10h20"/><circle cx="16" cy="14" r="1"/></svg> }
function IconHutang() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> }
function IconShoppingBag() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg> }
