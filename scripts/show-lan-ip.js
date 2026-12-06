// Prints your PC's Wi-Fi/LAN address so you can put it in NEXT_PUBLIC_APP_URL
// and open RailFood (and QR codes) from a phone on the same Wi-Fi.
// Usage: npm run lan-ip
import { networkInterfaces } from 'node:os';

const ips = [];
for (const [name, list] of Object.entries(networkInterfaces())) {
  for (const net of list || []) {
    if (net.family === 'IPv4' && !net.internal) ips.push({ name, address: net.address });
  }
}
if (!ips.length) {
  console.log('No network address found. Are you connected to Wi-Fi?');
} else {
  console.log('Your PC addresses (use the Wi-Fi one, usually 192.168.x.x):\n');
  for (const ip of ips) {
    console.log(`  ${ip.name.padEnd(28)} ${ip.address}`);
    console.log(`     NEXT_PUBLIC_APP_URL=http://${ip.address}:5173      (npm run dev)`);
    console.log(`     NEXT_PUBLIC_APP_URL=https://${ip.address}:5173     (npm run dev:https)\n`);
  }
}
