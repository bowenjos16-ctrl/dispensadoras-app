import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed...');

  // Admin
  const adminEmail = 'bryanligabow@gmail.com';
  const adminPassword = 'Admin1234!'; // cambiar después del primer login
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      firstName: 'Bryan',
      lastName: 'Admin',
      role: Role.ADMIN,
    },
  });
  console.log(`✅ Admin: ${admin.email} / ${adminPassword}`);

  // 6 máquinas
  const maquinas = [
    { codigo: 'M01', nombre: 'Máquina 1', empresa: 'Empresa A' },
    { codigo: 'M02', nombre: 'Máquina 2', empresa: 'Empresa B' },
    { codigo: 'M03', nombre: 'Máquina 3', empresa: 'Empresa C' },
    { codigo: 'M04', nombre: 'Máquina 4', empresa: 'Empresa D' },
    { codigo: 'M05', nombre: 'Máquina 5', empresa: 'Empresa E' },
    { codigo: 'M06', nombre: 'Máquina 6', empresa: 'Empresa F' },
  ];
  for (const m of maquinas) {
    await prisma.maquina.upsert({
      where: { codigo: m.codigo },
      update: {},
      create: m,
    });
  }
  console.log(`✅ ${maquinas.length} máquinas`);

  // Productos demo
  const productos = [
    { sku: 'P001', nombre: 'Coca-Cola 350ml', categoria: 'Bebidas', precioCompra: 1.5, precioVenta: 3.0, stockMinimo: 10 },
    { sku: 'P002', nombre: 'Papas Margarita 25g', categoria: 'Snacks', precioCompra: 1.2, precioVenta: 2.5, stockMinimo: 10 },
    { sku: 'P003', nombre: 'Galletas Festival', categoria: 'Snacks', precioCompra: 0.8, precioVenta: 1.8, stockMinimo: 10 },
    { sku: 'P004', nombre: 'Agua Cristal 600ml', categoria: 'Bebidas', precioCompra: 1.0, precioVenta: 2.5, stockMinimo: 10 },
    { sku: 'P005', nombre: 'Chocolatina Jet', categoria: 'Dulces', precioCompra: 0.6, precioVenta: 1.5, stockMinimo: 15 },
    { sku: 'P006', nombre: 'Café Sello Rojo', categoria: 'Bebidas', precioCompra: 2.0, precioVenta: 4.0, stockMinimo: 5 },
  ];
  for (const p of productos) {
    await prisma.producto.upsert({
      where: { sku: p.sku },
      update: {},
      create: p,
    });
  }
  console.log(`✅ ${productos.length} productos`);

  // Proveedor demo
  await prisma.proveedor.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      nombre: 'Proveedor Demo',
      ruc: '0999999999001',
    },
  });
  console.log(`✅ Proveedor demo`);

  console.log('🌱 Seed completo.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
