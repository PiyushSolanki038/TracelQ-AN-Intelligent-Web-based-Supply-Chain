// Adds map coordinates to the demo locations without wiping data: `node prisma/set-demo-coords.js`
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const COORDS = {
  'Rajkot': [22.2734, 70.6427], 'Vadodara': [22.2568, 73.1931], 'Ahmedabad': [22.9286, 72.4429],
  'Surat': [21.0836, 72.8846], 'Mumbai': [19.2813, 73.0483],
};
for (const loc of await prisma.location.findMany()) {
  const hit = Object.entries(COORDS).find(([city]) => loc.name.includes(city) || loc.address.includes(city));
  if (hit && loc.latitude == null) {
    await prisma.location.update({ where: { id: loc.id }, data: { latitude: hit[1][0], longitude: hit[1][1] } });
    console.log(`📍 ${loc.name} → ${hit[1].join(', ')}`);
  }
}
await prisma.$disconnect();
