import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const start = new Date('2026-10-20T00:00:00+07:00')
const end   = new Date('2026-11-19T23:59:59.999+07:00')

// Cek salesCatMonth raw
const salesRaw = await prisma.orderItem.findMany({
  where: { transaction: { createdAt: { gte: start, lte: end }, status: 'COMPLETED', deletedAt: null } },
  select: { category: true, subtotal: true, product: { select: { category: { select: { name: true } } } } }
})

console.log('Total salesRaw rows:', salesRaw.length)

// Hitung per kategori
const acc = {}
salesRaw.forEach(item => {
  const key = (item.product?.category?.name?.trim()) ||
    (item.category && item.category.trim()) ||
    'Lainnya'
  if (!acc[key]) acc[key] = 0
  acc[key] += item.subtotal || 0
})
console.log('salesCatMonth result:')
Object.entries(acc).sort((a,b) => b[1]-a[1]).forEach(([k,v]) => console.log(` ${k}: ${v}`))

// Cek topProductsMonth
const topRaw = await prisma.orderItem.findMany({
  where: { name: { not: null }, transaction: { createdAt: { gte: start, lte: end }, status: 'COMPLETED', deletedAt: null } },
  select: { name: true, qty: true, subtotal: true }
})
console.log('\nTotal topRaw rows:', topRaw.length)

const topAcc = {}
topRaw.forEach(item => {
  const key = item.name.trim()
  if (!key) return
  if (!topAcc[key]) topAcc[key] = { qty: 0, revenue: 0 }
  topAcc[key].qty += item.qty || 0
  topAcc[key].revenue += item.subtotal || 0
})
const topSorted = Object.entries(topAcc).sort((a,b) => b[1].revenue - a[1].revenue)
console.log('Top 5 products:')
topSorted.slice(0,5).forEach(([k,v]) => console.log(` ${k}: qty=${v.qty} rev=${v.revenue}`))
console.log('Pendapatan Jasa Administrasi:', topAcc['Pendapatan Jasa Administrasi'])

await prisma.$disconnect()
