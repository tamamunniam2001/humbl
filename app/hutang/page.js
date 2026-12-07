'use client'
import { useState, useEffect } from 'react'
import Sidebar from '@/components/Sidebar'
import api from '@/lib/api'

const fmt = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID')
const fmtDate = d => { if (!d) return '-'; const dt = new Date(d); return `${String(dt.getDate()).padStart(2,'0')}/${String(dt.getMonth()+1).padStart(2,'0')}/${dt.getFullYear()}` }
const today = () => new Date().toISOString().slice(0,10)

const EMPTY_FORM = { jenis: 'HUTANG', nama: '', keterangan: '', jumlah: '', tanggal: today(), jatuhTempo: '' }

export default function HutangPage() {
  const [data, setData] = useState({ hutangs: [], summary: {} })
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('BELUM_LUNAS')
  const [filterJenis, setFilterJenis] = useState('')
  const [modal, setModal] = useState(null) // 'tambah' | 'edit' | 'bayar' | 'detail'
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [bayarForm, setBayarForm] = useState({ jumlah: '', tanggal: today(), catatan: '' })
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterStatus) params.append('status', filterStatus)
      if (filterJenis) params.append('jenis', filterJenis)
      const res = await api.get(`/admin/hutang?${params}`)
      setData(res.data)
    } catch { } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filterStatus, filterJenis])

  function openTambah() { setForm(EMPTY_FORM); setModal('tambah') }
  function openEdit(h) { setSelected(h); setForm({ jenis: h.jenis, nama: h.nama, keterangan: h.keterangan || '', jumlah: String(h.jumlah), tanggal: h.tanggal.slice(0,10), jatuhTempo: h.jatuhTempo ? h.jatuhTempo.slice(0,10) : '' }); setModal('edit') }
  function openBayar(h) { setSelected(h); setBayarForm({ jumlah: String(h.sisaHutang), tanggal: today(), catatan: '' }); setModal('bayar') }
  function openDetail(h) { setSelected(h); setModal('detail') }

  async function handleSave() {
    if (!form.nama.trim() || !form.jumlah || !form.tanggal) return alert('Nama, jumlah, dan tanggal wajib diisi')
    setSaving(true)
    try {
      if (modal === 'tambah') await api.post('/admin/hutang', form)
      else await api.patch(`/admin/hutang/${selected.id}`, form)
      setModal(null); load()
    } catch (e) { alert(e.response?.data?.message || 'Gagal menyimpan') }
    finally { setSaving(false) }
  }

  async function handleBayar() {
    if (!bayarForm.jumlah || !bayarForm.tanggal) return alert('Jumlah dan tanggal wajib diisi')
    setSaving(true)
    try {
      await api.patch(`/admin/hutang/${selected.id}`, { action: 'bayar', ...bayarForm })
      setModal(null); load()
    } catch (e) { alert(e.response?.data?.message || 'Gagal menyimpan') }
    finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Hapus hutang ini beserta semua riwayat pembayarannya?')) return
    try { await api.delete(`/admin/hutang/${id}`); load() }
    catch (e) { alert(e.response?.data?.message || 'Gagal menghapus') }
  }

  async function handleDeletePayment(hutangId, paymentId) {
    if (!confirm('Hapus pembayaran ini?')) return
    try {
      const res = await api.delete(`/admin/hutang/${hutangId}?paymentId=${paymentId}`)
      setSelected(res.data); load()
    } catch (e) { alert(e.response?.data?.message || 'Gagal menghapus') }
  }

  const { hutangs, summary } = data
  const isOverdue = (h) => h.jatuhTempo && h.status === 'BELUM_LUNAS' && new Date(h.jatuhTempo) < new Date()

  return (
    <div className="page">
      <Sidebar />
      <main className="main">
        <div className="topbar">
          <div>
            <div className="topbar-title">Hutang & Piutang</div>
            <div className="topbar-sub">{summary.countBelumLunas || 0} item belum lunas</div>
          </div>
          <button className="btn btn-primary" onClick={openTambah} style={{ gap:'6px' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Tambah
          </button>
        </div>

        <div className="content">
          {/* Summary Cards */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:'14px', marginBottom:'20px' }}>
            {[
              { label:'Total Hutang', value: fmt(summary.totalHutang), sub: `Sisa ${fmt(summary.sisaHutang)}`, color:'#EF4444', bg:'#FEF2F2' },
              { label:'Total Piutang', value: fmt(summary.totalPiutang), sub: `Sisa ${fmt(summary.sisaPiutang)}`, color:'#10B981', bg:'#ECFDF5' },
              { label:'Hutang Belum Lunas', value: fmt(summary.sisaHutang), sub:'Mempengaruhi kas', color:'#F97316', bg:'#FFF7ED' },
              { label:'Piutang Belum Lunas', value: fmt(summary.sisaPiutang), sub:'Uang yang akan masuk', color:'#6366F1', bg:'#EFF4FF' },
            ].map((c,i) => (
              <div key={i} style={{ background:'#fff', borderRadius:'16px', padding:'18px 20px', border:'1px solid #E2E8F8', boxShadow:'0 2px 12px rgba(15,23,41,0.05)' }}>
                <div style={{ fontSize:'11px', fontWeight:'600', color:'#8896B3', textTransform:'uppercase', marginBottom:'6px' }}>{c.label}</div>
                <div style={{ fontSize:'20px', fontWeight:'800', color:c.color }}>{c.value}</div>
                <div style={{ fontSize:'11px', color:'#8896B3', marginTop:'4px' }}>{c.sub}</div>
              </div>
            ))}
          </div>

          {/* Filter */}
          <div className="card" style={{ padding:'14px 20px', marginBottom:'16px', display:'flex', gap:'8px', alignItems:'center', flexWrap:'wrap' }}>
            <span style={{ fontSize:'12px', color:'#8896B3', fontWeight:'600' }}>Status:</span>
            {[['', 'Semua'], ['BELUM_LUNAS', 'Belum Lunas'], ['LUNAS', 'Lunas']].map(([v, l]) => (
              <button key={v} onClick={() => setFilterStatus(v)}
                style={{ padding:'5px 14px', borderRadius:'8px', border:`1.5px solid ${filterStatus===v ? '#6366F1' : '#E2E8F8'}`, background: filterStatus===v ? '#6366F1' : '#F8FAFF', color: filterStatus===v ? '#fff' : '#8896B3', fontSize:'12px', fontWeight:'600', cursor:'pointer', fontFamily:'inherit' }}>
                {l}
              </button>
            ))}
            <span style={{ fontSize:'12px', color:'#8896B3', fontWeight:'600', marginLeft:'8px' }}>Jenis:</span>
            {[['', 'Semua'], ['HUTANG', 'Hutang'], ['PIUTANG', 'Piutang']].map(([v, l]) => (
              <button key={v} onClick={() => setFilterJenis(v)}
                style={{ padding:'5px 14px', borderRadius:'8px', border:`1.5px solid ${filterJenis===v ? '#6366F1' : '#E2E8F8'}`, background: filterJenis===v ? '#6366F1' : '#F8FAFF', color: filterJenis===v ? '#fff' : '#8896B3', fontSize:'12px', fontWeight:'600', cursor:'pointer', fontFamily:'inherit' }}>
                {l}
              </button>
            ))}
          </div>

          {/* Tabel */}
          <div className="card" style={{ overflow:'hidden' }}>
            <div style={{ overflowX:'auto' }}>
              <table className="table" style={{ minWidth:'800px' }}>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Jenis</th>
                    <th>Nama / Pihak</th>
                    <th>Keterangan</th>
                    <th style={{ textAlign:'right' }}>Jumlah</th>
                    <th style={{ textAlign:'right' }}>Sisa</th>
                    <th>Jatuh Tempo</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={9} style={{ padding:'40px', textAlign:'center', color:'var(--muted)' }}>Memuat...</td></tr>
                  ) : hutangs.length === 0 ? (
                    <tr><td colSpan={9} style={{ padding:'48px', textAlign:'center', color:'var(--muted)' }}>
                      <div style={{ fontSize:'32px', marginBottom:'8px' }}>📋</div>
                      <div>Belum ada data hutang/piutang</div>
                    </td></tr>
                  ) : hutangs.map((h, i) => {
                    const overdue = isOverdue(h)
                    const pct = h.jumlah > 0 ? ((h.jumlah - h.sisaHutang) / h.jumlah * 100) : 100
                    return (
                      <tr key={h.id} style={{ background: overdue ? '#FFF5F5' : undefined }}>
                        <td style={{ fontSize:'12px', color:'var(--text2)', whiteSpace:'nowrap' }}>{fmtDate(h.tanggal)}</td>
                        <td>
                          <span style={{ padding:'2px 10px', borderRadius:'20px', fontSize:'11px', fontWeight:'700', background: h.jenis==='HUTANG' ? '#FEF2F2' : '#ECFDF5', color: h.jenis==='HUTANG' ? '#EF4444' : '#10B981' }}>
                            {h.jenis}
                          </span>
                        </td>
                        <td style={{ fontWeight:'600', color:'var(--text)' }}>{h.nama}</td>
                        <td style={{ fontSize:'12px', color:'var(--muted)', maxWidth:'180px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{h.keterangan || '-'}</td>
                        <td style={{ textAlign:'right', fontWeight:'700', color:'var(--text)' }}>{fmt(h.jumlah)}</td>
                        <td style={{ textAlign:'right' }}>
                          <div style={{ fontWeight:'700', color: h.sisaHutang > 0 ? '#EF4444' : '#10B981' }}>{fmt(h.sisaHutang)}</div>
                          <div style={{ height:'4px', background:'#F1F5F9', borderRadius:'2px', marginTop:'4px', minWidth:'60px' }}>
                            <div style={{ height:'100%', width:`${pct}%`, background:'#10B981', borderRadius:'2px' }} />
                          </div>
                        </td>
                        <td style={{ fontSize:'12px', whiteSpace:'nowrap' }}>
                          {h.jatuhTempo ? (
                            <span style={{ color: overdue ? '#EF4444' : 'var(--text2)', fontWeight: overdue ? '700' : '400' }}>
                              {overdue && '⚠ '}{fmtDate(h.jatuhTempo)}
                            </span>
                          ) : '-'}
                        </td>
                        <td>
                          <span style={{ padding:'2px 10px', borderRadius:'20px', fontSize:'11px', fontWeight:'700', background: h.status==='LUNAS' ? '#ECFDF5' : '#FFF7ED', color: h.status==='LUNAS' ? '#10B981' : '#F97316' }}>
                            {h.status === 'LUNAS' ? 'Lunas' : 'Belum Lunas'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display:'flex', gap:'4px' }}>
                            <button className="btn" style={{ padding:'5px 9px', fontSize:'11px', background:'#EFF4FF', color:'#6366F1', border:'1px solid #C7D4F0' }} onClick={() => openDetail(h)}>Detail</button>
                            {h.status === 'BELUM_LUNAS' && (
                              <button className="btn" style={{ padding:'5px 9px', fontSize:'11px', background:'#ECFDF5', color:'#10B981', border:'1px solid #A7F3D0' }} onClick={() => openBayar(h)}>Bayar</button>
                            )}
                            <button className="btn" style={{ padding:'5px 9px', fontSize:'11px', background:'var(--surface2)', color:'var(--text2)', border:'1px solid var(--border)' }} onClick={() => openEdit(h)}>Edit</button>
                            <button className="btn btn-danger" style={{ padding:'5px 9px', fontSize:'11px' }} onClick={() => handleDelete(h.id)}>Hapus</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Modal Tambah/Edit */}
      {(modal === 'tambah' || modal === 'edit') && (
        <div style={{ position:'fixed', inset:0, background:'rgba(15,23,42,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:400, backdropFilter:'blur(4px)' }}
          onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
          <div className="card fade-in" style={{ width:'480px', maxWidth:'96vw', overflow:'hidden' }}>
            <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', background:'linear-gradient(135deg,#D8E4F4,#E8EEF8)' }}>
              <div style={{ fontSize:'14px', fontWeight:'800', color:'var(--text)' }}>{modal === 'tambah' ? 'Tambah Hutang/Piutang' : 'Edit Hutang/Piutang'}</div>
              <button onClick={() => setModal(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'20px', color:'#94A3B8' }}>×</button>
            </div>
            <div style={{ padding:'20px', display:'flex', flexDirection:'column', gap:'14px' }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
                <div>
                  <label className="label">Jenis</label>
                  <select className="input" value={form.jenis} onChange={e => setForm(f => ({ ...f, jenis: e.target.value }))}>
                    <option value="HUTANG">Hutang (kita berhutang)</option>
                    <option value="PIUTANG">Piutang (orang berhutang ke kita)</option>
                  </select>
                </div>
                <div>
                  <label className="label">Tanggal</label>
                  <input type="date" className="input" value={form.tanggal} onChange={e => setForm(f => ({ ...f, tanggal: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Nama / Pihak</label>
                <input className="input" placeholder="Nama supplier / orang..." value={form.nama} onChange={e => setForm(f => ({ ...f, nama: e.target.value }))} autoFocus />
              </div>
              <div>
                <label className="label">Keterangan</label>
                <input className="input" placeholder="Keterangan hutang..." value={form.keterangan} onChange={e => setForm(f => ({ ...f, keterangan: e.target.value }))} />
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
                <div>
                  <label className="label">Jumlah (Rp)</label>
                  <input type="number" className="input" placeholder="0" value={form.jumlah} onChange={e => setForm(f => ({ ...f, jumlah: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Jatuh Tempo <span style={{ color:'var(--muted)', fontWeight:'400' }}>(opsional)</span></label>
                  <input type="date" className="input" value={form.jatuhTempo} onChange={e => setForm(f => ({ ...f, jatuhTempo: e.target.value }))} />
                </div>
              </div>
              <div style={{ display:'flex', gap:'8px', paddingTop:'4px' }}>
                <button className="btn btn-ghost" style={{ flex:1, justifyContent:'center' }} onClick={() => setModal(null)}>Batal</button>
                <button className="btn btn-primary" style={{ flex:2, justifyContent:'center' }} onClick={handleSave} disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Bayar */}
      {modal === 'bayar' && selected && (
        <div style={{ position:'fixed', inset:0, background:'rgba(15,23,42,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:400, backdropFilter:'blur(4px)' }}
          onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
          <div className="card fade-in" style={{ width:'420px', maxWidth:'96vw', overflow:'hidden' }}>
            <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', background:'linear-gradient(135deg,#ECFDF5,#F0FDF4)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <div style={{ fontSize:'14px', fontWeight:'800', color:'#065F46' }}>Catat Pembayaran</div>
                <div style={{ fontSize:'12px', color:'#047857', marginTop:'2px' }}>{selected.nama} · Sisa {fmt(selected.sisaHutang)}</div>
              </div>
              <button onClick={() => setModal(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'20px', color:'#047857' }}>×</button>
            </div>
            <div style={{ padding:'20px', display:'flex', flexDirection:'column', gap:'14px' }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
                <div>
                  <label className="label">Jumlah Bayar (Rp)</label>
                  <input type="number" className="input" value={bayarForm.jumlah} onChange={e => setBayarForm(f => ({ ...f, jumlah: e.target.value }))} autoFocus />
                </div>
                <div>
                  <label className="label">Tanggal Bayar</label>
                  <input type="date" className="input" value={bayarForm.tanggal} onChange={e => setBayarForm(f => ({ ...f, tanggal: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Catatan <span style={{ color:'var(--muted)', fontWeight:'400' }}>(opsional)</span></label>
                <input className="input" placeholder="Catatan pembayaran..." value={bayarForm.catatan} onChange={e => setBayarForm(f => ({ ...f, catatan: e.target.value }))} />
              </div>
              <div style={{ padding:'10px 14px', background:'#ECFDF5', borderRadius:'9px', border:'1px solid #A7F3D0', fontSize:'12px', color:'#065F46' }}>
                Sisa setelah bayar: <strong>{fmt(Math.max(0, selected.sisaHutang - (Number(bayarForm.jumlah) || 0)))}</strong>
              </div>
              <div style={{ display:'flex', gap:'8px' }}>
                <button className="btn btn-ghost" style={{ flex:1, justifyContent:'center' }} onClick={() => setModal(null)}>Batal</button>
                <button className="btn" style={{ flex:2, justifyContent:'center', background:'#10B981', color:'#fff', border:'none', fontWeight:'700' }} onClick={handleBayar} disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Konfirmasi Pembayaran'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail */}
      {modal === 'detail' && selected && (
        <div style={{ position:'fixed', inset:0, background:'rgba(15,23,42,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:400, backdropFilter:'blur(4px)' }}
          onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
          <div className="card fade-in" style={{ width:'500px', maxWidth:'96vw', maxHeight:'90vh', display:'flex', flexDirection:'column', overflow:'hidden' }}>
            <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', background:'linear-gradient(135deg,#D8E4F4,#E8EEF8)', flexShrink:0 }}>
              <div>
                <div style={{ fontSize:'14px', fontWeight:'800', color:'var(--text)' }}>{selected.nama}</div>
                <div style={{ fontSize:'12px', color:'var(--muted)', marginTop:'2px' }}>{selected.jenis} · {fmtDate(selected.tanggal)}</div>
              </div>
              <button onClick={() => setModal(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'20px', color:'#94A3B8' }}>×</button>
            </div>
            <div style={{ flex:1, overflowY:'auto', padding:'20px', display:'flex', flexDirection:'column', gap:'14px' }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
                {[
                  { label:'Total Hutang', value: fmt(selected.jumlah), color:'#EF4444' },
                  { label:'Sudah Dibayar', value: fmt(selected.jumlah - selected.sisaHutang), color:'#10B981' },
                  { label:'Sisa', value: fmt(selected.sisaHutang), color: selected.sisaHutang > 0 ? '#F97316' : '#10B981' },
                ].map((c,i) => (
                  <div key={i} style={{ background:'var(--surface2)', borderRadius:'10px', padding:'12px 14px', border:'1px solid var(--border)' }}>
                    <div style={{ fontSize:'10px', color:'var(--muted)', fontWeight:'600', marginBottom:'4px' }}>{c.label}</div>
                    <div style={{ fontSize:'15px', fontWeight:'800', color:c.color }}>{c.value}</div>
                  </div>
                ))}
              </div>
              {selected.keterangan && (
                <div style={{ padding:'10px 14px', background:'var(--surface2)', borderRadius:'9px', border:'1px solid var(--border)', fontSize:'13px', color:'var(--text2)' }}>
                  {selected.keterangan}
                </div>
              )}
              <div>
                <div style={{ fontSize:'13px', fontWeight:'700', color:'var(--text)', marginBottom:'10px' }}>Riwayat Pembayaran ({selected.payments?.length || 0})</div>
                {selected.payments?.length === 0 ? (
                  <div style={{ textAlign:'center', padding:'20px', color:'var(--muted)', fontSize:'13px' }}>Belum ada pembayaran</div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
                    {selected.payments.map((p, i) => (
                      <div key={p.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', background: i%2===0 ? '#fff' : 'var(--surface2)', borderRadius:'8px', border:'1px solid var(--border)' }}>
                        <div>
                          <div style={{ fontSize:'13px', fontWeight:'600', color:'var(--text)' }}>{fmt(p.jumlah)}</div>
                          {p.catatan && <div style={{ fontSize:'11px', color:'var(--muted)' }}>{p.catatan}</div>}
                        </div>
                        <div style={{ display:'flex', alignItems:'center', gap:'8px' }}>
                          <span style={{ fontSize:'12px', color:'var(--muted)' }}>{fmtDate(p.tanggal)}</span>
                          <button className="btn btn-danger" style={{ padding:'3px 8px', fontSize:'11px' }} onClick={() => handleDeletePayment(selected.id, p.id)}>Hapus</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div style={{ padding:'14px 20px', borderTop:'1px solid var(--border)', background:'var(--surface2)', display:'flex', gap:'8px', flexShrink:0 }}>
              {selected.status === 'BELUM_LUNAS' && (
                <button className="btn" style={{ flex:1, justifyContent:'center', background:'#10B981', color:'#fff', border:'none', fontWeight:'700' }}
                  onClick={() => { setModal(null); setTimeout(() => openBayar(selected), 50) }}>
                  + Catat Pembayaran
                </button>
              )}
              <button className="btn btn-ghost" style={{ flex:1, justifyContent:'center' }} onClick={() => setModal(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
